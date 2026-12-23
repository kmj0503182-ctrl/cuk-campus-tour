// 실제 지리 기반 로우폴리 성심교정 3D 장면. 브라우저 전용 모듈이라 useEffect 안에서 동적으로 불러옵니다.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import geoJson from "../../lib/campus-geo.json";
import {
  BRICK_STAIRS,
  BUILDINGS,
  ELEVATORS,
  FLOOR_HEIGHT_M,
  LIBRARY_RAMP,
  MEMO_BUILDING,
  NO_AUTO_ROUTE,
  STAIRS,
  STEEP_DRIVE,
  UPHILL_PATH,
  memoHex,
  type Building,
  type Lift,
  type Stair,
} from "../../lib/campus-data";

export type Mood = "day" | "sunset";
export type SceneMemo = { id: number; color: string };
export type SceneCallbacks = {
  onBuilding: (id: string) => void;
  onMemoZone: () => void;
  onElevator: (liftId: string, dir: "up" | "down") => void;
};

type Pt = [number, number];
type Geo = {
  unitMeters: number;
  ground: { min: Pt; max: Pt; texture: string };
  elev: {
    grid: number[][];
    min: Pt;
    max: Pt;
    levels: { low: number; high: number; top: number };
    trendM?: { a: number; bx: number; bz: number };
  };
  wings?: Record<string, Pt[][] | Pt[]>;
  buildings: Record<string, Pt[]>;
  context: Pt[][];
  plaza: Pt;
  map: { href: string; width: number; height: number; origin: Pt; pxPerUnit: number };
  gate: [Pt, Pt];
  trees: [number, number, number][];
  forest?: [number, number, number][]; // 숲(언덕·녹지) 나무: 바닥 그림의 녹지에서 길·포장면과 떨어진 곳만
};
const GEO = geoJson as unknown as Geo;
// 1칸 = unitMeters(3m). 한 층 높이를 투어 기본 층고(3.7m)에 맞춰요.
const FLOOR = FLOOR_HEIGHT_M / GEO.unitMeters;
// campus-geo.json의 지형 단(0 / 3.3 / 6.6)은 층고 3.3m(1.1칸) 기준으로 '김수환관 1층 → 4층', '니콜스관 1층 → 4층'
// 높이 차이를 맞춘 값이에요. 층고를 바꾸면 출입구 높이가 계속 맞도록 지형도 같은 비율로 늘려요.
// 걸을 수 있는 기울기 기준도 같은 비율로 늘려 길찾기 결과가 그대로 유지돼요.
const ELEV_SCALE = FLOOR / 1.1;

function storey(b: Building) {
  return (b.floorHeight ?? FLOOR_HEIGHT_M) / GEO.unitMeters;
}

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...extra });
}

// 월드 좌표 → 전체 캠퍼스맵 이미지에서의 비율(0~1)
export function toMapRatio(x: number, z: number) {
  const m = GEO.map;
  return { left: (m.origin[0] + x * m.pxPerUnit) / m.width, top: (m.origin[1] + z * m.pxPerUnit) / m.height };
}
export const MAP_IMAGE = GEO.map;

// 출입구 층 관계로 만든 계단식 단 높이(칸). 높이 단계(levelAt) 판정은 이 값으로 해요.
function tierY(x: number, z: number) {
  const { grid, min, max } = GEO.elev;
  const rows = grid.length - 1;
  const cols = grid[0].length - 1;
  const u = Math.min(cols, Math.max(0, ((x - min[0]) / (max[0] - min[0])) * cols));
  const v = Math.min(rows, Math.max(0, ((z - min[1]) / (max[1] - min[1])) * rows));
  const c0 = Math.min(cols - 1, Math.floor(u));
  const r0 = Math.min(rows - 1, Math.floor(v));
  const fu = u - c0;
  const fv = v - r0;
  const a = grid[r0][c0] * (1 - fu) + grid[r0][c0 + 1] * fu;
  const b = grid[r0 + 1][c0] * (1 - fu) + grid[r0 + 1][c0 + 1] * fu;
  return (a * (1 - fv) + b * fv) * ELEV_SCALE;
}

// 실제 지반고의 큰 흐름(정문 쪽이 낮고 북쪽 성심관·약학관 쪽이 높음)을 단 높이에 더해요.
// trendM은 AWS Terrain Tiles(SRTM 기반) 고도를 건물 밖 지점에서 비교해 맞춘 완만한 평면(m, 정문 = 0)이에요.
// 30m 해상도 지표면 모델이라 지붕 높이가 섞이므로 큰 흐름만 쓰고, 출입구 사이 높이 차이는 단 높이를 그대로 따라요.
function trendY(x: number, z: number) {
  const t = GEO.elev.trendM;
  return t ? (t.a + t.bx * x + t.bz * z) / GEO.unitMeters : 0;
}

export function terrainY(x: number, z: number) {
  return tierY(x, z) + trendY(x, z);
}

// 0 아래(정문 광장) / 1 가운데(김수환관 4층 높이) / 2 위(니콜스관 4층 높이)
export function levelAt(x: number, z: number) {
  const { levels } = GEO.elev;
  const [low, high, top] = [levels.low, levels.high, levels.top].map((v) => v * ELEV_SCALE);
  const y = tierY(x, z);
  return y < (low + high) / 2 ? 0 : y < (high + top) / 2 ? 1 : 2;
}

function inside(poly: Pt[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

function edgeDist(poly: Pt[], x: number, z: number) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

function centroid(poly: Pt[]): Pt {
  let x = 0;
  let z = 0;
  for (const p of poly) {
    x += p[0];
    z += p[1];
  }
  return [x / poly.length, z / poly.length];
}

function bboxSize(poly: Pt[]) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
}

const gateMid: Pt = [(GEO.gate[0][0] + GEO.gate[1][0]) / 2, (GEO.gate[0][1] + GEO.gate[1][1]) / 2];
// 정문 바깥쪽(캠퍼스 반대) 방향
const gateOut = (() => {
  const vx = GEO.gate[1][0] - GEO.gate[0][0];
  const vz = GEO.gate[1][1] - GEO.gate[0][1];
  const l = Math.hypot(vx, vz) || 1;
  let nx = vz / l;
  let nz = -vx / l;
  if (nx * -gateMid[0] + nz * -gateMid[1] > 0) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, nz] as Pt;
})();

// 건물 중심에서 target 방향으로 나가 건물 밖 첫 지점
function exitToward(poly: Pt[], target: Pt): THREE.Vector3 {
  const [cx, cz] = centroid(poly);
  const dx = target[0] - cx;
  const dz = target[1] - cz;
  const l = Math.hypot(dx, dz) || 1;
  for (let r = 0.5; r < 80; r += 0.4) {
    const x = cx + (dx / l) * r;
    const z = cz + (dz / l) * r;
    if (!inside(poly, x, z) && edgeDist(poly, x, z) > 1.6) return new THREE.Vector3(x, terrainY(x, z), z);
  }
  return new THREE.Vector3(cx, terrainY(cx, cz), cz);
}

export function frontPoint(b: Building): THREE.Vector3 {
  if (b.id === "gate") {
    const x = gateMid[0] + gateOut[0] * 7;
    const z = gateMid[1] + gateOut[1] * 7;
    return new THREE.Vector3(x, terrainY(x, z), z);
  }
  if (b.front) return new THREE.Vector3(b.front[0], terrainY(...b.front), b.front[1]);
  const poly = GEO.buildings[b.id];
  if (!poly) return new THREE.Vector3();
  const [cx, cz] = centroid(poly);
  const lv = levelAt(cx, cz);
  let best: Pt = [cx, cz];
  let bestR = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    for (let r = 1; r < 60; r += 0.5) {
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (!inside(poly, x, z) && edgeDist(poly, x, z) > 1.6) {
        if (levelAt(x, z) !== lv) break;
        if (r < bestR) {
          bestR = r;
          best = [x, z];
        }
        break;
      }
    }
  }
  return new THREE.Vector3(best[0], terrainY(best[0], best[1]), best[1]);
}

export class CampusScene {
  private container: HTMLElement;
  private cb: SceneCallbacks;
  private reduced: boolean;
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private plazaLight: THREE.PointLight;
  private sunOffset = new THREE.Vector3(60, 90, 40);
  private sideMats: THREE.MeshStandardMaterial[] = [];
  private cornices: THREE.BufferGeometry[] = [];
  private panelTex: THREE.Texture | null = null;
  private lowEnd = false;
  private lampMat = mat("#FFF1CF", { emissive: "#FFB85C", emissiveIntensity: 0.15 });
  private avatar = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private body!: THREE.Group;
  private target: THREE.Vector3 | null = null;
  private keys = new Set<string>();
  private keyboardOn = true;
  private pickables: THREE.Object3D[] = [];
  private ground!: THREE.Mesh;
  private solids: Pt[][] = [];
  private memoGroup = new THREE.Group();
  private marker: THREE.Mesh;
  private markerLife = 0;
  private down = { x: 0, y: 0, t: 0 };
  private resizeObs: ResizeObserver;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private texCache = new Map<string, { map: THREE.Texture; glow: THREE.Texture }>();
  private lifts: { cfg: Lift; low: THREE.Vector3; high: THREE.Vector3; armed: { up: boolean; down: boolean } }[] = [];
  private stairZones: {
    cfg: Stair;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    ex: number;
    ez: number;
    ux: number;
    uz: number;
    len: number;
    totalLen: number;
    y0: number;
    y1: number;
  }[] = [];
  private pending: THREE.Vector3 | null = null;
  private queue: THREE.Vector3[] = [];
  private walkGrid: Int8Array | null = null;
  private lastPath = { found: false, length: 0 };

