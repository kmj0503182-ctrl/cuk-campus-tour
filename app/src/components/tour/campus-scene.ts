// 로우폴리 성심교정 3D 장면. 브라우저 전용 모듈이라 반드시 useEffect 안에서 동적으로 불러옵니다.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

import { BUILDINGS, memoHex, type Building } from "../../lib/campus-data";

export type Mood = "day" | "sunset";
export type SceneMemo = { id: number; color: string };
export type SceneCallbacks = {
  onBuilding: (id: string) => void;
  onMemoZone: () => void;
};

const GATE_Z = 17;
const PLAZA_R = 8.5;
const WORLD_R = 64;
const START = new THREE.Vector3(0, 0, 22.5);

type Obstacle = { x: number; z: number; rot: number; hw: number; hd: number };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...extra });
}

function frontDir(b: Building) {
  const [x, z] = b.position;
  const len = Math.hypot(x, z) || 1;
  return new THREE.Vector2(-x / len, -z / len);
}

function buildingYaw(b: Building) {
  const f = frontDir(b);
  return Math.atan2(f.x, f.y) + b.rotation;
}

export function frontPoint(b: Building) {
  if (b.id === "plaza") return START.clone();
  const yaw = buildingYaw(b);
  const off = b.size[2] / 2 + 2.2;
  return new THREE.Vector3(b.position[0] + Math.sin(yaw) * off, 0, b.position[1] + Math.cos(yaw) * off);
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
  private windowMat = mat("#9CC0E8", { emissive: "#FFC56B", emissiveIntensity: 0.0 });
  private glassMat = mat("#7FB2E5", { roughness: 0.25, metalness: 0.15, emissive: "#FFC56B", emissiveIntensity: 0 });
  private lampMat = mat("#FFF1CF", { emissive: "#FFB85C", emissiveIntensity: 0.15 });
  private avatar = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private body!: THREE.Group;
  private target: THREE.Vector3 | null = null;
  private keys = new Set<string>();
  private keyboardOn = true;
  private pickables: THREE.Object3D[] = [];
  private ground!: THREE.Mesh;
  private obstacles: Obstacle[] = [];
  private memoGroup = new THREE.Group();
  private marker: THREE.Mesh;
  private markerLife = 0;
  private down = { x: 0, y: 0, t: 0 };
  private resizeObs: ResizeObserver;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private followTarget = new THREE.Vector3();
  private sunOffset = new THREE.Vector3(30, 55, 25);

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

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 400);
    const far = w / h < 0.8 ? 1.45 : 1;
    this.camera.position.set(START.x, 21 * far, START.z + 27 * far);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.reduced;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 80;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.22;
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.target.copy(START).add(new THREE.Vector3(0, 1, 0));
    this.followTarget.copy(this.controls.target);
    this.controls.update();

    this.hemi = new THREE.HemisphereLight("#ffffff", "#A8D5A2", 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#FFF4E0", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 1; sc.far = 200;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);
    this.plazaLight = new THREE.PointLight("#FFB067", 0, 26, 1.6);
    this.plazaLight.position.set(0, 4, 0);
    this.scene.add(this.plazaLight);

    this.buildGround();
    for (const b of BUILDINGS) this.buildBuilding(b);
    this.buildPlaza();
    this.buildNature();
    this.buildAvatar();
    this.scene.add(this.memoGroup);

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.9, 24),
      new THREE.MeshBasicMaterial({ color: "#0B2A6F", transparent: true, opacity: 0 }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.06;
    this.scene.add(this.marker);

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
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_R + 6, WORLD_R + 4, 2, 40), mat("#A9D49B"));
    grass.position.y = -1;
    grass.receiveShadow = true;
    this.ground = grass;
    this.scene.add(grass);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(WORLD_R + 4, WORLD_R - 2, 6, 40), mat("#C99A6E"));
    rim.position.y = -5;
    this.scene.add(rim);

    const pathMat = mat("#F4E6CF");
    const addPath = (from: THREE.Vector3, to: THREE.Vector3, width = 2.6) => {
      const len = from.distanceTo(to);
      const p = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, len), pathMat);
      p.position.set((from.x + to.x) / 2, 0.04, (from.z + to.z) / 2);
      p.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      p.receiveShadow = true;
      this.scene.add(p);
      // 길을 따라 가로등
      const steps = Math.floor(len / 9);
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        const side = i % 2 === 0 ? 1 : -1;
        const nx = Math.cos(p.rotation.y) * side * (width / 2 + 0.7);
        const nz = -Math.sin(p.rotation.y) * side * (width / 2 + 0.7);
        this.addLamp(from.x + (to.x - from.x) * t + nx, from.z + (to.z - from.z) * t + nz);
      }
    };
    for (const b of BUILDINGS) {
      if (b.id === "plaza") continue;
      const fp = frontPoint(b);
      const dir = fp.clone().setY(0).normalize();
      addPath(dir.clone().multiplyScalar(PLAZA_R - 0.5), fp);
    }
    addPath(new THREE.Vector3(0, 0, PLAZA_R - 0.5), new THREE.Vector3(0, 0, GATE_Z - 2.5), 3.2);
  }

  private addLamp(x: number, z: number) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.6, 6), mat("#2E3A55"));
    post.position.set(x, 1.3, z);
    post.castShadow = true;
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), this.lampMat);
    bulb.position.set(x, 2.75, z);
    this.scene.add(post, bulb);
  }

  private addWindows(group: THREE.Group, w: number, h: number, d: number, startY = 1.1) {
    const floors = Math.max(1, Math.floor((h - startY) / 2.1));
    const geo = new THREE.BoxGeometry(0.75, 0.95, 0.08);
    const spots: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const face = (len: number, place: (u: number, y: number) => [number, number, number, number]) => {
      const cols = Math.max(1, Math.floor(len / 1.8));
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const u = -len / 2 + (len / cols) * (c + 0.5);
          const y = startY + 0.6 + f * 2.1;
          if (y > h - 0.6) continue;
          const [x, yy, z, rot] = place(u, y);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
          spots.push(m.clone().compose(new THREE.Vector3(x, yy, z), q, s));
        }
      }
    };
    face(w, (u, y) => [u, y, d / 2 + 0.03, 0]);
    face(w, (u, y) => [u, y, -d / 2 - 0.03, 0]);
    face(d, (u, y) => [w / 2 + 0.03, y, u, Math.PI / 2]);
    face(d, (u, y) => [-w / 2 - 0.03, y, u, Math.PI / 2]);
    const inst = new THREE.InstancedMesh(geo, this.windowMat, spots.length);
    spots.forEach((mm, i) => inst.setMatrixAt(i, mm));
    group.add(inst);
  }

  private gableRoof(w: number, d: number, rh: number, color: string) {
    const shape = new THREE.Shape();
    shape.moveTo(-d / 2 - 0.4, 0);
    shape.lineTo(d / 2 + 0.4, 0);
    shape.lineTo(0, rh);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: false });
    geo.translate(0, 0, -(w + 0.6) / 2);
    geo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(geo, mat(color));
    roof.castShadow = true;
    return roof;
  }

  private buildBuilding(b: Building) {
    if (b.id === "plaza") return;
    const [w, h, d] = b.size;
    const g = new THREE.Group();
    g.position.set(b.position[0], 0, b.position[1]);
    g.rotation.y = buildingYaw(b);
    const wall = mat(b.wall);
    const roofM = mat(b.roof);
    const accent = mat(b.accent);
    const glass = this.glassMat;
    const box = (bw: number, bh: number, bd: number, m: THREE.Material, x = 0, y = bh / 2, z = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    // 창문과 옥상 난간이 있는 블록 하나
    const block = (bw: number, bh: number, bd: number, x: number, z: number, m: THREE.Material = wall, parapet = true) => {
      box(bw, bh, bd, m, x, bh / 2 + 0.4, z);
      const sub = new THREE.Group();
      sub.position.set(x, 0, z);
      this.addWindows(sub, bw, bh + 0.4, bd);
      g.add(sub);
      if (parapet) box(bw + 0.25, 0.35, bd + 0.25, roofM, x, bh + 0.57, z);
    };
    box(w + 1.2, 0.4, d + 1.2, mat("#E3D3BC"), 0, 0.2, 0);
    let top = h + 1;

    switch (b.style) {
      case "white-blocks": {
        // 니콜스관: 높이가 다른 흰 블록 여러 개
        block(w, h * 0.75, d * 0.5, 0, d * 0.25);
        block(w * 0.5, h, d * 0.55, -w * 0.24, -d * 0.22);
        block(w * 0.4, h * 0.6, d * 0.5, w * 0.28, -d * 0.22);
        box(w * 0.16, 1.3, d * 0.22, roofM, -w * 0.3, h + 1.05, -d * 0.25);
        box(w * 0.5, 0.25, 0.9, mat("#2F5DA8"), 0, h * 0.75 * 0.35, d / 2 + 0.3);
        top = h + 2;
        break;
      }
      case "courtyard": {
        // 다솔관: 가운데가 빈 사각 벽돌 건물과 모서리 탑
        const t = d * 0.3;
        block(w, h, t, 0, d / 2 - t / 2);
        block(w, h, t, 0, -d / 2 + t / 2);
        block(t, h, d - 2 * t, -w / 2 + t / 2, 0);
        block(t, h, d - 2 * t, w / 2 - t / 2, 0);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) box(1.5, h + 1.4, 1.5, wall, sx * (w / 2 - 0.4), (h + 1.4) / 2 + 0.4, sz * (d / 2 - 0.4));
        }
        box(w - 2 * t, 0.15, d - 2 * t, mat("#9ACD8A"), 0, 0.5, 0);
        top = h + 2.2;
        break;
      }
      case "library": {
        // 중앙도서관: 연보라빛 3층 몸체 + 초록 지붕선 + 둥근 차양 정문
        block(w, h, d, 0, 0, wall, false);
        const bandGeo = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.82, Math.SQRT1_2, 1, 4);
        bandGeo.rotateY(Math.PI / 4);
        const band = new THREE.Mesh(bandGeo, roofM);
        band.scale.set(w + 1.4, 1.3, d + 1.4);
        band.position.y = h + 0.4 + 0.65;
        band.castShadow = true;
        g.add(band);
        box(w * 0.82, 0.3, d * 0.82, mat("#F7F5FA"), 0, h + 1.45);
        box(2.2, 1.4, 2.2, mat("#F7F5FA"), -w * 0.18, h + 2.2);
        box(2.2, 1.4, 2.2, mat("#F7F5FA"), w * 0.18, h + 2.2);
        box(3.6, 4.2, 1, glass, 0, 2.5, d / 2 + 0.4);
        const canopy = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.35, 18, 1, false, -Math.PI / 2, Math.PI), mat("#F7F5FA"));
        canopy.position.set(0, 4.8, d / 2 + 0.9);
        canopy.castShadow = true;
        g.add(canopy);
        for (let i = 0; i < 3; i++) box(6 - i * 0.8, 0.3, 1, mat("#E6DED2"), 0, 0.55 + i * 0.3, d / 2 + 2.6 - i * 0.6);
        top = h + 3.4;
        break;
      }
      case "tower": {
        // 김수환관: 높은 탑 + 세로 유리 띠 + 낮은 날개동 + 보라빛 둥근 별관
        block(w * 0.5, h, d * 0.6, 0, d * 0.2);
        box(w * 0.14, h * 0.85, 0.3, glass, 0, h * 0.45 + 0.6, d * 0.5 + 0.05);
        box(w * 0.2, 1.6, d * 0.3, roofM, 0, h + 1.5, d * 0.2);
        block(w * 0.4, h * 0.45, d * 0.75, -w * 0.45, 0);
        block(w * 0.3, h * 0.35, d * 0.6, w * 0.42, d * 0.1);
        const annex = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.33, d * 0.33, h * 0.25, 14), mat("#B9B3E0"));
        annex.position.set(w * 0.48, h * 0.125 + 0.4, -d * 0.38);
        annex.castShadow = true;
        g.add(annex);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.335, d * 0.335, 1.3, 14, 1, true), glass);
        ring.position.set(w * 0.48, h * 0.13, -d * 0.38);
        g.add(ring);
        top = h + 2.4;
        break;
      }
      case "brick-glass": {
        // 학생미래인재관: 붉은 벽돌 + 파란 유리면 + 파란 지붕
        block(w, h, d * 0.5, 0, d * 0.25);
        block(w * 0.42, h * 1.1, d * 0.5, -w * 0.29, -d * 0.25, wall, false);
        box(w * 0.44, 0.5, d * 0.52, mat("#3F6FB5"), -w * 0.29, h * 1.1 + 0.65, -d * 0.25);
        box(w * 0.3, h * 0.75, 0.3, glass, w * 0.12, h * 0.42 + 0.4, d / 2 + 0.05);
        box(w * 0.98, 0.9, 0.25, glass, 0, h * 0.72, d / 2 + 0.08);
        box(w * 0.36, h * 0.8, d * 0.45, wall, w * 0.31, h * 0.4 + 0.4, -d * 0.25);
        top = h * 1.1 + 1.6;
        break;
      }
      default:
        break;
    }
    if (b.style !== "library") {
      box(2.2, 2.6, 0.3, accent, 0, 1.7, d / 2 + 0.1);
      box(3.6, 0.25, 1.6, roofM, 0, 3.2, d / 2 + 0.8);
    }

    g.traverse((o) => {
      o.userData.buildingId = b.id;
    });
    this.pickables.push(g);
    this.scene.add(g);
    this.obstacles.push({
      x: b.position[0],
      z: b.position[1],
      rot: buildingYaw(b),
      hw: b.style === "tower" ? w * 0.68 : w / 2 + 0.6,
      hd: d / 2 + (b.style === "library" ? 3.2 : 1.2),
    });
    this.addLabel(b.shortName, new THREE.Vector3(b.position[0], top + 1.8, b.position[1]));
  }

  private gatePanelTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 760;
    const ctx = c.getContext("2d")!;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const draw = (img?: HTMLImageElement) => {
      ctx.fillStyle = "#22389A";
      ctx.fillRect(0, 0, 128, 760);
      ctx.strokeStyle = "#5A6FC4";
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, 116, 748);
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
    const img = new Image();
    img.onload = () => draw(img);
    img.src = "/assets/cuk-emblem.png";
    return tex;
  }

  private addWindowsOffset(g: THREE.Group, w: number, h: number, d: number, x: number) {
    const sub = new THREE.Group();
    sub.position.x = x;
    this.addWindows(sub, w, h, d);
    g.add(sub);
  }

  private addLabel(text: string, at: THREE.Vector3, kind = "building") {
    const div = document.createElement("div");
    div.className = `ct-label ct-label--${kind}`;
    div.textContent = text;
    const obj = new CSS2DObject(div);
    obj.position.copy(at);
    this.scene.add(obj);
  }

  private buildPlaza() {
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA_R, PLAZA_R + 0.3, 0.2, 32), mat("#F6E9D3"));
    plaza.position.y = 0.06;
    plaza.receiveShadow = true;
    plaza.userData.buildingId = "plaza";
    this.scene.add(plaza);
    this.pickables.push(plaza);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.24, 24), mat("#E9CFA9"));
    inner.position.y = 0.08;
    inner.receiveShadow = true;
    this.scene.add(inner);

    // 응원 메모 게시판(등불 존)
    const board = new THREE.Group();
    const wood = mat("#9A6A45");
    const post = (x: number) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), wood);
      p.position.set(x, 1.5, 0);
      p.castShadow = true;
      board.add(p);
    };
    post(-1.9);
    post(1.9);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2, 0.25), mat("#FFF6E5"));
    panel.position.set(0, 2.1, 0.05);
    panel.castShadow = true;
    board.add(panel);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.3, 0.6), mat("#0B2A6F"));
    cap.position.set(0, 3.25, 0);
    board.add(cap);
    const notes = ["#F7C6A8", "#F8E3A1", "#BFE3CF", "#BFD8F2", "#DCCDF0", "#F7C6A8"];
    notes.forEach((c, i) => {
      const n = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.05), mat(c));
      n.position.set(-1.55 + (i % 3) * 1.55, 2.5 - Math.floor(i / 3) * 0.8, 0.2);
      n.rotation.z = (i % 2 ? 1 : -1) * 0.08;
      board.add(n);
    });
    board.position.set(0, 0, -1);
    board.traverse((o) => {
      o.userData.memoZone = true;
    });
    this.scene.add(board);
    this.pickables.push(board);
    this.obstacles.push({ x: 0, z: -1, rot: 0, hw: 2.6, hd: 0.8 });
    this.addLabel("응원 메모 등불", new THREE.Vector3(0, 4.4, -1), "memo");

    // 벤치
    const benchMat = mat("#B98157");
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.7), benchMat);
      seat.position.y = 0.55;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.14), benchMat);
      back.position.set(0, 0.95, -0.32);
      const legMat = mat("#2E3A55");
      for (const lx of [-0.9, 0.9]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.6), legMat);
        l.position.set(lx, 0.27, 0);
        bench.add(l);
      }
      bench.add(seat, back);
      bench.traverse((o) => (o.castShadow = true));
      const r = PLAZA_R + 1.4;
      bench.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
      bench.rotation.y = a + Math.PI;
      this.scene.add(bench);
    }

    // 정문: 실제 정문처럼 떨어져 선 두 개의 밝은 돌기둥과 남색 현판
    const gate = new THREE.Group();
    const stone = mat("#DAD7D0");
    const panelMat = new THREE.MeshStandardMaterial({ map: this.gatePanelTexture(), roughness: 0.55 });
    for (const x of [-4.8, 4.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 1.6), stone);
      pillar.position.set(x, 4.5, 0);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 1.8), mat("#C9C5BC"));
      cap.position.set(x, 9.1, 0);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 7.7), panelMat);
      front.position.set(x, 4.7, 0.81);
      const back = front.clone();
      back.position.z = -0.81;
      back.rotation.y = Math.PI;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 2), mat("#BDB8AE"));
      plinth.position.set(x, 0.25, 0);
      gate.add(pillar, cap, front, back, plinth);
      this.obstacles.push({ x, z: GATE_Z, rot: 0, hw: 1.1, hd: 0.9 });
    }
    gate.position.set(0, 0, GATE_Z);
    gate.traverse((o) => {
      o.userData.buildingId = "plaza";
    });
    this.scene.add(gate);
    this.pickables.push(gate);
    this.addLabel("정문 & 성심광장", new THREE.Vector3(0, 10.6, GATE_Z));

    // 정문 앞 차도
    const road = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 16), mat("#9B9DA2"));
    road.position.set(0, 0.05, GATE_Z + 5);
    road.receiveShadow = true;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 16), mat("#F2C230"));
    line.position.set(0, 0.06, GATE_Z + 5);
    this.scene.add(road, line);

    // 등불 몇 개
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.addLamp(Math.sin(a) * (PLAZA_R - 0.8), Math.cos(a) * (PLAZA_R - 0.8));
    }
  }

  private nearPath(x: number, z: number) {
    const segs: [number, number, number, number][] = [[0, 0, 0, GATE_Z + 8]];
    for (const b of BUILDINGS) {
      if (b.id === "plaza") continue;
      const f = frontPoint(b);
      segs.push([0, 0, f.x, f.z]);
    }
    return segs.some(([ax, az, bx, bz]) => {
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < 3.2;
    });
  }

  private blocked(x: number, z: number, pad: number) {
    if (Math.hypot(x, z) < PLAZA_R + 3) return true;
    if (Math.abs(x) < 6.5 && z > GATE_Z - 3 && z < GATE_Z + 14) return true;
    return this.obstacles.some((o) => {
      const dx = x - o.x;
      const dz = z - o.z;
      const lx = dx * Math.cos(o.rot) - dz * Math.sin(o.rot);
      const lz = dx * Math.sin(o.rot) + dz * Math.cos(o.rot);
      return Math.abs(lx) < o.hw + pad && Math.abs(lz) < o.hd + pad;
    });
  }

  private buildNature() {
    const rand = rng(1855);
    const spots: { x: number; z: number; s: number }[] = [];
    let guard = 0;
    while (spots.length < 95 && guard++ < 4000) {
      const a = rand() * Math.PI * 2;
      const r = 10 + Math.sqrt(rand()) * (WORLD_R - 12);
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (this.blocked(x, z, 2.2) || this.nearPath(x, z)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3)) continue;
      spots.push({ x, z, s: 0.8 + rand() * 0.7 });
    }
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6), mat("#8A5E3C"), spots.length);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.45, 0), mat("#ffffff"), spots.length);
    const greens = ["#7FBF8E", "#9ACD8A", "#6FAE84", "#B4D98F", "#F2B8A0"];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach((s, i) => {
      m.compose(new THREE.Vector3(s.x, 0.8 * s.s, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
      trunk.setMatrixAt(i, m);
      q.setFromEuler(new THREE.Euler(0, rand() * 3, 0));
      m.compose(new THREE.Vector3(s.x, 2.4 * s.s, s.z), q, new THREE.Vector3(s.s, s.s * 1.15, s.s));
      crown.setMatrixAt(i, m);
      crown.setColorAt(i, new THREE.Color(greens[i % 9 === 0 ? 4 : Math.floor(rand() * 4)]));
      this.obstacles.push({ x: s.x, z: s.z, rot: 0, hw: 0.5 * s.s, hd: 0.5 * s.s });
    });
    trunk.castShadow = crown.castShadow = true;
    this.scene.add(trunk, crown);

    // 꽃 덤불
    const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.55, 0), mat("#ffffff"), 40);
    const flowers = ["#F7C6A8", "#F8E3A1", "#DCCDF0", "#9ACD8A"];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = PLAZA_R + 2.6 + (i % 2) * 0.5;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const ok = !this.nearPath(x, z);
      m.compose(new THREE.Vector3(x, ok ? 0.3 : -3, z), q, new THREE.Vector3(1, 0.8, 1));
      bushes.setMatrixAt(i, m);
      bushes.setColorAt(i, new THREE.Color(flowers[i % 4]));
    }
    bushes.castShadow = true;
    this.scene.add(bushes);
  }

  private buildAvatar() {
    const body = new THREE.Group();
    const navy = mat("#0B2A6F");
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.2, 8), navy);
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
    this.avatar.traverse((o) => (o.castShadow = true));
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.7, 16),
      new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.12 }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.05;
    this.avatar.add(shadowDisc);
    this.avatar.position.copy(START);
    this.avatar.rotation.y = Math.PI;
    this.scene.add(this.avatar);
    this.addLabel("나", new THREE.Vector3(0, 3.2, 0), "me");
    const me = this.scene.children[this.scene.children.length - 1];
    this.scene.remove(me);
    this.avatar.add(me);
  }

  // ---------- 공개 메서드 ----------
  setMood(mood: Mood) {
    const day = mood === "day";
    const sky = new THREE.Color(day ? "#CFE8F5" : "#F4B79C");
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 85, 190);
    this.hemi.color.set(day ? "#FFFFFF" : "#FFD2B8");
    this.hemi.groundColor.set(day ? "#A8D5A2" : "#B48FA0");
    this.hemi.intensity = day ? 1.6 : 1.45;
    this.sun.color.set(day ? "#FFF4E0" : "#FF9A62");
    this.sun.intensity = day ? 2.6 : 2.5;
    this.sunOffset.set(day ? 30 : -40, day ? 55 : 26, day ? 25 : 20);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);
    this.windowMat.emissiveIntensity = day ? 0 : 1.1;
    this.glassMat.emissiveIntensity = day ? 0 : 0.6;
    this.lampMat.emissiveIntensity = day ? 0.15 : 2.4;
    this.plazaLight.intensity = day ? 0 : 55;
    this.container.dataset.mood = mood;
  }

  focusBuilding(id: string) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (!b) return;
    const p = frontPoint(b);
    this.target = null;
    this.avatar.position.copy(p);
    const center = new THREE.Vector3(b.position[0], 0, b.position[1]);
    if (b.id === "plaza") center.set(0, 0, 0);
    this.avatar.rotation.y = Math.atan2(center.x - p.x, center.z - p.z);
    if (this.reduced) this.snapCamera();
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
    const list = memos.slice(0, 36);
    list.forEach((memo, i) => {
      const ring = i < 18 ? 0 : 1;
      const k = ring === 0 ? i : i - 18;
      const a = (k / 18) * Math.PI * 2 + ring * 0.17 + 0.09;
      const r = 4.6 + ring * 1.6;
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5), mat("#9A6A45"));
      stick.position.y = 0.55;
      const glow = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.32, 0),
        mat(memoHex(memo.color), { emissive: memoHex(memo.color), emissiveIntensity: 0.55 }),
      );
      glow.position.y = 1.35;
      glow.userData.bob = i * 0.7;
      g.add(stick, glow);
      g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r - 0.4);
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
        this.walkTo(new THREE.Vector3(0, 0, 2.4));
        this.cb.onMemoZone();
        return;
      }
      const id = h.object.userData.buildingId as string | undefined;
      if (id && id !== "plaza") {
        const b = BUILDINGS.find((x) => x.id === id);
        if (b) this.walkTo(frontPoint(b));
        this.cb.onBuilding(id);
        return;
      }
      if (id === "plaza" && h.object.parent && h.object.parent !== this.scene) {
        this.cb.onBuilding("plaza");
        return;
      }
      if (h.object === this.ground || id === "plaza") {
        this.walkTo(h.point.clone().setY(0));
        return;
      }
    }
  };

  private walkTo(p: THREE.Vector3) {
    if (p.length() > WORLD_R - 1) p.setLength(WORLD_R - 1);
    this.target = p;
    this.marker.position.set(p.x, 0.08, p.z);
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

  private collide(p: THREE.Vector3) {
    const pad = 0.55;
    for (const o of this.obstacles) {
      const dx = p.x - o.x;
      const dz = p.z - o.z;
      const c = Math.cos(o.rot);
      const s = Math.sin(o.rot);
      let lx = dx * c - dz * s;
      let lz = dx * s + dz * c;
      const ex = o.hw + pad - Math.abs(lx);
      const ez = o.hd + pad - Math.abs(lz);
      if (ex > 0 && ez > 0) {
        if (ex < ez) lx += Math.sign(lx || 1) * ex;
        else lz += Math.sign(lz || 1) * ez;
        p.x = o.x + lx * c + lz * s;
        p.z = o.z - lx * s + lz * c;
      }
    }
    if (p.length() > WORLD_R - 1) p.setLength(WORLD_R - 1);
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
      if (d.length() < 0.25) this.target = null;
      else move.copy(d);
    }

    const walking = move.lengthSq() > 0.0001;
    if (walking) {
      move.normalize().multiplyScalar(7.5 * dt);
      const before = this.avatar.position.clone();
      this.avatar.position.add(move);
      this.collide(this.avatar.position);
      if (this.target && this.avatar.position.distanceTo(before) < move.length() * 0.2) this.target = null;
      const yaw = Math.atan2(move.x, move.z);
      let diff = yaw - this.avatar.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.rotation.y += diff * Math.min(1, dt * 12);
    }
    const swing = walking && !this.reduced ? Math.sin(t * 11) * 0.55 : 0;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.body.position.y = walking && !this.reduced ? Math.abs(Math.sin(t * 11)) * 0.08 : 0;

    // 카메라가 아바타를 부드럽게 따라감
    const desired = this.avatar.position.clone().add(new THREE.Vector3(0, 1, 0));
    const k = this.reduced ? 1 : 1 - Math.pow(0.0008, dt);
    const delta = desired.sub(this.controls.target).multiplyScalar(k);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
    this.controls.update();

    this.sun.target.position.copy(this.controls.target);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);

    if (!this.reduced) {
      for (const g of this.memoGroup.children) {
        const glow = g.children[1];
        if (glow) glow.position.y = 1.35 + Math.sin(t * 1.6 + (glow.userData.bob as number)) * 0.12;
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
