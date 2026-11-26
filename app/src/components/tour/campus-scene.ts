// 실제 지리 기반 로우폴리 성심교정 3D 장면. 브라우저 전용 모듈이라 useEffect 안에서 동적으로 불러옵니다.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

import geoJson from "../../lib/campus-geo.json";
import {
  BUILDINGS,
  ELEVATORS,
  LOW_ROAD,
  LOW_ROAD_SPLIT_X,
  MEMO_BUILDING,
  UPHILL_PATH,
  memoHex,
  type Building,
  type Lift,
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
  ground: { min: Pt; max: Pt; texture: string };
  elev: { grid: number[][]; min: Pt; max: Pt; levels: { low: number; high: number } };
  buildings: Record<string, Pt[]>;
  context: Pt[][];
  plaza: Pt;
  map: { href: string; width: number; height: number; origin: Pt; pxPerUnit: number };
  gate: [Pt, Pt];
  trees: [number, number, number][];
};
const GEO = geoJson as unknown as Geo;
const FLOOR = 1.1;

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...extra });
}

// 월드 좌표 → 전체 캠퍼스맵 이미지에서의 비율(0~1)
export function toMapRatio(x: number, z: number) {
  const m = GEO.map;
  return { left: (m.origin[0] + x * m.pxPerUnit) / m.width, top: (m.origin[1] + z * m.pxPerUnit) / m.height };
}
export const MAP_IMAGE = GEO.map;