  constructor(container: HTMLElement, cb: SceneCallbacks, opts: { reducedMotion: boolean }) {
    this.container = container;
    this.cb = cb;
    this.reduced = opts.reducedMotion;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const lowEnd = w < 700 || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.lowEnd = lowEnd;

    this.renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 1.75));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.setSize(w, h);
    const ld = this.labels.domElement;
    ld.style.position = "absolute";
    ld.style.inset = "0";
    ld.style.pointerEvents = "none";
    ld.setAttribute("aria-hidden", "true");
    container.appendChild(ld);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 900);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.reduced;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 140;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.25;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

    this.hemi = new THREE.HemisphereLight("#ffffff", "#A8D5A2", 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#FFF4E0", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun, this.sun.target);
    const [px, pz] = GEO.plaza;
    this.plazaLight = new THREE.PointLight("#FFB067", 0, 26, 1.6);
    this.plazaLight.position.set(px, terrainY(px, pz) + 4, pz);
    this.scene.add(this.plazaLight);

    this.buildGround();
    for (const b of BUILDINGS) this.buildBuilding(b);
    for (const poly of GEO.context) this.extrude(poly, 3 * FLOOR, "#E6E2DA", "#D2CCC1", false);
    this.buildCornices();
    this.buildGate();
    for (const cfg of ELEVATORS) this.buildElevator(cfg);
    this.buildStairs();
    this.buildUphillPath();
    this.buildPhotoDetails();
    this.buildPlaza();
    this.buildPlaygroundStructures();
    this.buildTrees();
    this.buildForest();
    this.buildAvatar();
    this.scene.add(this.memoGroup);

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.75, 24),
      new THREE.MeshBasicMaterial({ color: "#0B2A6F", transparent: true, opacity: 0, depthTest: false }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.scene.add(this.marker);

    // 정문 바깥에서 캠퍼스를 바라보며 시작
    const start = frontPoint(BUILDINGS[0]);
    this.avatar.position.copy(start);
    this.avatar.rotation.y = Math.atan2(-gateOut[0], -gateOut[1]);
    const far = w / h < 0.8 ? 1.4 : 1;
    this.controls.target.copy(start).add(new THREE.Vector3(0, 1, 0));
    this.camera.position.set(
      start.x + gateOut[0] * 22 * far,
      start.y + 16 * far,
      start.z + gateOut[1] * 22 * far,
    );
    this.controls.update();

    this.setMood("day");

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointerup", this.onUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.renderer.setAnimationLoop(this.tick);
  }

  // ---------- 장면 구성 ----------
  private buildGround() {
    const { min, max, texture } = GEO.ground;
    const W = max[0] - min[0];
    const D = max[1] - min[1];
    const geo = new THREE.PlaneGeometry(W, D, 140, 150);
    geo.rotateX(-Math.PI / 2);
    geo.translate(min[0] + W / 2, 0, min[1] + D / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, terrainY(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const tex = new THREE.TextureLoader().load(texture);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    ground.receiveShadow = true;
    this.ground = ground;
    this.scene.add(ground);
    // 바깥 녹지
    const skirt = new THREE.Mesh(new THREE.CircleGeometry(420, 48), mat("#A9D49B"));
    skirt.rotation.x = -Math.PI / 2;
    const edgeLow = Math.min(...[min, max, [min[0], max[1]], [max[0], min[1]]].map(([x, z]) => trendY(x, z)), 0);
    skirt.position.set(min[0] + W / 2, edgeLow - 0.6, min[1] + D / 2);
    skirt.receiveShadow = true;
    this.scene.add(skirt);
  }

  // 외벽 무늬 한 칸 = 가로 1.5칸 × 한 층. 색·창 모양·벽돌 여부가 같으면 캔버스를 함께 써요.
  private facadeTextures(wall: string, facade: "grid" | "vertical" = "grid", brick = false) {
    const key = `${wall}|${facade}|${brick ? 1 : 0}`;
    const hit = this.texCache.get(key);
    if (hit) return hit;
    const S = 128;
    const mk = (draw: (c: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement("canvas");
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext("2d")!;
      draw(ctx);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / 1.5, 1 / FLOOR);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    // 창 자리 [x, y, w, h] (캔버스 위쪽이 그 층의 천장 쪽)
    const panes: [number, number, number, number][] =
      facade === "vertical"
        ? [
            [18, 18, 26, 92],
            [84, 18, 26, 92],
          ]
        : [[24, 34, 80, 56]];
    const map = mk((c) => {
      c.fillStyle = wall;
      c.fillRect(0, 0, S, S);
      if (brick) {
        // 옅은 줄눈: 멀리서는 결만 느껴지도록 대비를 낮게
        c.fillStyle = "rgba(255,255,255,0.10)";
        for (let y = 3; y < S; y += 6) c.fillRect(0, y, S, 1);
      }
      // 층 사이 슬래브 띠
      c.fillStyle = "rgba(0,0,0,0.10)";
      c.fillRect(0, S - 7, S, 7);
      for (const [x, y, w, h] of panes) {
        c.fillStyle = "rgba(0,0,0,0.18)"; // 창틀 그늘
        c.fillRect(x - 3, y - 3, w + 6, h + 6);
        c.fillStyle = "#7FA9D6";
        c.fillRect(x, y, w, h);
        c.fillStyle = "rgba(255,255,255,0.32)"; // 위쪽 반사
        c.fillRect(x, y, w, Math.round(h * 0.22));
        c.fillStyle = "rgba(40,55,80,0.55)"; // 창살
        if (w > h) c.fillRect(x + w / 2 - 1.5, y, 3, h);
        else c.fillRect(x, y + h / 2 - 1.5, w, 3);
        c.fillStyle = "rgba(255,255,255,0.55)"; // 창턱
        c.fillRect(x - 4, y + h + 3, w + 8, 3);
      }
    });
    const glow = mk((c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, S, S);
      c.fillStyle = "#fff";
      for (const [x, y, w, h] of panes) c.fillRect(x, y, w, h);
    });
    const out = { map, glow };
    this.texCache.set(key, out);
    return out;
  }

  // 태양광 패널 지붕 무늬 한 장(가로·세로 3칸 반복). 지붕 윗면 UV는 월드 좌표라 건물 크기와 상관없이 같은 크기로 깔려요.
  private panelTexture() {
    if (this.panelTex) return this.panelTex;
    const S = 128;
    const cv = document.createElement("canvas");
    cv.width = S;
    cv.height = S;
    const c = cv.getContext("2d")!;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, S, S);
    for (const y of [10, 70]) {
      c.fillStyle = "#33496E";
      c.fillRect(8, y, S - 16, 46);
      c.fillStyle = "rgba(190,210,235,0.55)";
      for (let x = 8; x < S - 8; x += 19) c.fillRect(x, y, 1.5, 46);
      c.fillRect(8, y + 23, S - 16, 1.5);
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 3, 1 / 3);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.panelTex = t;
    return t;
  }

  // 공유 무늬를 복제(이미지는 GPU에 한 번만 올라가요)해 건물마다 층 경계를 맞춰요.
  private placedTexture(t: THREE.Texture, wallHeight: number, fh: number) {
    const c = t.clone();
    c.repeat.set(1 / 1.5, 1 / fh);
    // 옆면 v = (1 - 깊이) / 층높이. 지붕 높이(깊이 = wallHeight)가 층 경계에 오도록 맞춰요.
    const v = (1 - wallHeight) / fh;
    c.offset.set(0, -(v - Math.floor(v)));
    return c;
  }

  // height: 윤곽 안 가장 높은 지면 위로 올라가는 높이(칸). 낮은 쪽은 지면까지 내려가요.
  private extrude(
    poly: Pt[],
    height: number,
    wall: string,
    roof: string,
    windows = true,
    style: { facade?: "grid" | "vertical"; brick?: boolean; fh?: number; roofTop?: string; panels?: boolean; baseAt?: Pt } = {},
  ) {
    const ys = poly.map(([x, z]) => terrainY(x, z));
    const base = Math.min(...ys) - 0.4;
    const top = (style.baseAt ? terrainY(...style.baseAt) : Math.max(...ys)) + height;
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: top - base, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    let side: THREE.Material;
    if (windows) {
      const t = this.facadeTextures(wall, style.facade, style.brick);
      const fh = style.fh ?? FLOOR;
      const m = new THREE.MeshStandardMaterial({
        map: this.placedTexture(t.map, top - base, fh),
        emissive: "#FFC56B",
        emissiveMap: this.placedTexture(t.glow, top - base, fh),
        emissiveIntensity: 0,
        roughness: 0.85,
      });
      this.sideMats.push(m);
      side = m;
    } else side = mat(wall);
    const roofMat = style.panels
      ? new THREE.MeshStandardMaterial({ color: style.roofTop ?? roof, map: this.panelTexture(), roughness: 0.6 })
      : mat(style.roofTop ?? roof);
    const mesh = new THREE.Mesh(geo, [roofMat, side]);
    mesh.position.y = base;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.solids.push(poly);
    if (windows) this.addCornice(poly, top, roof);
    return { mesh, top };
  }

  // 지붕 끝선(처마·난간 느낌): 윤곽 둘레의 얇은 띠. 모든 건물 것을 한 덩어리로 합쳐 그려요.
  private addCornice(poly: Pt[], top: number, roof: string) {
    const [cx, cz] = centroid(poly);
    const r = Math.max(...poly.map(([x, z]) => Math.hypot(x - cx, z - cz))) || 1;
    const k = 1 + 0.3 / r;
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * k, -(cz + (z - cz) * k))));
    // 가운데는 비워 띠 모양으로(지붕 면이 보이도록). 안쪽은 원래 윤곽보다 조금 안으로.
    const ki = 1 - 0.25 / r;
    shape.holes.push(new THREE.Path(poly.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * ki, -(cz + (z - cz) * ki)))));
    // 오목한 윤곽(예: 학생미래인재관)은 줄인 윤곽이 밖으로 나가 지붕을 덮으므로 변마다 띠를 놓아요
    const concave = poly.some(([x, z]) => !inside(poly, cx + (x - cx) * ki, cz + (z - cz) * ki));
    let geo: THREE.BufferGeometry;
    if (concave) {
      const bars = poly.map(([ax, az], i) => {
        const [bx, bz] = poly[(i + 1) % poly.length];
        const bar = new THREE.BoxGeometry(0.4, 0.32, Math.hypot(bx - ax, bz - az) + 0.3);
        bar.rotateY(Math.atan2(bx - ax, bz - az));
        bar.translate((ax + bx) / 2, top + 0.06, (az + bz) / 2);
        return bar;
      });
      geo = mergeGeometries(bars, false) ?? new THREE.BufferGeometry();
      for (const b of bars) b.dispose();
    } else {
      geo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, top - 0.1, 0);
    }
    geo.deleteAttribute("uv");
    const col = new THREE.Color(roof).multiplyScalar(0.82);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.cornices.push(geo.index ? geo.toNonIndexed() : geo);
  }

  private buildCornices() {
    if (!this.cornices.length) return;
    const merged = mergeGeometries(this.cornices, false);
    for (const g of this.cornices) g.dispose();
    this.cornices = [];
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 }));
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildBuilding(b: Building) {
    const poly = GEO.buildings[b.id];
    if (!poly) return;
    const group = new THREE.Group();
    const fh = storey(b);
    const look = { facade: b.facade, brick: b.brick, fh, roofTop: b.roofTop, panels: b.roofPanels, baseAt: b.baseAt };
    const { mesh, top } = this.extrude(poly, b.floors * fh, b.wall, b.roof, true, look);
    this.scene.remove(mesh);
    group.add(mesh);
    // 같은 건물의 별관(예: 김수환관 동관)
    for (const wing of (GEO.wings?.[b.id] ? [GEO.wings[b.id]] : []) as Pt[][]) {
      const w = this.extrude(wing, (b.wingFloors ?? b.floors) * fh, b.wall, b.roof, true, look);
      this.scene.remove(w.mesh);
      group.add(w.mesh);
    }
    let labelY = top;
    const [cx, cz] = centroid(poly);
    const [sx, sz] = bboxSize(poly);
    if (b.tower && b.tower > b.floors) {
      const tw = Math.min(sx, sz) * 0.38;
      const th = (b.tower - b.floors) * fh;
      // 상자 옆면 UV는 0~1이라, 무늬가 늘어나지 않게 탑 크기만큼 반복해요.
      const tt = this.facadeTextures(b.wall, b.facade, b.brick);
      const tmap = tt.map.clone();
      tmap.repeat.set(tw / 1.5, th / fh);
      const tglow = tt.glow.clone();
      tglow.repeat.copy(tmap.repeat);
      const tmat = new THREE.MeshStandardMaterial({
        map: tmap,
        emissive: "#FFC56B",
        emissiveMap: tglow,
        emissiveIntensity: 0,
        roughness: 0.85,
      });
      this.sideMats.push(tmat);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), tmat);
      tower.position.set(cx, top + th / 2, cz);
      tower.castShadow = true;
      group.add(tower);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.3, 0.3, tw + 0.3), mat(b.roof));
      cap.position.set(cx, top + th + 0.15, cz);
      group.add(cap);
      labelY = top + th;
    }
    if (b.dome) {
      const r = Math.min(sx, sz) * 0.46;
      const dome = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.75, 8), mat(b.roof));
      dome.rotation.y = Math.PI / 8;
      dome.position.set(cx, top + r * 0.37, cz);
      dome.castShadow = true;
      group.add(dome);
      const cross = new THREE.Group();
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.18), mat("#F2E6C9"));
      const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.18), mat("#F2E6C9"));
      hbar.position.y = 0.3;
      cross.add(v, hbar);
      cross.position.set(cx, top + r * 0.75 + 0.8, cz);
      group.add(cross);
      labelY = top + r * 0.75 + 1.6;
    }
    group.traverse((o) => {
      o.userData.buildingId = b.id;
      if (b.id === MEMO_BUILDING) o.userData.memoBuilding = true;
    });
    this.pickables.push(group);
    this.scene.add(group);
    const kind = b.id === MEMO_BUILDING ? "memo" : "building";
    const label = b.id === MEMO_BUILDING ? `${b.shortName} · 응원 메모` : b.shortName;
    this.addLabel(label, new THREE.Vector3(cx, labelY + 1.6, cz), kind);
  }

  private gatePanelTexture(withName: boolean) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 760;
    const ctx = c.getContext("2d")!;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const draw = (img?: HTMLImageElement) => {
      ctx.fillStyle = "#22389A";
      ctx.fillRect(0, 0, 128, 760);
      if (!withName) {
        tex.needsUpdate = true;
        return;
      }
      if (img) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(18, 34, 92, 70);
        ctx.drawImage(img, 22, 38, 84, 62);
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 76px 'IBM Plex Sans KR', 'Apple SD Gothic Neo', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      [..."가톨릭대학교"].forEach((ch, i) => ctx.fillText(ch, 64, 180 + i * 94));
      tex.needsUpdate = true;
    };
    draw();
    if (withName) {
      const img = new Image();
      img.onload = () => draw(img);
      img.src = "/assets/cuk-emblem.png";
    }
    return tex;
  }

  private buildGate() {
    // 바깥에서 볼 때 오른쪽 기둥에만 엠블럼과 교명, 왼쪽은 남색 띠만
    const fwd: Pt = [-gateOut[0], -gateOut[1]];
    const right: Pt = [-fwd[1], fwd[0]];
    const yaw = Math.atan2(gateOut[0], gateOut[1]);
    const stone = mat("#DAD7D0");
    const plainMat = new THREE.MeshStandardMaterial({ map: this.gatePanelTexture(false), roughness: 0.55 });
    const nameMat = new THREE.MeshStandardMaterial({ map: this.gatePanelTexture(true), roughness: 0.55 });
    const gateGroup = new THREE.Group();
    for (const [x, z] of GEO.gate) {
      const isRight = (x - gateMid[0]) * right[0] + (z - gateMid[1]) * right[1] > 0;
      const y = terrainY(x, z);
      if (!isRight) {
        // 왼쪽은 기둥 없이 붉은 벽돌 담장과 생울타리 (보행 입구는 담장 끝과 오른쪽 기둥 사이)
        const len = 8;
        // 창업보육센터 앞(길 쪽)으로 살짝 내어 세워요
        const wx = x - right[0] * (len / 2 - 0.3) + gateOut[0] * 1.3;
        const wz = z - right[1] * (len / 2 - 0.3) + gateOut[1] * 1.3;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 0.6), mat("#9A4B3C"));
        const hedge = new THREE.Mesh(new THREE.BoxGeometry(len - 0.2, 0.8, 1.1), mat("#4F7F3B"));
        const wg = new THREE.Group();
        wall.position.y = 0.55;
        hedge.position.set(0, 1.45, 0.25);
        wall.castShadow = hedge.castShadow = true;
        wg.add(wall, hedge);
        wg.position.set(wx, terrainY(wx, wz) - 0.1, wz);
        wg.rotation.y = Math.atan2(-right[1], right[0]);
        this.scene.add(wg);
        const ex = right[0] * (len / 2);
        const ez = right[1] * (len / 2);
        const nx = fwd[0] * 0.5;
        const nz = fwd[1] * 0.5;
        this.solids.push([
          [wx - ex - nx, wz - ez - nz],
          [wx + ex - nx, wz + ez - nz],
          [wx + ex + nx, wz + ez + nz],
          [wx - ex + nx, wz - ez + nz],
        ]);
        continue;
      }
      const g = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 1), stone);
      pillar.position.y = 2.3;
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.18, 1.12), mat("#C9C5BC"));
      cap.position.y = 4.68;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.9), isRight ? nameMat : plainMat);
      panel.position.set(0, 2.45, 0.51);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.9), plainMat);
      back.position.set(0, 2.45, -0.51);
      back.rotation.y = Math.PI;
      g.add(pillar, cap, panel, back);
      g.position.set(x, y - 0.2, z);
      g.rotation.y = yaw;
      gateGroup.add(g);
      this.solids.push([
        [x - 0.7, z - 0.7],
        [x + 0.7, z - 0.7],
        [x + 0.7, z + 0.7],
        [x - 0.7, z + 0.7],
      ]);
    }
    gateGroup.traverse((o) => {
      o.userData.buildingId = "gate";
    });
    this.pickables.push(gateGroup);
    this.scene.add(gateGroup);
    this.addLabel("정문", new THREE.Vector3(gateMid[0], terrainY(...gateMid) + 6.2, gateMid[1]));
    for (const s of [-1, 1]) {
      const x = gateMid[0] + right[0] * 4 * s + fwd[0] * 2;
      const z = gateMid[1] + right[1] * 4 * s + fwd[1] * 2;
      this.addLamp(x, z);
    }
  }

  // 기준점 둘레에서 원하는 높이 단계에 있는, 막히지 않은 가장 가까운 지점
  private levelExit(from: Pt, level: number): THREE.Vector3 {
    for (let r = 1; r < 40; r += 0.4) {
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const x = from[0] + Math.cos(a) * r;
        const z = from[1] + Math.sin(a) * r;
        if (levelAt(x, z) === level && !this.blocked(x, z) && !this.solids.some((p) => edgeDist(p, x, z) < 1.4)) {
          return new THREE.Vector3(x, terrainY(x, z), z);
        }
      }
    }
    return new THREE.Vector3(from[0], terrainY(from[0], from[1]), from[1]);
  }

  private buildElevator(cfg: Lift) {
    const poly = GEO.buildings[cfg.building];
    if (!poly) return;
    const at = (p: Pt) => new THREE.Vector3(p[0], terrainY(p[0], p[1]), p[1]);
    const anchor: Pt = cfg.shaftAt ?? centroid(poly);
    let high: THREE.Vector3;
    if (cfg.highAt) high = at(cfg.highAt);
    else if (cfg.id === "kimsuhwan" && GEO.buildings.church && GEO.buildings.andrea) {
      const ca = centroid(GEO.buildings.church);
      const cb = centroid(GEO.buildings.andrea);
      high = exitToward(poly, [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2]);
    } else high = this.levelExit(anchor, cfg.lowLevel + 1);
    const low = cfg.lowAt ? at(cfg.lowAt) : this.levelExit(anchor, cfg.lowLevel);
    this.lifts.push({ cfg, low, high, armed: { up: true, down: true } });

    const glass = new THREE.MeshStandardMaterial({ color: "#8FC4EE", transparent: true, opacity: 0.72, roughness: 0.2, emissive: "#3B78C2", emissiveIntensity: 0.25 });
    let sx: number;
    let sz: number;
    let base: number;
    let h: number;
    if (cfg.id === "kimsuhwan") {
      // 1층 출입구 옆 벽에 붙은 유리 승강로
      const dx = anchor[0] - low.x;
      const dz = anchor[1] - low.z;
      const l = Math.hypot(dx, dz) || 1;
      sx = low.x + (dx / l) * 1.1;
      sz = low.z + (dz / l) * 1.1;
      base = low.y - 0.3;
      h = Math.max(high.y - low.y, 0) + 4 * FLOOR + 1.4;
    } else {
      // 캠퍼스맵 승강기 자리: 건물 지붕 위로 승강기 탑이 솟아 보여요
      const b = BUILDINGS.find((x) => x.id === cfg.building);
      const roof = Math.max(...poly.map(([x, z]) => terrainY(x, z))) + (b ? b.floors * storey(b) : 4 * FLOOR);
      [sx, sz] = anchor;
      base = low.y - 0.3;
      h = roof - base + 1.3;
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.4), glass);
    shaft.position.set(sx, base + h / 2, sz);
    shaft.castShadow = true;
    shaft.userData.buildingId = cfg.building;
    this.scene.add(shaft);
    this.addLabel(cfg.name, new THREE.Vector3(sx, base + h + 1, sz), "lift");
    this.addLabel(cfg.highLabel, new THREE.Vector3(high.x, high.y + 2.6, high.z), "lift");
    // 출입구 바닥 표시
    for (const p of [low, high]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: "#3B78C2", transparent: true, opacity: 0.45 }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(p.x, p.y + 0.06, p.z);
      this.scene.add(pad);
    }
  }

  // 엘리베이터를 타지 않고 걸어서 오르내리는 흰색 야외 계단
  private buildStairs() {
    for (const cfg of STAIRS) {
      const [ax, az] = cfg.from;
      const [bx, bz] = cfg.to;
      const [ex, ez] = cfg.landing ?? cfg.to;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const yaw = Math.atan2(dx, dz);
      const totalLen = Math.hypot(ex - ax, ez - az) || len;
      const y0 = terrainY(ax, az);
      const y1 = terrainY(ex, ez);
      const base = Math.min(y0, y1) - 0.6;

      this.stairZones.push({ cfg, ax, az, bx, bz, ex, ez, ux, uz, len, totalLen, y0, y1 });

      const stepGeos: THREE.BufferGeometry[] = [];
      const tread = len / cfg.steps;
      for (let i = 0; i < cfg.steps; i++) {
        const t = (i + 0.5) / cfg.steps;
        const topY = y0 + ((y1 - y0) * (i + 1)) / cfg.steps;
        const h = Math.max(0.2, topY - base);
        const g = new THREE.BoxGeometry(cfg.width, h, tread + 0.04);
        g.rotateY(yaw);
        g.translate(ax + dx * t, base + h / 2, az + dz * t);
        stepGeos.push(g.index ? g.toNonIndexed() : g);
      }
      if (cfg.landing) {
        const landLen = Math.hypot(ex - bx, ez - bz) + 0.12;
        const lh = Math.max(0.3, y1 - base);
        const lg = new THREE.BoxGeometry(cfg.width, lh, landLen);
        lg.rotateY(yaw);
        lg.translate((bx + ex) / 2, base + lh / 2, (bz + ez) / 2);
        stepGeos.push(lg.index ? lg.toNonIndexed() : lg);
      }
      const mergedSteps = mergeGeometries(stepGeos, false);
      for (const g of stepGeos) g.dispose();

      const railGeos: THREE.BufferGeometry[] = [];
      const railH = 0.42;
      const slopeLen = Math.hypot(len, y1 - y0);
      const pitch = Math.atan2(y1 - y0, len);
      const rx = -uz;
      const rz = ux;
      for (const side of [-1, 1]) {
        const off = side * (cfg.width / 2 + 0.05);
        // 경사 손잡이
        const bar = new THREE.BoxGeometry(0.08, 0.08, slopeLen);
        bar.rotateX(-pitch);
        bar.rotateY(yaw);
        bar.translate(ax + dx * 0.5 + rx * off, (y0 + y1) / 2 + railH, az + dz * 0.5 + rz * off);
        railGeos.push(bar.index ? bar.toNonIndexed() : bar);
        // 난간 기둥
        for (const t of [0.05, 0.35, 0.68, 0.98]) {
          const py = y0 + (y1 - y0) * t;
          const post = new THREE.BoxGeometry(0.08, railH + 0.1, 0.08);
          post.rotateY(yaw);
          post.translate(ax + dx * t + rx * off, py + railH / 2, az + dz * t + rz * off);
          railGeos.push(post.index ? post.toNonIndexed() : post);
        }
      }
      const mergedRails = mergeGeometries(railGeos, false);
      for (const g of railGeos) g.dispose();

      const group = new THREE.Group();
      if (mergedSteps) {
        const mesh = new THREE.Mesh(mergedSteps, mat("#F5F4F0", { roughness: 0.78 }));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (mergedRails) {
        const rail = new THREE.Mesh(mergedRails, mat("#DDE1E6", { roughness: 0.55, metalness: 0.12 }));
        rail.castShadow = true;
        group.add(rail);
      }
      group.traverse((o) => {
        o.userData.stairId = cfg.id;
      });
      this.scene.add(group);
      this.pickables.push(group);
      this.addLabel(cfg.label, new THREE.Vector3(ax + dx * 0.5, (y0 + y1) / 2 + 1.9, az + dz * 0.5), "lift");
    }
  }

  // 2026-12-23 현장 사진으로 더한 것: 벽돌 계단, 급경사 오르막 표시, 도서관 경사로, 클러스터 입구, 야외 테이블, 시계탑, 게양대, 글자 조형물
  private buildPhotoDetails() {
    const parts = new Map<string, THREE.BufferGeometry[]>();
    const put = (hex: string, g: THREE.BufferGeometry) => {
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      const list = parts.get(hex);
      if (list) list.push(flat);
      else parts.set(hex, [flat]);
    };
    // 바닥 위 상자: y는 상자 아랫면
    const box = (hex: string, w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.rotateY(yaw);
      g.translate(x, y + h / 2, z);
      put(hex, g);
    };
    const flush = (setup?: (m: THREE.Mesh) => void) => {
      for (const [hex, list] of parts) {
        const merged = mergeGeometries(list, false);
        for (const g of list) g.dispose();
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mat(hex));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        setup?.(mesh);
        this.scene.add(mesh);
      }
      parts.clear();
    };

    // 벽돌 계단: 꺾이는 길을 따라 계단 판과 양쪽 벽돌 담
    const pts = BRICK_STAIRS.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const n = Math.max(2, Math.round(len / 0.42));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        const y = terrainY(x, z);
        box("#B9B8B2", 1.3, 0.5, len / n + 0.06, x, y - 0.4, z, yaw);
        for (const side of [-1, 1]) {
          const ox = Math.cos(yaw) * 0.76 * side;
          const oz = -Math.sin(yaw) * 0.76 * side;
          box("#B4533C", 0.2, 0.85, len / n + 0.1, x + ox, y - 0.4, z + oz, yaw);
        }
      }
      box("#B9B8B2", 1.35, 0.5, 1.35, bx, terrainY(bx, bz) - 0.41, bz, yaw);
    }
    flush((m) => {
      m.userData.brickStairs = true;
      this.pickables.push(m);
    });
    const [lx, lz] = pts[3];
    this.addLabel(BRICK_STAIRS.label, new THREE.Vector3(lx, terrainY(lx, lz) + 2.2, lz), "lift");

    // 급경사 오르막: 방향 화살표와 안내
    const [[sx, sz], [ex, ez]] = STEEP_DRIVE.points;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = sx + (ex - sx) * t;
      const z = sz + (ez - sz) * t;
      const cone = new THREE.ConeGeometry(0.42, 0.85, 3);
      cone.rotateX(Math.PI / 2);
      cone.rotateY(Math.atan2(ex - sx, ez - sz));
      cone.scale(1, 0.25, 1);
      cone.translate(x, terrainY(x, z) + 0.12, z);
      put("#FFFFFF", cone);
    }
    this.addLabel(STEEP_DRIVE.label, new THREE.Vector3((sx + ex) / 2, terrainY((sx + ex) / 2, sz) + 2, sz), "lift");

    // 클러스터 입구 계단과 차양, 1층 출입구 기둥
    const cy = terrainY(-3, -28.9);
    const gy = terrainY(8.8, -23.8);
    const steps = 10;
    for (let k = 0; k < steps; k++) {
      const h = ((cy - gy) * (k + 1)) / steps + 0.5;
      box("#C9C7C0", 0.24, h, 2, 9.0 - k * 0.24, gy - 0.5, -23.8);
    }
    box("#33373D", 0.12, 0.75, 1.2, 6.34, cy, -23.8);
    box("#8E4036", 1.1, 0.16, 2.2, 6.9, cy + 0.95, -23.8);
    box("#33373D", 1.6, 0.12, 0.8, 0.4, cy + 0.85, -27.55);
    box("#33373D", 0.9, 0.7, 0.1, 0.4, cy, -27.24);

    // 도서관 뒤쪽 경사로: 판과 양쪽 난간
    const [rx, rz0] = LIBRARY_RAMP.from;
    const rz1 = LIBRARY_RAMP.to[1];
    const rn = 8;
    for (let k = 0; k < rn; k++) {
      const z = rz0 + ((rz1 - rz0) * (k + 0.5)) / rn;
      const y = terrainY(rx, z);
      const d = Math.abs(rz1 - rz0) / rn;
      box("#CFCFC8", 0.9, 0.12, d + 0.02, rx, y, z);
      for (const o of [-0.48, 0.48]) {
        box("#9AA3AD", 0.05, 0.05, d + 0.04, rx + o, y + 0.42, z);
        if (k % 2 === 0) box("#9AA3AD", 0.05, 0.45, 0.05, rx + o, y, z);
      }
    }
    const ly = terrainY(21.4, -47);
    box("#33373D", 0.1, 0.75, 1.6, 21.98, ly, -47);
    box("#D8D2C4", 0.7, 0.12, 2, 21.75, ly + 0.9, -47);
    this.addLabel(LIBRARY_RAMP.label, new THREE.Vector3(rx, terrainY(rx, rz1) + 2, rz1), "lift");

    // 다솜길 야외 테이블
    const table = (x: number, z: number, yaw: number) => {
      const y = terrainY(x, z);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      box("#8A6A4C", 1.0, 0.05, 0.34, x, y + 0.26, z, yaw);
      box("#6F5540", 0.5, 0.26, 0.08, x, y, z, yaw);
      for (const o of [-0.34, 0.34]) box("#8A6A4C", 1.0, 0.05, 0.13, x + s * o, y + 0.14, z + c * o, yaw);
    };
    for (const [x, z] of [[9.9, -3.3], [11.4, -3.3], [12.9, -3.3], [14.4, -3.3], [10.6, -2.3], [12.1, -2.3], [13.6, -2.3]] as Pt[]) table(x, z, 0);
    for (const [x, z] of [[-1.2, -10.6], [-2.8, -10.7], [-4.4, -10.8]] as Pt[]) table(x, z, 0.1);

    // 도서관 광장: 시계탑과 국기게양대
    const ty = terrainY(35.5, -30.6);
    box("#C9C9C4", 0.45, 3, 0.45, 35.5, ty, -30.6);
    box("#ECEBE6", 0.75, 0.75, 0.75, 35.5, ty + 2.6, -30.6);
    [23.2, 24.2, 25.2].forEach((x) => {
      const y = terrainY(x, -31);
      box("#D5D9DE", 0.08, 4.2, 0.08, x, y, -31);
      box("#F4F4F4", 0.9, 0.5, 0.04, x + 0.48, y + 3.6, -31);
    });
    flush();
  }

  // 벽돌 계단을 누르면 가까운 끝에서 반대쪽 끝까지 걸어가요
  private walkBrickStairs() {
    const way = BRICK_STAIRS.points.map(([x, z]) => new THREE.Vector3(x, terrainY(x, z), z));
    const ap = this.avatar.position;
    const last = way[way.length - 1];
    if (Math.hypot(ap.x - last.x, ap.z - last.z) < Math.hypot(ap.x - way[0].x, ap.z - way[0].z)) way.reverse();
    this.pending = null;
    if (this.level(ap) !== this.level(way[0])) {
      this.routeTo(way[0]);
      return;
    }
    this.walkPath([...this.findPath(ap, way[0]), ...way.slice(1)]);
  }

  private stairSurfaceY(x: number, z: number): number | null {
    for (const s of this.stairZones) {
      const rx = x - s.ax;
      const rz = z - s.az;
      const along = rx * s.ux + rz * s.uz;
      const across = Math.abs(rx * -s.uz + rz * s.ux);
      if (along >= -0.75 && along <= s.totalLen + 0.75 && across <= s.cfg.width / 2 + 0.45) {
        const t = Math.max(0, Math.min(1, along / s.len));
        return s.y0 + (s.y1 - s.y0) * t;
      }
    }
    return null;
  }

  private surfaceY(x: number, z: number) {
    const sy = this.stairSurfaceY(x, z);
    return sy === null ? terrainY(x, z) : Math.max(terrainY(x, z), sy);
  }

  private walkStair(id: string) {
    const s = this.stairZones.find((z) => z.cfg.id === id);
    if (!s) return;
    const ap = this.avatar.position;
    const bx = s.ax - s.ux * 1.1;
    const bz = s.az - s.uz * 1.1;
    const tx = s.ex + s.ux * 1.4;
    const tz = s.ez + s.uz * 1.4;
    const bottom = new THREE.Vector3(bx, terrainY(bx, bz), bz);
    const top = new THREE.Vector3(tx, terrainY(tx, tz), tz);
    const goUp = Math.hypot(ap.x - bx, ap.z - bz) <= Math.hypot(ap.x - tx, ap.z - tz);
    this.pending = null;
    if (goUp) {
      const approach = this.findPath(ap, bottom);
      this.walkPath([...approach, new THREE.Vector3(s.ax, s.y0, s.az), new THREE.Vector3(s.bx, s.y1, s.bz), top]);
    } else {
      const approach = this.findPath(ap, top);
      this.walkPath([...approach, new THREE.Vector3(s.bx, s.y1, s.bz), new THREE.Vector3(s.ax, s.y0, s.az), bottom]);
    }
  }

  // 니콜스관 4층 출입구에서 다솔관·학생미래인재관 사이로 오르는 길 표시
  private buildUphillPath() {
    const pts = UPHILL_PATH.points;
    const m = mat("#F6C945", { emissive: "#F2B33D", emissiveIntensity: 0.12 });
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, len), m);
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      strip.position.set(mx, terrainY(mx, mz) + 0.05, mz);
      strip.rotation.y = Math.atan2(bx - ax, bz - az);
      strip.receiveShadow = true;
      this.scene.add(strip);
      // 오르막 방향 화살표
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 3), mat("#FFFFFF"));
      arrow.rotation.x = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(arrow);
      holder.position.set(mx, terrainY(mx, mz) + 0.2, mz);
      holder.rotation.y = Math.atan2(bx - ax, bz - az);
      this.scene.add(holder);
    }
    const [lx, lz] = pts[Math.floor(pts.length / 2)];
    this.addLabel(UPHILL_PATH.label, new THREE.Vector3(lx, terrainY(lx, lz) + 2.4, lz), "lift");
  }

  private level(p: { x: number; z: number }) {
    return levelAt(p.x, p.z);
  }

  // ---------- 길찾기: 1칸(약 3m) 격자 위 A* (건물·급경사는 피해요) ----------
  private cellOf(x: number, z: number): [number, number] {
    const { min } = GEO.ground;
    return [Math.round(x - min[0]), Math.round(z - min[1])];
  }

  private gridSize() {
    const { min, max } = GEO.ground;
    return [Math.floor(max[0] - min[0]) + 1, Math.floor(max[1] - min[1]) + 1];
  }

  private cellFree(c: number, r: number) {
    const [cols, rows] = this.gridSize();
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    if (!this.walkGrid) this.walkGrid = new Int8Array(cols * rows);
    const i = r * cols + c;
    if (this.walkGrid[i] === 0) {
      const { min } = GEO.ground;
      this.walkGrid[i] = this.blocked(min[0] + c, min[1] + r) ? 2 : 1;
    }
    return this.walkGrid[i] === 1;
  }

  private segmentOk(a: { x: number; z: number }, b: { x: number; z: number }) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / 0.35));
    let px = a.x;
    let pz = a.z;
    let py = terrainY(px, pz);
    for (let k = 1; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const z = a.z + ((b.z - a.z) * k) / n;
      const y = terrainY(x, z);
      if (Math.abs(y - py) / (Math.hypot(x - px, z - pz) || 1) >= 0.9 * ELEV_SCALE || this.blocked(x, z) || this.avoided(x, z)) return false;
      px = x;
      pz = z;
      py = y;
    }
    return true;
  }

  private avoid: Pt[][] = []; // 이번 길찾기에서 피할 구역
  private avoided(x: number, z: number) {
    return this.avoid.some((p) => inside(p, x, z));
  }

  private findPath(from: { x: number; z: number }, to: THREE.Vector3): THREE.Vector3[] {
    this.avoid = NO_AUTO_ROUTE.filter((p) => !inside(p, from.x, from.z) && !inside(p, to.x, to.z));
    this.lastPath = { found: true, length: Math.hypot(to.x - from.x, to.z - from.z) };
    if (this.segmentOk(from, to)) return [to];
    this.lastPath = { found: false, length: Infinity };
    const { min } = GEO.ground;
    const [cols] = this.gridSize();
    const [sc, sr] = this.cellOf(from.x, from.z);
    const [gc, gr] = this.cellOf(to.x, to.z);
    const key = (c: number, r: number) => r * cols + c;
    const yAt = (c: number, r: number) => terrainY(min[0] + c, min[1] + r);
    const g = new Map<number, number>();
    const came = new Map<number, number>();
    const open: [number, number, number][] = []; // [f, c, r] 이진 힙
    const push = (n: [number, number, number]) => {
      open.push(n);
      let i = open.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (open[p][0] <= open[i][0]) break;
        [open[p], open[i]] = [open[i], open[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = open[0];
      const last = open.pop()!;
      if (open.length) {
        open[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < open.length && open[l][0] < open[m][0]) m = l;
          if (r < open.length && open[r][0] < open[m][0]) m = r;
          if (m === i) break;
          [open[m], open[i]] = [open[i], open[m]];
          i = m;
        }
      }
      return top;
    };
    const h = (c: number, r: number) => Math.hypot(c - gc, r - gr);
    g.set(key(sc, sr), 0);
    push([h(sc, sr), sc, sr]);
    let found = false;
    let guard = 0;
    while (open.length && guard++ < 40000) {
      const [, c, r] = pop();
      if (Math.abs(c - gc) <= 1 && Math.abs(r - gr) <= 1) {
        came.set(key(gc, gr), key(c, r));
        g.set(key(gc, gr), (g.get(key(c, r)) ?? 0) + Math.hypot(c - gc, r - gr));
        found = true;
        break;
      }
      const gc0 = g.get(key(c, r)) ?? 0;
      const y0 = yAt(c, r);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (!dc && !dr) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (!this.cellFree(nc, nr) || this.avoided(min[0] + nc, min[1] + nr)) continue;
          const step = Math.hypot(dc, dr);
          if (Math.abs(yAt(nc, nr) - y0) / step >= 0.8 * ELEV_SCALE) continue;
          const ng = gc0 + step;
          const k = key(nc, nr);
          if (ng < (g.get(k) ?? Infinity)) {
            g.set(k, ng);
            came.set(k, key(c, r));
            push([ng + h(nc, nr), nc, nr]);
          }
        }
      }
    }
    if (!found) return [to];
    this.lastPath = { found: true, length: g.get(key(gc, gr)) ?? 0 };
    const cells: THREE.Vector3[] = [];
    let k: number | undefined = came.get(key(gc, gr));
    while (k !== undefined && k !== key(sc, sr)) {
      const c = k % cols;
      const r = Math.floor(k / cols);
      cells.unshift(new THREE.Vector3(min[0] + c, 0, min[1] + r));
      k = came.get(k);
    }
    cells.push(to.clone());
    // 보이는 곳까지는 곧장 걸어가도록 꺾임점 줄이기
    const out: THREE.Vector3[] = [];
    let cur: { x: number; z: number } = from;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.segmentOk(cur, cells[j])) j--;
      const p = cells[j];
      p.y = terrainY(p.x, p.z);
      out.push(p);
      cur = p;
      i = j + 1;
    }
    return out;
  }

  private walkPath(steps: THREE.Vector3[]) {
    if (!steps.length) return;
    this.walkTo(steps[0]);
    this.queue = steps.slice(1);
  }

  // 다른 높이로 가야 하면 그 방향의 가장 가까운 엘리베이터까지 걸어가고, 도착하면 알림 (타고 나면 다음 엘리베이터로 이어서)
  private routeTo(dest: THREE.Vector3) {
    const ap = this.avatar.position;
    const here = this.level(ap);
    const want = this.level(dest);
    if (here === want || !this.lifts.length) {
      this.pending = null;
      this.walkPath(this.findPath(ap, dest));
      return;
    }
    const up = want > here;
    const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let pick: (typeof this.lifts)[number] | null = null;
    let best = Infinity;
    for (const lf of this.lifts) {
      if (lf.cfg.sameLevel) continue;
      if (up ? lf.cfg.lowLevel !== here : lf.cfg.lowLevel + 1 !== here) continue;
      const enter = up ? lf.low : lf.high;
      const leave = up ? lf.high : lf.low;
      const cost = flat(ap, enter) + flat(leave, dest);
      if (cost < best) {
        best = cost;
        pick = lf;
      }
    }
    // 엘리베이터 없이 걸어서 갈 수 있는 길(예: 비르투스관·다솔관 사이 오르막)이 더 가까우면 걸어가요
    const direct = this.findPath(ap, dest);
    if (!pick || (this.lastPath.found && this.lastPath.length <= best * 1.4 + 8)) {
      this.pending = null;
      this.walkPath(direct);
      return;
    }
    this.pending = dest.clone();
    this.walkPath(this.findPath(ap, (up ? pick.low : pick.high).clone()));
  }

  cancelPending() {
    this.pending = null;
  }

  getPosition() {
    return { x: this.avatar.position.x, z: this.avatar.position.z };
  }

  rideElevator(liftId: string, dir: "up" | "down") {
    const lf = this.lifts.find((l) => l.cfg.id === liftId);
    if (!lf) return;
    const to = dir === "up" ? lf.high : lf.low;
    this.avatar.position.copy(to);
    this.target = null;
    this.queue = [];
    lf.armed = { up: dir !== "down", down: dir !== "up" };
    const poly = GEO.buildings[lf.cfg.building];
    const [cx, cz] = poly ? centroid(poly) : gateMid;
    const ox = to.x - cx;
    const oz = to.z - cz;
    const ol = Math.hypot(ox, oz) || 1;
    this.controls.target.copy(to).add(new THREE.Vector3(0, 1, 0));
    this.camera.position.set(to.x + (ox / ol) * 11, to.y + 30, to.z + (oz / ol) * 11);
    this.controls.update();
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.routeTo(p);
    }
  }

  private addLamp(x: number, z: number) {
    const y = terrainY(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6), mat("#2E3A55"));
    post.position.set(x, y + 0.9, z);
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), this.lampMat);
    bulb.position.set(x, y + 1.9, z);
    this.scene.add(post, bulb);
  }

  // 대운동장 구조물: 구령대, ㄷ자 계단식 스탠드, 남서쪽 주차장
  private buildPlaygroundStructures() {
    // 대운동장 로컬 좌표계: 원점 NW(34.5, -5.0), u=북동(긴 변), v=남서(짧은 변)
    const nwX = 34.5;
    const nwZ = -5.0;
    const ux = 0.8367;
    const uz = -0.5476;
    const vx = 0.5476;
    const vz = 0.8367;
    const yaw = Math.atan2(ux, uz);
    const pgPt = (s: number, t: number): Pt => [nwX + ux * s + vx * t, nwZ + uz * s + vz * t];
    // 로컬 (s, t) 중심의 상자 지오메트리를 월드 좌표로 배치
    const makeBox = (wS: number, h: number, wT: number, s: number, yCenter: number, t: number) => {
      const g = new THREE.BoxGeometry(wT, h, wS);
      g.rotateY(yaw);
      const [wx, wz] = pgPt(s, t);
      g.translate(wx, yCenter, wz);
      return g.index ? g.toNonIndexed() : g;
    };
    const pushColored = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, hex: string) => {
      const col = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      g.deleteAttribute("uv");
      list.push(g);
    };

    // 1. 계단식 스탠드 (노란 칠 4구간: 북서 좌·우, 남서, 북동)
    const standGeos: THREE.BufferGeometry[] = [];
    const addStandRun = (
      s0: number,
      s1: number,
      t0: number,
      t1: number,
      steps: number,
      maxH: number,
      riseDir: "negT" | "negS" | "posS",
    ) => {
      const lenS = s1 - s0;
      const lenT = t1 - t0;
      const [mx, mz] = pgPt((s0 + s1) / 2, (t0 + t1) / 2);
      const refY = terrainY(mx, mz);
      const base = refY - 1.2;
      for (let i = 0; i < steps; i++) {
        const f0 = i / steps;
        const f1 = (i + 1) / steps;
        const topY = refY + maxH * f1;
        const h = Math.max(0.25, topY - base);
        let cs = (s0 + s1) / 2;
        let ct = (t0 + t1) / 2;
        let ws = lenS;
        let wt = lenT;
        if (riseDir === "negT") {
          // t1(운동장 쪽)에서 t0(바깥쪽)으로 올라감
          const ta = t1 - lenT * f0;
          const tb = t1 - lenT * f1;
          ct = (ta + tb) / 2;
          wt = Math.abs(ta - tb) + 0.04;
        } else if (riseDir === "negS") {
          // s1(운동장 쪽)에서 s0(주차장 쪽)으로 올라감
          const sa = s1 - lenS * f0;
          const sb = s1 - lenS * f1;
          cs = (sa + sb) / 2;
          ws = Math.abs(sa - sb) + 0.04;
        } else {
          // s0(운동장 쪽)에서 s1(콘서트홀 쪽)으로 올라감
          const sa = s0 + lenS * f0;
          const sb = s0 + lenS * f1;
          cs = (sa + sb) / 2;
          ws = Math.abs(sb - sa) + 0.04;
        }
        standGeos.push(makeBox(ws, h, wt, cs, base + h / 2, ct));
      }
    };
    addStandRun(-1.2, 10.2, -2.8, -0.2, 6, 1.05, "negT"); // 북서 좌측
    addStandRun(15.4, 33.6, -2.8, -0.2, 6, 1.05, "negT"); // 북서 우측
    addStandRun(-2.5, -0.2, 0.2, 11.2, 5, 0.88, "negS"); // 남서쪽(주차장 옆)
    addStandRun(33.0, 35.4, -0.4, 19.0, 6, 1.05, "posS"); // 북동쪽(콘서트홀 쪽)

    const mergedStands = mergeGeometries(standGeos, false);
    for (const g of standGeos) g.dispose();
    if (mergedStands) {
      const m = new THREE.Mesh(mergedStands, mat("#BFBDB6", { roughness: 0.86 }));
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // 2. 구령대 (빨간 네모: 북서 변 중앙 좌측, 기단 + 앞계단 + 흰 기둥 + 평지붕)
    const podGeos: THREE.BufferGeometry[] = [];
    const ps0 = 10.4;
    const ps1 = 15.2;
    const pt0 = -2.5;
    const pt1 = -0.3;
    const pCs = (ps0 + ps1) / 2;
    const pCt = (pt0 + pt1) / 2;
    const pW = ps1 - ps0;
    const pD = pt1 - pt0;
    const [pmx, pmz] = pgPt(pCs, pCt);
    const pGround = terrainY(pmx, pmz);
    const pBase = pGround - 0.8;
    const deckY = pGround + 0.58;
    // 기단 본체
    pushColored(podGeos, makeBox(pW, deckY - pBase, pD, pCs, (deckY + pBase) / 2, pCt), "#D8D6D0");
    // 앞쪽 소계단 3단
    for (let i = 0; i < 3; i++) {
      const sy = pGround + ((deckY - pGround) * (3 - i)) / 3;
      const sh = Math.max(0.15, sy - pBase);
      pushColored(podGeos, makeBox(1.8, sh, 0.26, pCs, pBase + sh / 2, pt1 + 0.13 + i * 0.24), "#E5E3DD");
    }
    // 흰색 기둥 6개 (앞3, 뒤3)
    const colH = 0.95;
    for (const sc of [ps0 + 0.25, pCs, ps1 - 0.25]) {
      for (const tc of [pt0 + 0.22, pt1 - 0.22]) {
        pushColored(podGeos, makeBox(0.13, colH, 0.13, sc, deckY + colH / 2, tc), "#EFEFEC");
      }
    }
    // 평평한 흰색 지붕(캐노피)
    const roofY = deckY + colH;
    pushColored(podGeos, makeBox(pW + 0.35, 0.16, pD + 0.35, pCs, roofY + 0.08, pCt), "#F5F5F2");
    // 뒤쪽 난간/벽
    pushColored(podGeos, makeBox(pW, 0.32, 0.1, pCs, deckY + 0.16, pt0 + 0.08), "#E4E2DC");

    const mergedPod = mergeGeometries(podGeos, false);
    for (const g of podGeos) g.dispose();
    if (mergedPod) {
      const m = new THREE.Mesh(
        mergedPod,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }
    // 구령대 충돌 영역 등록
    this.solids.push([pgPt(ps0, pt0), pgPt(ps1, pt0), pgPt(ps1, pt1), pgPt(ps0, pt1)]);

    // 3. 대운동장 주차장 (파란 네모: 아스팔트 + 구획선 + 파란 표지판 + 주차 차량)
    const pkS0 = -9.6;
    const pkS1 = -3.4;
    const pkT0 = 1.8;
    const pkT1 = 13.0;
    const pkCs = (pkS0 + pkS1) / 2;
    const pkCt = (pkT0 + pkT1) / 2;
    const pkW = pkS1 - pkS0;
    const pkL = pkT1 - pkT0;
    const [pkx, pkz] = pgPt(pkCs, pkCt);
    const pkY = terrainY(pkx, pkz);

    const lotGeos: THREE.BufferGeometry[] = [];
    // 아스팔트 바닥판 (아래쪽을 지형 속으로 충분히 내려 붕 뜨지 않게)
    pushColored(lotGeos, makeBox(pkW, 0.24, pkL, pkCs, pkY - 0.02, pkCt), "#7B7F87");
    // 주차 구획선 (양쪽 각 6면)
    for (let i = 0; i <= 6; i++) {
      const tt = pkT0 + 0.9 + i * 1.55;
      pushColored(lotGeos, makeBox(1.9, 0.03, 0.08, pkS0 + 1.15, pkY + 0.115, tt), "#F2F2EE");
      pushColored(lotGeos, makeBox(1.9, 0.03, 0.08, pkS1 - 1.15, pkY + 0.115, tt), "#F2F2EE");
    }
    // 파란 주차장 표지판 (입구 남쪽 모서리)
    pushColored(lotGeos, makeBox(0.08, 1.1, 0.08, pkS0 + 0.35, pkY + 0.55, pkT1 - 0.35), "#9CA3AF");
    pushColored(lotGeos, makeBox(0.45, 0.45, 0.08, pkS0 + 0.35, pkY + 1.15, pkT1 - 0.35), "#2563EB");

    // 주차된 로우폴리 자동차 5대
    const cars: [number, number, string][] = [
      [pkS0 + 1.2, pkT0 + 1.65, "#C83E3B"], // 붉은 차
      [pkS0 + 1.2, pkT0 + 3.2, "#E8EAEF"], // 흰 차
      [pkS0 + 1.2, pkT0 + 6.3, "#4B5563"], // 진회색 차
      [pkS1 - 1.2, pkT0 + 4.75, "#D1D5DB"], // 은색 차
      [pkS1 - 1.2, pkT0 + 9.4, "#F3F4F6"], // 흰 차
    ];
    for (const [cs, ct, color] of cars) {
      const cy = pkY + 0.1;
      pushColored(lotGeos, makeBox(1.35, 0.34, 0.68, cs, cy + 0.19, ct), color);
      pushColored(lotGeos, makeBox(0.75, 0.24, 0.58, cs - 0.05, cy + 0.46, ct), "#DCE4EE");
    }

    const mergedLot = mergeGeometries(lotGeos, false);
    for (const g of lotGeos) g.dispose();
    if (mergedLot) {
      const m = new THREE.Mesh(
        mergedLot,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  private buildPlaza() {
    // 예수성심광장: 벤치와 등불
    const [px, pz] = GEO.plaza;
    const benchMat = mat("#B98157");
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const x = px + Math.sin(a) * 6.5;
      const z = pz + Math.cos(a) * 6.5;
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.5), benchMat);
      seat.position.y = 0.4;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.1), benchMat);
      back.position.set(0, 0.7, -0.22);
      bench.add(seat, back);
      bench.position.set(x, terrainY(x, z), z);
      bench.rotation.y = a + Math.PI;
      bench.traverse((o) => (o.castShadow = true));
      this.scene.add(bench);
      this.addLamp(px + Math.sin(a + 0.6) * 7.5, pz + Math.cos(a + 0.6) * 7.5);
    }
  }

  // 숲: 줄기 없이 수관만, 그림자 없이 한 번에 그려 가볍게. 낮은 사양 기기에서는 절반만.
  private buildForest() {
    const all = GEO.forest ?? [];
    const list = this.lowEnd ? all.filter((_, i) => i % 2 === 0) : all;
    if (!list.length) return;
    const geo = new THREE.IcosahedronGeometry(1.25, 0);
    const crown = new THREE.InstancedMesh(geo, mat("#ffffff"), list.length);
    const greens = ["#5E9A63", "#6FAE6C", "#4F8A58", "#7DB474", "#668F55"];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    list.forEach(([x, z, sc], i) => {
      e.set(0, (i * 2.399) % (Math.PI * 2), 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, terrainY(x, z) + 1.4 * sc, z), q, new THREE.Vector3(sc, sc * 1.25, sc));
      crown.setMatrixAt(i, m);
      crown.setColorAt(i, new THREE.Color(greens[i % greens.length]));
    });
    crown.receiveShadow = true;
    this.scene.add(crown);
  }

  private buildTrees() {
    const list = GEO.trees.filter(([x, z]) => !this.solids.some((p) => inside(p, x, z) || edgeDist(p, x, z) < 1.5));
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 6), mat("#8A5E3C"), list.length);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.1, 0), mat("#ffffff"), list.length);
    const greens = ["#7FBF8E", "#9ACD8A", "#6FAE84", "#B4D98F", "#F2B8A0"];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach(([x, z, s], i) => {
      const y = terrainY(x, z);
      m.compose(new THREE.Vector3(x, y + 0.6 * s, z), q, new THREE.Vector3(s, s, s));
      trunk.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + 1.8 * s, z), q, new THREE.Vector3(s, s * 1.15, s));
      crown.setMatrixAt(i, m);
      crown.setColorAt(i, new THREE.Color(greens[i % 11 === 0 ? 4 : i % 4]));
    });
    trunk.castShadow = crown.castShadow = true;
    this.scene.add(trunk, crown);
  }

  private addLabel(text: string, at: THREE.Vector3, kind = "building") {
    const div = document.createElement("div");
    div.className = `ct-label ct-label--${kind}`;
    div.textContent = text;
    const obj = new CSS2DObject(div);
    obj.position.copy(at);
    this.scene.add(obj);
    return obj;
  }

  private buildAvatar() {
    const body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.2, 8), mat("#0B2A6F"));
    torso.position.y = 1.25;
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), mat("#F5D3B8"));
    head.position.y = 2.2;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat("#3B2A22"));
    hair.position.y = 2.28;
    hair.rotation.x = -0.25;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.8, 0.36), mat("#E8846B"));
    pack.position.set(0, 1.35, -0.5);
    const eyeMat = new THREE.MeshBasicMaterial({ color: "#2A2230" });
    for (const x of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), eyeMat);
      eye.position.set(x, 2.2, 0.44);
      body.add(eye);
    }
    body.add(torso, head, hair, pack);
    for (const x of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, 0.28), mat("#2E3A55"));
      leg.geometry.translate(0, -0.35, 0);
      leg.position.set(x, 0.7, 0);
      this.legs.push(leg);
      this.avatar.add(leg);
    }
    this.body = body;
    this.avatar.add(body);
    this.avatar.scale.setScalar(0.62);
    this.avatar.traverse((o) => (o.castShadow = true));
    this.scene.add(this.avatar);
    const me = this.addLabel("나", new THREE.Vector3(0, 3.3, 0), "me");
    this.scene.remove(me);
    this.avatar.add(me);
  }

  // ---------- 공개 메서드 ----------
  setMood(mood: Mood) {
    const day = mood === "day";
    const sky = new THREE.Color(day ? "#CFE8F5" : "#F4B79C");
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 140, 330);
    this.hemi.color.set(day ? "#FFFFFF" : "#FFD2B8");
    this.hemi.groundColor.set(day ? "#A8D5A2" : "#B48FA0");
    this.hemi.intensity = day ? 1.6 : 1.45;
    this.sun.color.set(day ? "#FFF4E0" : "#FF9A62");
    this.sun.intensity = day ? 2.6 : 2.5;
    this.sunOffset.set(day ? 60 : -80, day ? 90 : 45, day ? 40 : 35);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);
    for (const m of this.sideMats) m.emissiveIntensity = day ? 0 : 1.1;
    this.lampMat.emissiveIntensity = day ? 0.15 : 2.4;
    this.plazaLight.intensity = day ? 0 : 55;
    this.container.dataset.mood = mood;
  }

  focusBuilding(id: string) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (!b) return;
    const p = id === MEMO_BUILDING ? this.plazaPoint() : frontPoint(b);
    this.target = null;
    this.avatar.position.copy(p);
    const poly = GEO.buildings[id];
    const [cx, cz] = poly ? centroid(poly) : gateMid;
    this.avatar.rotation.y = Math.atan2(cx - p.x, cz - p.z);
    if (this.reduced) this.snapCamera();
  }

  private plazaPoint() {
    const [px, pz] = GEO.plaza;
    return new THREE.Vector3(px + 3.5, terrainY(px + 3.5, pz + 3.5), pz + 3.5);
  }

  setMemos(memos: SceneMemo[]) {
    for (const child of [...this.memoGroup.children]) {
      this.memoGroup.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    const [px, pz] = GEO.plaza;
    memos.slice(0, 36).forEach((memo, i) => {
      const ring = i < 14 ? 0 : i < 26 ? 1 : 2;
      const k = ring === 0 ? i : ring === 1 ? i - 14 : i - 26;
      const count = ring === 0 ? 14 : ring === 1 ? 12 : 10;
      const a = (k / count) * Math.PI * 2 + ring * 0.2;
      const r = 2.2 + ring * 1.4;
      const x = px + Math.sin(a) * r;
      const z = pz + Math.cos(a) * r;
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5), mat("#9A6A45"));
      stick.position.y = 0.45;
      const glow = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.26, 0),
        mat(memoHex(memo.color), { emissive: memoHex(memo.color), emissiveIntensity: 0.55 }),
      );
      glow.position.y = 1.1;
      glow.userData.bob = i * 0.7;
      g.add(stick, glow);
      g.position.set(x, terrainY(x, z), z);
      g.traverse((o) => {
        o.userData.memoZone = true;
        if (o instanceof THREE.Mesh) o.castShadow = true;
      });
      this.memoGroup.add(g);
    });
    if (!this.pickables.includes(this.memoGroup)) this.pickables.push(this.memoGroup);
  }

  setKeyboardEnabled(on: boolean) {
    this.keyboardOn = on;
    if (!on) this.keys.clear();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.resizeObs.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
        o.geometry.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      }
    });
    this.renderer.dispose();
    el.remove();
    this.labels.domElement.remove();
  }

  // ---------- 입력 ----------
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  private onUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
    if (moved > 8 || performance.now() - this.down.t > 600) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects([...this.pickables, this.ground], true);
    for (const h of hits) {
      if (h.object.userData.memoZone) {
        this.routeTo(this.plazaPoint());
        this.cb.onMemoZone();
        return;
      }
      if (h.object.userData.brickStairs) {
        this.walkBrickStairs();
        return;
      }
      const stairId = h.object.userData.stairId as string | undefined;
      if (stairId) {
        this.walkStair(stairId);
        return;
      }
      const id = h.object.userData.buildingId as string | undefined;
      if (id) {
        const b = BUILDINGS.find((x) => x.id === id);
        if (b) this.routeTo(id === MEMO_BUILDING ? this.plazaPoint() : frontPoint(b));
        this.cb.onBuilding(id);
        return;
      }
      if (h.object === this.ground) {
        this.routeTo(h.point.clone());
        return;
      }
    }
  };

  private walkTo(p: THREE.Vector3, keepQueue = false) {
    if (!keepQueue) this.queue = [];
    this.target = p;
    this.marker.position.set(p.x, terrainY(p.x, p.z) + 0.08, p.z);
    this.markerLife = 1;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.keyboardOn) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
      const onPage = !t || t === document.body || t.tagName === "CANVAS" || t.dataset.tourStage === "1";
      if (k.startsWith("arrow") && !onPage) return;
      if (k.startsWith("arrow")) e.preventDefault();
      this.keys.add(k);
      this.target = null;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = () => this.keys.clear();

  // ---------- 루프 ----------
  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private snapCamera() {
    const desired = this.avatar.position.clone().add(new THREE.Vector3(0, 1, 0));
    const delta = desired.sub(this.controls.target);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
  }

  private blocked(x: number, z: number) {
    const { min, max } = GEO.ground;
    if (x < min[0] + 1 || x > max[0] - 1 || z < min[1] + 1 || z > max[1] - 1) return true;
    return this.solids.some((p) => inside(p, x, z) || edgeDist(p, x, z) < 0.45);
  }

  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const move = new THREE.Vector3();

    if (this.keys.size) {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      if (this.keys.has("w") || this.keys.has("arrowup")) move.add(fwd);
      if (this.keys.has("s") || this.keys.has("arrowdown")) move.sub(fwd);
      if (this.keys.has("d") || this.keys.has("arrowright")) move.add(right);
      if (this.keys.has("a") || this.keys.has("arrowleft")) move.sub(right);
    } else if (this.target) {
      const d = this.target.clone().sub(this.avatar.position).setY(0);
      if (d.length() < 0.25) this.target = this.queue.shift() ?? null;
      else move.copy(d);
    }

    const walking = move.lengthSq() > 0.0001;
    if (walking) {
      move.normalize().multiplyScalar(6 * dt);
      const p = this.avatar.position;
      let moved = false;
      for (const [mx, mz] of [
        [move.x, move.z],
        [move.x, 0],
        [0, move.z],
      ]) {
        const nx = p.x + mx;
        const nz = p.z + mz;
        const onStair = this.stairSurfaceY(p.x, p.z) !== null || this.stairSurfaceY(nx, nz) !== null;
        const rise = Math.abs(this.surfaceY(nx, nz) - p.y) / (Math.hypot(mx, mz) || 1);
        if ((mx || mz) && (onStair || rise < ELEV_SCALE) && !this.blocked(nx, nz)) {
          p.x = nx;
          p.z = nz;
          moved = true;
          break;
        }
      }
      if (!moved) this.target = null;
      p.y = this.surfaceY(p.x, p.z);
      const yaw = Math.atan2(move.x, move.z);
      let diff = yaw - this.avatar.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.rotation.y += diff * Math.min(1, dt * 12);
    }
    // 엘리베이터 앞에 도착하면 알림 (떠났다가 다시 오면 또 알림)
    const ap = this.avatar.position;
    const lvNow = this.level(ap);
    for (const lf of this.lifts) {
      const dLow = Math.hypot(ap.x - lf.low.x, ap.z - lf.low.z);
      const dHigh = Math.hypot(ap.x - lf.high.x, ap.z - lf.high.z);
      if (dLow > 4) lf.armed.up = true;
      if (dHigh > 4) lf.armed.down = true;
      if (lf.armed.up && dLow < 2 && lvNow === lf.cfg.lowLevel) {
        lf.armed.up = false;
        this.target = null;
        this.queue = [];
        this.cb.onElevator(lf.cfg.id, "up");
        break;
      }
      if (lf.armed.down && dHigh < 2 && lvNow === lf.cfg.lowLevel + (lf.cfg.sameLevel ? 0 : 1)) {
        lf.armed.down = false;
        this.target = null;
        this.queue = [];
        this.cb.onElevator(lf.cfg.id, "down");
        break;
      }
    }

    const swing = walking && !this.reduced ? Math.sin(t * 11) * 0.55 : 0;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.body.position.y = walking && !this.reduced ? Math.abs(Math.sin(t * 11)) * 0.08 : 0;

    const desired = this.avatar.position.clone().add(new THREE.Vector3(0, 1, 0));
    const k = this.reduced ? 1 : 1 - Math.pow(0.0008, dt);
    const delta = desired.sub(this.controls.target).multiplyScalar(k);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
    this.controls.update();
    // 오르막에서 카메라가 땅속으로 들어가지 않게
    const floorY = terrainY(this.camera.position.x, this.camera.position.z) + 3;
    if (this.camera.position.y < floorY) this.camera.position.y = floorY;
    this.sun.target.position.copy(this.controls.target);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);

    if (!this.reduced) {
      for (const g of this.memoGroup.children) {
        const glow = g.children[1];
        if (glow) glow.position.y = 1.1 + Math.sin(t * 1.6 + (glow.userData.bob as number)) * 0.1;
      }
    }
    if (this.markerLife > 0) {
      this.markerLife = Math.max(0, this.markerLife - dt * 0.9);
      (this.marker.material as THREE.MeshBasicMaterial).opacity = this.markerLife * 0.8;
    }

    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  };
}