export function terrainY(x: number, z: number) {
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
  return a * (1 - fv) + b * fv;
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
  const poly = GEO.buildings[b.id];
  if (!poly) return new THREE.Vector3();
  const [cx, cz] = centroid(poly);
  let best: Pt = [cx, cz];
  let bestR = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    for (let r = 1; r < 60; r += 0.5) {
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (!inside(poly, x, z) && edgeDist(poly, x, z) > 1.6) {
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
  private pending: THREE.Vector3 | null = null;
  private queue: THREE.Vector3[] = [];
  private passBy: THREE.Vector3 | null = null;

  constructor(container: HTMLElement, cb: SceneCallbacks, opts: { reducedMotion: boolean }) {
    this.container = container;
    this.cb = cb;
    this.reduced = opts.reducedMotion;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const lowEnd = w < 700 || (navigator.hardwareConcurrency ?? 8) <= 4;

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
    for (const poly of GEO.context) this.extrude(poly, 3, "#E6E2DA", "#D2CCC1", false);
    this.buildGate();
    for (const cfg of ELEVATORS) this.buildElevator(cfg);
    this.buildUphillPath();
    this.buildPlaza();
    this.buildTrees();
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
    skirt.position.set(min[0] + W / 2, -0.6, min[1] + D / 2);
    skirt.receiveShadow = true;
    this.scene.add(skirt);
  }

  private facadeTextures(wall: string) {
    const hit = this.texCache.get(wall);
    if (hit) return hit;
    const mk = (draw: (c: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement("canvas");
      cv.width = 64;
      cv.height = 64;
      const ctx = cv.getContext("2d")!;
      draw(ctx);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / 1.5, 1 / FLOOR);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const win = (c: CanvasRenderingContext2D, color: string) => c.fillRect(14, 16, 36, 30);
    const map = mk((c) => {
      c.fillStyle = wall;
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#8DB4E2";
      win(c, "");
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.fillRect(14, 16, 36, 5);
    });
    const glow = mk((c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#fff";
      win(c, "");
    });
    const out = { map, glow };
    this.texCache.set(wall, out);
    return out;
  }

  private extrude(poly: Pt[], floors: number, wall: string, roof: string, windows = true, extraHeight = 0) {
    const ys = poly.map(([x, z]) => terrainY(x, z));
    const base = Math.min(...ys) - 0.4;
    const top = Math.max(...ys) + floors * FLOOR + extraHeight;
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: top - base, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    let side: THREE.Material;
    if (windows) {
      const t = this.facadeTextures(wall);
      const m = new THREE.MeshStandardMaterial({
        map: t.map,
        emissive: "#FFC56B",
        emissiveMap: t.glow,
        emissiveIntensity: 0,
        roughness: 0.85,
      });
      this.sideMats.push(m);
      side = m;
    } else side = mat(wall);
    const mesh = new THREE.Mesh(geo, [mat(roof), side]);
    mesh.position.y = base;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.solids.push(poly);
    return { mesh, top };
  }

  private buildBuilding(b: Building) {
    const poly = GEO.buildings[b.id];
    if (!poly) return;
    const group = new THREE.Group();
    const { mesh, top } = this.extrude(poly, b.floors, b.wall, b.roof);
    this.scene.remove(mesh);
    group.add(mesh);
    let labelY = top;
    const [cx, cz] = centroid(poly);
    const [sx, sz] = bboxSize(poly);
    if (b.tower) {
      const tw = Math.min(sx, sz) * 0.38;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(tw, (b.tower - b.floors) * FLOOR, tw),
        new THREE.MeshStandardMaterial({ map: this.facadeTextures(b.wall).map, roughness: 0.85 }),
      );
      tower.position.set(cx, top + ((b.tower - b.floors) * FLOOR) / 2, cz);
      tower.castShadow = true;
      group.add(tower);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.3, 0.3, tw + 0.3), mat(b.roof));
      cap.position.set(cx, top + (b.tower - b.floors) * FLOOR + 0.15, cz);
      group.add(cap);
      labelY = top + (b.tower - b.floors) * FLOOR;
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

  // 건물 둘레에서 원하는 층(저층/고층)에 있는 가장 가까운 바깥 지점
  private levelExit(poly: Pt[], wantHigh: boolean): THREE.Vector3 {
    const [cx, cz] = centroid(poly);
    let best: THREE.Vector3 | null = null;
    let bestD = Infinity;
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      for (let r = 1; r < 50; r += 0.25) {
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (inside(poly, x, z) || edgeDist(poly, x, z) <= 1.6) continue;
        if (this.isHigh({ x, z }) === wantHigh && !this.blocked(x, z)) {
          const d = edgeDist(poly, x, z);
          if (d < bestD) {
            bestD = d;
            best = new THREE.Vector3(x, terrainY(x, z), z);
          }
          break;
        }
      }
    }
    return best ?? new THREE.Vector3(cx, terrainY(cx, cz), cz);
  }

  private buildElevator(cfg: Lift) {
    const poly = GEO.buildings[cfg.building];
    if (!poly) return;
    const at = (p: [number, number]) => new THREE.Vector3(p[0], terrainY(p[0], p[1]), p[1]);
    let low: THREE.Vector3;
    let high: THREE.Vector3;
    if (cfg.id === "kimsuhwan") {
      const a = GEO.buildings.church;
      const b2 = GEO.buildings.andrea;
      if (!a || !b2) return;
      const ca = centroid(a);
      const cb = centroid(b2);
      low = exitToward(poly, gateMid);
      high = exitToward(poly, [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2]);
      // 정문 → 김수환관: 창업보육센터를 왼쪽에 끼고 지나가는 지점
      const chg = GEO.buildings.changup;
      if (chg) {
        const [hx, hz] = centroid(chg);
        const vx = low.x - gateMid[0];
        const vz = low.z - gateMid[1];
        const vl = Math.hypot(vx, vz) || 1;
        const rx = -vz / vl;
        const rz = vx / vl;
        const ext = Math.max(...chg.map(([x, z]) => (x - hx) * rx + (z - hz) * rz));
        const px = hx + rx * (ext + 1.8);
        const pz = hz + rz * (ext + 1.8);
        this.passBy = new THREE.Vector3(px, terrainY(px, pz), pz);
      }
    } else {
      low = cfg.lowAt ? at(cfg.lowAt) : this.levelExit(poly, false);
      high = cfg.highAt ? at(cfg.highAt) : this.levelExit(poly, true);
    }
    this.lifts.push({ cfg, low, high, armed: { up: true, down: true } });
    // 저층 출입구 쪽 벽에 붙은 유리 승강로
    const [cx, cz] = centroid(poly);
    const dx = cx - low.x;
    const dz = cz - low.z;
    const l = Math.hypot(dx, dz) || 1;
    const sx = low.x + (dx / l) * 1.1;
    const sz = low.z + (dz / l) * 1.1;
    const h = 4 * FLOOR + 1.4 + Math.max(0, terrainY(sx, sz) - low.y);
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, h, 1.3),
      new THREE.MeshStandardMaterial({ color: "#8FC4EE", transparent: true, opacity: 0.72, roughness: 0.2, emissive: "#3B78C2", emissiveIntensity: 0.25 }),
    );
    shaft.position.set(sx, low.y + h / 2 - 0.3, sz);
    shaft.castShadow = true;
    shaft.userData.buildingId = cfg.building;
    this.scene.add(shaft);
    this.addLabel(cfg.name, new THREE.Vector3(sx, low.y + h + 1, sz), "lift");
    this.addLabel(cfg.highLabel, new THREE.Vector3(high.x, high.y + 2.6, high.z), "lift");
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

  private isHigh(p: { x: number; z: number }) {
    const { low, high } = GEO.elev.levels;
    return terrainY(p.x, p.z) > (low + high) / 2;
  }

  // 저층에서 정문 쪽(서쪽)과 진리의길(동쪽) 사이를 오가면 둔덕을 돌아가는 길목을 거쳐요
  private lowSteps(from: { x: number; z: number }, to: { x: number; z: number }) {
    const west = (p: { x: number; z: number }) => p.x < LOW_ROAD_SPLIT_X;
    if (this.isHigh(from) || this.isHigh(to) || west(from) === west(to)) return [] as THREE.Vector3[];
    const road = west(from) ? LOW_ROAD : [...LOW_ROAD].reverse();
    return road.map(([x, z]) => new THREE.Vector3(x, terrainY(x, z), z));
  }

  private walkPath(steps: THREE.Vector3[]) {
    if (!steps.length) return;
    this.walkTo(steps[0]);
    this.queue = steps.slice(1);
  }

  // 다른 층(저층↔고층)으로 가야 하면 가장 가까운 엘리베이터 앞까지 걸어가고, 도착하면 알림
  private routeTo(dest: THREE.Vector3) {
    const ap = this.avatar.position;
    const here = this.isHigh(ap);
    if (here === this.isHigh(dest) || !this.lifts.length) {
      this.pending = null;
      this.walkPath([...this.lowSteps(ap, dest), dest]);
      return;
    }
    this.pending = dest.clone();
    const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let pick = this.lifts[0];
    let best = Infinity;
    for (const lf of this.lifts) {
      const enter = here ? lf.high : lf.low;
      const leave = here ? lf.low : lf.high;
      const cost = flat(ap, enter) + flat(leave, dest);
      if (cost < best) {
        best = cost;
        pick = lf;
      }
    }
    const lift = (here ? pick.high : pick.low).clone();
    if (here) {
      this.walkTo(lift);
      return;
    }
    // 저층: 정문 바깥이면 정문 사이를 지나서 엘리베이터로
    const steps: THREE.Vector3[] = [];
    const outside = (ap.x - gateMid[0]) * gateOut[0] + (ap.z - gateMid[1]) * gateOut[1] > 0;
    let from: { x: number; z: number } = ap;
    if (outside) {
      const gx = gateMid[0] - gateOut[0] * 3;
      const gz = gateMid[1] - gateOut[1] * 3;
      steps.push(new THREE.Vector3(gx, terrainY(gx, gz), gz));
      from = { x: gx, z: gz };
    }
    if (pick.cfg.id === "kimsuhwan") {
      steps.push(...this.lowSteps(from, lift));
      if (this.passBy && flat(steps.length ? steps[steps.length - 1] : from, lift) > flat(this.passBy, lift)) steps.push(this.passBy.clone());
    } else {
      steps.push(...this.lowSteps(from, lift));
    }
    steps.push(lift);
    this.walkPath(steps);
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
      this.walkPath([...this.lowSteps(to, p), p]);
    }
  }

  private addLamp(x: number, z: number) {
    const y = terrainY(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6), mat("#2E3A55"));
    post.position.set(x, y + 0.9, z);
    post.castShadow = true;
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), this.lampMat);
    bulb.position.set(x, y + 1.9, z);
    this.scene.add(post, bulb);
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
        const rise = Math.abs(terrainY(p.x + mx, p.z + mz) - p.y) / (Math.hypot(mx, mz) || 1);
        if ((mx || mz) && rise < 1 && !this.blocked(p.x + mx, p.z + mz)) {
          p.x += mx;
          p.z += mz;
          moved = true;
          break;
        }
      }
      if (!moved) this.target = null;
      p.y = terrainY(p.x, p.z);
      const yaw = Math.atan2(move.x, move.z);
      let diff = yaw - this.avatar.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.rotation.y += diff * Math.min(1, dt * 12);
    }
    // 엘리베이터 앞에 도착하면 알림 (떠났다가 다시 오면 또 알림)
    const ap = this.avatar.position;
    const high = this.isHigh(ap);
    for (const lf of this.lifts) {
      const dLow = Math.hypot(ap.x - lf.low.x, ap.z - lf.low.z);
      const dHigh = Math.hypot(ap.x - lf.high.x, ap.z - lf.high.z);
      if (dLow > 4) lf.armed.up = true;
      if (dHigh > 4) lf.armed.down = true;
      if (lf.armed.up && dLow < 2 && !high) {
        lf.armed.up = false;
        this.target = null;
        this.queue = [];
        this.cb.onElevator(lf.cfg.id, "up");
        break;
      }
      if (lf.armed.down && dHigh < 2 && high) {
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
