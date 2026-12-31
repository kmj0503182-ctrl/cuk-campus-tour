// 건물 안을 위에서 내려다보며 걷는 장면. 바깥 캠퍼스와 따로 그리고, 열 때만 불러와요.
import * as THREE from "three";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

import type { OutfitId } from "../../lib/departments";
import type { IndoorPlan, Px } from "../../lib/indoor-plan";
import { CHAR_HEIGHT, buildCharacter, disposeRig, type CharacterId, type Rig } from "./characters";
import { tryLoadCharacterGlb } from "./glb-loader";
import { CameraRig } from "./camera-rig";
import { buildDesks, buildSign } from "./indoor-furniture";
import { LabelFit } from "./label-fit";
import { snapFrame } from "./photo";

type V2 = { x: number; z: number };
type Box = { x1: number; z1: number; x2: number; z2: number };

const PERSON = 0.64; // 캐릭터 모델을 사람 키(약 1.7m)로 줄이는 비율
const SPEED = 2.7; // 걷는 속도(m/s)
const WALL_H = 1.15; // 안이 보이게 벽을 낮게 잘라 그려요
const WALL_T = 0.2;
const BODY = 0.34; // 벽과 가구에서 떨어지는 거리(m)
const CELL = 0.25;
const BED = { w: 0.8, l: 1.8, h: 0.42 }; // 간이 침대
const SPOT_COLOR = { lift: "#3B78C2", toilet: "#7A5BB5", exit: "#1E8A4C", aed: "#C22F2F", gate: "#24508A" } as const;

export class IndoorScene {
  private renderer: THREE.WebGLRenderer;
  private labels = new CSS2DRenderer();
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
  private controls: CameraRig;
  private clock = new THREE.Clock();
  private avatar = new THREE.Group();
  private rig: Rig;
  private floor: THREE.Mesh;
  private tile: THREE.Texture;
  private solids: Box[] = [];
  private path: V2[] = [];
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private marker: THREE.Mesh;
  private spotLabels: CSS2DObject[] = [];
  private tags: CSS2DObject[] = [];
  private fit: LabelFit;
  private grid: Uint8Array;
  private cols: number;
  private rows: number;
  private room = "";
  private down: { x: number; y: number; id: number } | null = null;
  private stride = 0;
  private rolled = 0;
  private leaving = false;
  private wheels: boolean;
  private rigReady = false; // 보여 줄 캐릭터 모델이 정해졌는지
  private shade: THREE.Mesh; // 발밑 그림자
  private beds: { x: number; z: number; head: 1 | -1; stand: V2; box: Box }[] = [];
  private bedMeshes: THREE.Mesh[] = [];
  private bedGoal = -1; // 눌러서 고른 침대
  private leftBed = -1; // 방금 일어난 침대(멀어지기 전에는 저절로 다시 눕지 않아요)
  private lying: { rig: Rig; ready: boolean } | null = null; // ready: 누운 뒤 이동 키를 한 번 뗐는지
  private resizeObs: ResizeObserver;

  constructor(
    private container: HTMLElement,
    private plan: IndoorPlan,
    private opts: { character: CharacterId; outfit: OutfitId | null; reducedMotion: boolean; onRoom: (id: string) => void; onRest: (lying: boolean) => void; onExit: () => void },
  ) {
    this.wheels = opts.character === "wheel";
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const el = this.renderer.domElement;
    el.style.touchAction = "none";
    this.labels.domElement.className = "ct-indoor-labels";
    container.append(el, this.labels.domElement);
    this.fit = new LabelFit(container, ".ct-indoor-head > *, .ct-indoor-info, .ct-indoor .ct-stick");

    this.scene.background = new THREE.Color("#E9EEF3");
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#D9CDBD", 2.1));
    const sun = new THREE.DirectionalLight("#FFF3DF", 1.8);
    sun.position.set(-12, 24, 14);
    this.scene.add(sun);

    const [w, h] = plan.size;
    this.floor = this.slab([0, 0, w, h], "#ffffff", 0);
    (this.floor.material as THREE.MeshStandardMaterial).map = this.tile = this.tiles(w * plan.scale, h * plan.scale);
    this.buildWalls();
    this.buildFurniture();
    this.buildLabels();

    this.cols = Math.ceil((w * plan.scale) / CELL);
    this.rows = Math.ceil((h * plan.scale) / CELL);
    this.grid = new Uint8Array(this.cols * this.rows);
    for (let i = 0; i < this.grid.length; i++) {
      const c = this.cell(i);
      this.grid[i] = this.blocked(c.x, c.z) ? 1 : 0;
    }

    this.rig = buildCharacter(opts.character, opts.outfit);
    this.rig.group.scale.setScalar(PERSON);
    this.rig.group.visible = false; // 모델을 불러오는 동안에는 예전 캐릭터가 비치지 않게 숨겨 둬요
    const shade = this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: "#3A2F25", transparent: true, opacity: 0.2, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.03;
    this.avatar.add(this.rig.group, shade);
    void tryLoadCharacterGlb(opts.character, opts.outfit)
      .catch(() => null)
      .then((glbRig) => {
        if (this.disposed) {
          if (glbRig) disposeRig(glbRig);
          return;
        }
        this.rigReady = true;
        if (!glbRig) {
          this.rig.group.visible = true; // 모델이 없을 때만 코드로 만든 캐릭터를 써요
          return;
        }
        glbRig.group.scale.setScalar(PERSON);
        this.avatar.remove(this.rig.group);
        disposeRig(this.rig);
        this.rig = glbRig;
        this.avatar.add(this.rig.group);
      });
    const start = this.at(plan.start);
    this.avatar.position.set(start.x, 0, start.z);
    this.avatar.rotation.y = Math.PI; // 안쪽을 보고 서요
    this.scene.add(this.avatar);

    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 28), new THREE.MeshBasicMaterial({ color: "#E8846B" }));
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.scene.add(this.marker);

    // 세로로 긴 휴대폰 화면에서는 배치가 보이게 더 멀리서 봐요
    const back = container.clientWidth < container.clientHeight ? 1.75 : 1;
    this.camera.position.set(start.x, 13 * back, start.z + 11 * back);
    this.controls = new CameraRig(this.camera, el, opts.reducedMotion, () => 0, {
      tilt: { min: 0.15, max: 1.12 },
      zoom: { min: 6, max: 48 },
      ahead: 0,
    });
    this.controls.target.set(start.x, 1, start.z);
    this.controls.sync();

    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointerup", this.onUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    const info = container.parentElement?.querySelector(".ct-indoor-info");
    if (info) this.resizeObs.observe(info);
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  // 가장 가까운 침대로 걸어가 누워요
  goToBed() {
    if (this.lying) return;
    const p = this.avatar.position;
    const far = (i: number) => Math.hypot(this.beds[i].stand.x - p.x, this.beds[i].stand.z - p.z);
    this.toBed(this.beds.reduce((best, _, i) => (far(i) < far(best) ? i : best), 0));
  }

  // 방 바로가기: 걸어서 이동해요
  goTo(roomId: string) {
    const to = this.plan.rooms.find((r) => r.id === roomId)?.goTo;
    if (to) this.walkTo(this.at(to));
  }

  // 인증샷: 지금 보이는 장면(이름표와 도착 표시는 빼고)
  takePhoto() {
    const draw = () => this.renderer.render(this.scene, this.camera);
    const marked = this.marker.visible;
    this.marker.visible = false;
    try {
      return snapFrame(this.renderer, draw);
    } finally {
      this.marker.visible = marked;
      draw();
    }
  }

  // 인증샷을 보는 동안 멈춰요
  setPaused(on: boolean) {
    this.keys.clear();
    this.renderer.setAnimationLoop(on ? null : this.tick);
  }

  private disposed = false;

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    this.fit.dispose();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.controls.dispose();
    this.getUp();
    this.avatar.remove(this.rig.group);
    disposeRig(this.rig);
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshStandardMaterial;
      if (m.map !== this.tile) m.map?.dispose();
      m.dispose();
    });
    this.tile.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    el.remove();
    this.labels.domElement.remove();
  }

  // ---------- 만들기 ----------
  private at([x, y]: Px): V2 {
    return { x: x * this.plan.scale, z: y * this.plan.scale };
  }

  private slab([x1, y1, x2, y2]: [number, number, number, number], color: string, y: number) {
    const a = this.at([x1, y1]);
    const b = this.at([x2, y2]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b.x - a.x, b.z - a.z), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    this.scene.add(m);
    return m;
  }

  // 바닥 타일
  private tiles(w: number, d: number) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = this.plan.floor.base;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = this.plan.floor.line;
    g.lineWidth = 2;
    g.strokeRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 1.2, d / 1.2);
    t.anisotropy = 4;
    return t;
  }

  private box([x1, y1, x2, y2]: [number, number, number, number]): Box {
    const a = this.at([x1, y1]);
    const b = this.at([x2, y2]);
    return { x1: a.x, z1: a.z, x2: b.x, z2: b.z };
  }

  // 책장에 꽂힌 책. across는 가로로 뻗은 책장
  private books(b: Box, side: 1 | -1, across = false) {
    const colors = ["#8C3B2E", "#2F4F6F", "#D8C9A8", "#4C6B4F", "#B98A3C", "#5B4A6B", "#E9E2D2"].map((c) => new THREE.Color(c));
    const per = Math.floor((across ? b.x2 - b.x1 - 0.1 : b.z2 - b.z1 - 0.1) / 0.13);
    if (per < 1) return;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), per * 3);
    const m = new THREE.Matrix4();
    for (let i = 0; i < per * 3; i++) {
      const tall = 0.2 + ((i * 7) % 5) * 0.018;
      const y = 0.08 + (i % 3) * 0.36 + tall / 2;
      const t = 0.12 + Math.floor(i / 3) * 0.13;
      if (across) m.makeRotationY(Math.PI / 2).scale(new THREE.Vector3(1, tall, 1)).setPosition(b.x1 + t, y, (side > 0 ? b.z2 : b.z1) + side * 0.03);
      else m.makeScale(1, tall, 1).setPosition((side > 0 ? b.x2 : b.x1) + side * 0.03, y, b.z1 + t);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[(i * 5 + Math.floor(i / 4)) % colors.length]);
    }
    this.scene.add(mesh);
  }

  private block(b: Box, height: number, color: string, bottom = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.x2 - b.x1, height, b.z2 - b.z1), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    m.position.set((b.x1 + b.x2) / 2, bottom + height / 2, (b.z1 + b.z2) / 2);
    this.scene.add(m);
    return m;
  }

  private buildWalls() {
    for (const r of this.plan.rooms) if (!r.goTo || r.floor) this.slab(r.area, r.goTo ? r.floor! : "#D5D3CF", 0.01); // 회색은 들어갈 수 없는 방
    const half = 6; // 통로 바닥 띠의 절반 두께(그림 픽셀)
    for (const w of this.plan.walls) {
      const across = w.from[1] === w.to[1];
      const k = across ? 0 : 1;
      const fixed = w.from[1 - k];
      const holes = [...(w.doors ?? []), ...(w.guessed ?? [])].sort((a, b) => a[0] - b[0]);
      let from = w.from[k];
      for (const [s, e] of [...holes, [w.to[k], w.to[k]] as [number, number]]) {
        const a = this.at(across ? [from, fixed] : [fixed, from]);
        const b = this.at(across ? [s, fixed] : [fixed, s]);
        const t = WALL_T / 2;
        const box = across ? { x1: a.x, x2: b.x, z1: a.z - t, z2: a.z + t } : { x1: a.x - t, x2: a.x + t, z1: a.z, z2: b.z };
        if (w.look === "glass") {
          const m = this.block(box, WALL_H, "#A9D3E6").material as THREE.MeshStandardMaterial;
          Object.assign(m, { transparent: true, opacity: 0.38, depthWrite: false, roughness: 0.2 });
        } else if (w.look === "window") this.windows(box, across);
        else this.block(box, WALL_H, w.look === "books" ? "#6A452D" : "#FBFAF7");
        if (w.look === "books" && w.shelfSide) this.books(box, w.shelfSide);
        const cap = w.look === "glass" ? "#7F8C95" : w.look === "books" ? "#8A5C3C" : w.look === "window" ? "#24282C" : "#557B6C";
        this.block({ x1: box.x1 - 0.02, x2: box.x2 + 0.02, z1: box.z1 - 0.02, z2: box.z2 + 0.02 }, 0.06, cap, WALL_H);
        this.solids.push(box);
        from = e;
      }
      const strip = (list: [number, number][] | undefined, color: string) =>
        list?.forEach(([s, e]) => this.slab(across ? [s, fixed - half, e, fixed + half] : [fixed - half, s, fixed + half, e], color, 0.02));
      strip(w.doors, "#A9C3DF");
    }
  }

  // 창문 벽: 낮은 벽 위에 검은 창틀과 유리
  private windows(b: Box, across: boolean) {
    this.block(b, 0.4, "#FBFAF7");
    const g = this.block(b, WALL_H - 0.4, "#BFE0EE", 0.4).material as THREE.MeshStandardMaterial;
    Object.assign(g, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.2 });
    const len = across ? b.x2 - b.x1 : b.z2 - b.z1;
    const n = Math.max(1, Math.round(len / 1.3));
    const at = (t: number) => (across ? { x1: b.x1 + t - 0.03, x2: b.x1 + t + 0.03, z1: b.z1, z2: b.z2 } : { x1: b.x1, x2: b.x2, z1: b.z1 + t - 0.03, z2: b.z1 + t + 0.03 });
    for (let i = 0; i <= n; i++) this.block(at((len * i) / n), WALL_H - 0.4, "#24282C", 0.4);
  }

  // 간이 침대: 낮은 철제 다리, 남색 매트, 통로 쪽 베개. 긴 쪽이 칸막이를 따라 가로로 놓여요
  private buildBeds() {
    for (const b of this.plan.beds ?? []) {
      const { x, z } = this.at(b.at);
      const box = { x1: x - BED.l / 2, x2: x + BED.l / 2, z1: z - BED.w / 2, z2: z + BED.w / 2 };
      const stand = { x: x + b.head * 0.1, z: z - BED.w / 2 - 0.52 };
      if (b.look === "wave") {
        const m = this.lounger(x, z, b.head);
        this.bedMeshes.push(m, m); // 침대마다 둘씩 세니 자리를 맞춰요
        this.solids.push(box);
        this.beds.push({ x, z, head: b.head, box, stand });
        continue;
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const [lx, lz] = [x + sx * (BED.l / 2 - 0.12), z + sz * (BED.w / 2 - 0.06)];
          this.block({ x1: lx - 0.025, x2: lx + 0.025, z1: lz - 0.025, z2: lz + 0.025 }, BED.h - 0.1, "#8E979F");
        }
      }
      const pillow = x + b.head * (BED.l / 2 - 0.225);
      this.bedMeshes.push(
        this.block(box, 0.12, "#2F4468", BED.h - 0.12),
        this.block({ x1: pillow - 0.175, x2: pillow + 0.175, z1: z - 0.3, z2: z + 0.3 }, 0.09, "#F4F1EA", BED.h),
      );
      this.solids.push(box);
      this.beds.push({ x, z, head: b.head, box, stand });
    }
  }

  // 쉼;남의 긴 의자: 무릎이 봉긋하고 머리 쪽이 높은 청록색 물결 모양 (사진 4261)
  private lounger(x: number, z: number, head: 1 | -1) {
    const e = BED.l / 2;
    const side = new THREE.Shape();
    side.moveTo(-e, 0.04);
    side.lineTo(-e, 0.38);
    side.bezierCurveTo(-e * 0.6, 0.45, -e * 0.45, 0.52, -e * 0.15, 0.47);
    side.bezierCurveTo(e * 0.25, 0.42, e * 0.5, 0.68, e, 0.82);
    side.lineTo(e, 0.04);
    const g = new THREE.ExtrudeGeometry(side, { depth: BED.w - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -(BED.w - 0.06) / 2);
    if (head < 0) g.rotateY(Math.PI);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#2F6579", roughness: 0.6 }));
    m.position.set(x, 0, z);
    this.scene.add(m);
    return m;
  }

  private buildFurniture() {
    this.buildBeds();
    const wood = "#C79A6B";
    for (const b of this.plan.blocks) {
      const box = this.box(b.area);
      const m = this.block(box, b.height - (b.bottom ?? 0), b.color, b.bottom);
      if (b.faint) Object.assign(m.material, { transparent: true, opacity: 0.4, depthWrite: false });
      this.solids.push(box);
    }
    if (this.wheels) for (const n of this.plan.narrow) this.solids.push(this.box(n));
    for (const s of this.plan.spots) if (s.kind === "lift") this.lift(this.at(s.at), s.facing ?? 1);
    if (this.plan.desks) this.solids.push(...buildDesks(this.scene, this.plan.desks, (area) => this.box(area)));
    for (const s of this.plan.shelves ?? []) {
      const box = this.box(s.area);
      this.block(box, WALL_H, "#6A452D");
      this.block({ x1: box.x1 - 0.02, x2: box.x2 + 0.02, z1: box.z1 - 0.04, z2: box.z2 + 0.04 }, 0.06, "#8A5C3C", WALL_H);
      this.books(box, s.face, true);
      this.solids.push(box);
    }
    for (const s of this.plan.signs ?? []) {
      const [a, b] = [this.at(s.from), this.at(s.to)];
      buildSign(this.scene, s.text, (a.x + b.x) / 2, WALL_H + 0.08, a.z + 0.13, b.x - a.x, 0.42);
    }
    if (this.plan.stools) this.stools();
    const r = 0.38;
    for (const line of this.plan.strokes) {
      const pts = line.map((p) => this.at(p));
      pts.forEach((p, i) => {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.74, 14), new THREE.MeshStandardMaterial({ color: wood, roughness: 0.85 }));
        cap.position.set(p.x, 0.37, p.z);
        this.scene.add(cap);
        const q = pts[i + 1];
        if (!q) return;
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.74, len), cap.material);
        seg.position.set((p.x + q.x) / 2, 0.37, (p.z + q.z) / 2);
        seg.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
        this.scene.add(seg);
        const n = Math.ceil(len / 0.3);
        for (let j = 0; j <= n; j++) {
          const x = p.x + ((q.x - p.x) * j) / n;
          const z = p.z + ((q.z - p.z) * j) / n;
          this.solids.push({ x1: x - r * 0.8, x2: x + r * 0.8, z1: z - r * 0.8, z2: z + r * 0.8 });
        }
      });
    }
    for (const c of this.plan.chairs) {
      const { x, z } = this.at(c.at);
      const box = { x1: x - 0.24, x2: x + 0.24, z1: z - 0.24, z2: z + 0.24 };
      this.block(box, 0.45, "#5F87B8");
      const bx = x - c.yaw * 0.2;
      this.block({ x1: bx - 0.04, x2: bx + 0.04, z1: box.z1, z2: box.z2 }, 0.42, "#4A6F9C", 0.45);
      this.solids.push(box);
    }
  }

  // 글자 모양 책상 둘레의 둥근 의자. 배치도처럼 책상 양쪽에 붙여 놓아요
  private stools() {
    const near = 0.52;
    const lines = this.plan.strokes.map((l) => l.map((p) => this.at(p)));
    const gap = (x: number, z: number) =>
      Math.min(...lines.flatMap((l) => l.slice(1).map((q, i) => {
        const p = l[i];
        const [dx, dz] = [q.x - p.x, q.z - p.z];
        const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - p.x - dx * t, z - p.z - dz * t);
      })));
    const spots: V2[] = [];
    for (const l of lines) {
      l.slice(1).forEach((q, i) => {
        const p = l[i];
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const n = Math.max(1, Math.round(len / 0.8));
        for (let k = 0; k < n; k++) {
          for (const s of [-1, 1]) {
            const t = (k + 0.5) / n;
            const x = p.x + (q.x - p.x) * t - ((q.z - p.z) / len) * s * near;
            const z = p.z + (q.z - p.z) * t + ((q.x - p.x) / len) * s * near;
            if (gap(x, z) > near - 0.03 && spots.every((o) => Math.hypot(o.x - x, o.z - z) > 0.62)) spots.push({ x, z });
          }
        }
      });
    }
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.15, 0.45, 12), new THREE.MeshStandardMaterial({ color: "#EFE9DD", roughness: 0.9 }), spots.length);
    spots.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(p.x, 0.225, p.z)));
    this.scene.add(mesh);
  }

  // 엘리베이터: 흰 벽에 금색 문
  private lift(p: V2, face: 1 | -1) {
    const box = { x1: p.x - 1.3, x2: p.x + 1.3, z1: p.z - 0.55, z2: p.z + 0.55 };
    this.block(box, 2.2, "#F4F1EA");
    this.solids.push(box);
    const z = p.z + face * 0.57;
    this.block({ x1: p.x - 0.72, x2: p.x + 0.72, z1: z - 0.03, z2: z + 0.03 }, 2.05, "#7A5C3E");
    for (const s of [-1, 1]) {
      const x = p.x + s * 0.29;
      this.block({ x1: x - 0.275, x2: x + 0.275, z1: z + face * 0.04 - 0.02, z2: z + face * 0.04 + 0.02 }, 1.75, "#C9AE82");
    }
  }

  private tag(text: string, cls: string, p: V2, y: number) {
    const el = document.createElement("div");
    el.className = `ct-label ${cls}`;
    el.textContent = text;
    el.setAttribute("aria-hidden", "true"); // 같은 내용을 아래 안내 글로 읽어 줘요
    const o = new CSS2DObject(el);
    o.position.set(p.x, y, p.z);
    this.scene.add(o);
    this.tags.push(o);
    return o;
  }

  private buildLabels() {
    for (const r of this.plan.rooms) {
      if (this.plan.spots.some((s) => s.kind === "lift" && inArea(r.area, s.at))) continue; // 엘리베이터 이름표가 대신해요
      this.tag(r.name, r.goTo ? "ct-label--room" : "ct-label--room ct-label--closed", this.at(r.labelAt), 1.3);
    }
    for (const s of this.plan.spots) {
      const p = this.at(s.at);
      if (s.kind === "lift") p.z += (s.facing ?? 1) * 1.45; // 문 앞 바닥
      if (s.kind !== "gate") {
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.75, 28), new THREE.MeshStandardMaterial({ color: SPOT_COLOR[s.kind], roughness: 0.9 }));
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(p.x, 0.03, p.z);
        this.scene.add(pad);
      }
      const o = this.tag(s.name, "ct-label--spot", p, 0.6);
      o.element.style.background = SPOT_COLOR[s.kind];
      this.spotLabels.push(o);
    }
    const [x1, , x2, y2] = this.plan.exit;
    this.tag(this.plan.exitName, "ct-label--spot ct-label--door", this.at([(x1 + x2) / 2, y2]), 0.4);
  }

  // ---------- 걷기 ----------
  private blocked(x: number, z: number) {
    const [w, h] = this.plan.size;
    if (x < 0 || z < 0 || x > w * this.plan.scale || z > h * this.plan.scale) return true;
    return this.solids.some((b) => Math.hypot(Math.max(b.x1 - x, 0, x - b.x2), Math.max(b.z1 - z, 0, z - b.z2)) < BODY);
  }

  private cell(i: number): V2 {
    return { x: ((i % this.cols) + 0.5) * CELL, z: (Math.floor(i / this.cols) + 0.5) * CELL };
  }

  // 가장 가까운 빈 칸
  private nearest(p: V2) {
    let best = -1;
    let far = Infinity;
    for (let i = 0; i < this.grid.length; i++) {
      if (this.grid[i]) continue;
      const c = this.cell(i);
      const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
      if (d < far) [far, best] = [d, i];
    }
    return best;
  }

  private clear(a: V2, b: V2) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let i = 1; i <= n; i++) if (this.blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }

  // ---------- 눕기 ----------
  private toBed(i: number) {
    this.getUp();
    this.walkTo(this.beds[i].stand);
    this.bedGoal = i;
  }

  // 침대 가까이 가면 저절로 누워요. 눌러서 고른 침대는 그 앞에 닿으면 누워요
  private tryLie() {
    if (this.lying) return;
    const p = this.avatar.position;
    const gap = (b: Box) => Math.hypot(Math.max(b.x1 - p.x, 0, p.x - b.x2), Math.max(b.z1 - p.z, 0, p.z - b.z2));
    if (this.bedGoal >= 0) {
      if (!this.path.length) this.lieOn(this.bedGoal);
      return;
    }
    if (this.leftBed >= 0) {
      if (gap(this.beds[this.leftBed].box) < 0.85) return;
      this.leftBed = -1;
    }
    if (this.path.length) return;
    // 벽 너머 옆방 침대가 먼저 잡히지 않게 가장 가까운 침대를 골라요
    const near = this.beds.reduce((best, b, i) => (gap(b.box) < gap(this.beds[best].box) ? i : best), 0);
    if (this.beds.length && gap(this.beds[near].box) < 0.6) this.lieOn(near);
  }

  private lieOn(i: number) {
    if (!this.rigReady) return;
    const b = this.beds[i];
    this.bedGoal = -1;
    this.leftBed = i;
    this.path = [];
    const rig = this.rig.rest?.() ?? buildCharacter(this.opts.character, this.opts.outfit, true);
    rig.pose?.("lie");
    this.lying = { rig, ready: false };
    // 휠체어는 침대 옆에 세워 두고, 걷는 캐릭터는 가방을 벗은 몸으로 바꿔요
    if (this.wheels) {
      this.rig.person.visible = false;
      this.rig.group.position.set(b.stand.x, 0, b.stand.z);
      this.rig.group.rotation.y = (b.head * Math.PI) / 2; // 통로 쪽을 봐요
      this.scene.add(this.rig.group);
    } else this.rig.group.visible = false;
    this.avatar.position.set(b.x - b.head * 0.83, 0, b.z);
    this.avatar.rotation.y = (-b.head * Math.PI) / 2;
    rig.group.scale.setScalar(PERSON);
    rig.group.position.y = BED.h + (rig.pose ? -0.06 : 0.15); // GLB는 등이 얇고 가방을 메고 있어서, 가방이 침대에 묻히게 낮춰요
    rig.group.rotation.x = -(Math.PI / 2 - (rig.pose ? 0.25 : 0.2)); // 머리가 베개에 얹히게 살짝 들려요
    this.avatar.add(rig.group);
    this.shade.visible = false;
    this.opts.onRest(true);
  }

  private getUp() {
    if (!this.lying) return;
    this.avatar.remove(this.lying.rig.group);
    disposeRig(this.lying.rig);
    this.lying = null;
    this.avatar.add(this.rig.group);
    this.rig.group.position.set(0, 0, 0);
    this.rig.group.rotation.y = 0;
    this.rig.group.visible = this.rigReady;
    this.rig.person.visible = this.shade.visible = true;
    const { head, stand } = this.beds[this.leftBed];
    this.avatar.position.set(stand.x, 0, stand.z);
    this.avatar.rotation.y = (head * Math.PI) / 2; // 통로 쪽을 봐요
    this.opts.onRest(false);
  }

  private walkTo(to: V2) {
    this.getUp();
    this.bedGoal = -1;
    const from = { x: this.avatar.position.x, z: this.avatar.position.z };
    const s = this.nearest(from);
    const g = this.nearest(to);
    const prev = new Int32Array(this.grid.length).fill(-1);
    prev[s] = s;
    const queue = [s];
    for (let q = 0; q < queue.length && prev[g] < 0; q++) {
      const i = queue[q];
      const c = i % this.cols;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = i + dc + dr * this.cols;
        if (c + dc < 0 || c + dc >= this.cols || n < 0 || n >= this.grid.length || this.grid[n] || prev[n] >= 0) continue;
        prev[n] = i;
        queue.push(n);
      }
    }
    if (prev[g] < 0) return; // 들어갈 수 없는 방
    const cells: V2[] = [];
    for (let i = g; i !== s; i = prev[i]) cells.unshift(this.cell(i));
    // 곧장 갈 수 있는 곳까지 이어 붙여 길을 펴요
    this.path = [];
    let here = from;
    for (let i = 0; i < cells.length; ) {
      let j = i;
      for (let k = cells.length - 1; k > i; k--) {
        if (this.clear(here, cells[k])) {
          j = k;
          break;
        }
      }
      this.path.push((here = cells[j]));
      i = j + 1;
    }
    this.marker.visible = this.path.length > 0;
    if (this.path.length) this.marker.position.set(here.x, 0.05, here.z);
  }

  private onDown = (e: PointerEvent) => {
    this.down = this.down ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; // 두 손가락이면 걷지 않아요
  };

  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const hit = ray.intersectObjects([this.floor, ...this.bedMeshes])[0];
    if (!hit) return;
    const i = this.bedMeshes.indexOf(hit.object as THREE.Mesh);
    if (i < 0) this.walkTo(hit.point);
    else this.toBed(Math.floor(i / 2)); // 침대마다 매트와 베개 둘
  };

  // 휴대폰 이동 막대: x 오른쪽 +, y 앞 + (-1~1)
  setStick(x: number, y: number) {
    this.stick = { x, y };
    if (!this.pushing) return;
    this.path = [];
    this.bedGoal = -1;
  }
  private get pushing() {
    return this.keys.size > 0 || this.stick.x !== 0 || this.stick.y !== 0;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) return;
    e.preventDefault();
    this.keys.add(k);
    this.path = [];
    this.bedGoal = -1;
  };
  private onKeyUp = (e: KeyboardEvent) => void this.keys.delete(e.key.toLowerCase());
  private onBlur = () => this.keys.clear();

  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    // 휴대폰에서는 아래 안내 창에 캐릭터가 가리지 않게 화면을 위로 올려요
    const info = w < h ? (this.container.parentElement?.querySelector<HTMLElement>(".ct-indoor-info")?.offsetHeight ?? 0) : 0;
    this.camera.setViewOffset(w, h, 0, Math.round(info * 0.45), w, h);
    this.camera.updateProjectionMatrix();
  }

  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const p = this.avatar.position;
    const step = SPEED * dt;
    let mx = 0;
    let mz = 0;
    if (this.lying) {
      if (!this.pushing) this.lying.ready = true;
      else if (this.lying.ready) this.getUp();
    }
    if (this.lying) {
      // 누워 있는 동안에는 움직이지 않아요
    } else if (this.pushing) {
      const has = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
      const f = has("w", "arrowup") - has("s", "arrowdown") + this.stick.y;
      const s = has("d", "arrowright") - has("a", "arrowleft") + this.stick.x;
      const yaw = this.controls.yaw;
      mx = s * Math.cos(yaw) - f * Math.sin(yaw);
      mz = -s * Math.sin(yaw) - f * Math.cos(yaw);
    } else if (this.path.length) {
      mx = this.path[0].x - p.x;
      mz = this.path[0].z - p.z;
      if (Math.hypot(mx, mz) <= step) this.path.shift();
    }
    const len = Math.hypot(mx, mz);
    let walking = false;
    const pace = this.pushing && !this.keys.size ? Math.max(0.35, Math.min(1, len)) : 1; // 막대를 살짝 밀면 천천히 걸어요
    if (len > 0.001) {
      const go = this.pushing ? step * pace : Math.min(step, len);
      mx *= go / len;
      mz *= go / len;
      const free = !this.blocked(p.x, p.z);
      for (const [x, z] of [[mx, mz], [mx, 0], [0, mz]]) {
        if ((!x && !z) || (free && this.blocked(p.x + x, p.z + z))) continue;
        p.x += x;
        p.z += z;
        walking = true;
        break;
      }
      if (!walking) this.path = [];
      const turn = Math.atan2(mx, mz) - this.avatar.rotation.y;
      this.avatar.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    }
    if (walking || this.bedGoal >= 0) this.tryLie();
    if (!this.path.length) this.marker.visible = false;
    this.animate(dt, walking, pace);

    const want = new THREE.Vector3(p.x, 1, p.z).sub(this.controls.target).multiplyScalar(this.opts.reducedMotion ? 1 : 1 - Math.pow(0.002, dt));
    this.controls.target.add(want);
    this.controls.update(dt);
    const turning = this.controls.moving; // 시점을 돌리는 동안에는 이름표를 새로 켜거나 끄지 않아요
    if (!turning) for (const o of this.spotLabels) o.visible = Math.hypot(o.position.x - p.x, o.position.z - p.z) < 11;

    const at: Px = [p.x / this.plan.scale, p.z / this.plan.scale];
    const room = this.plan.rooms.find((r) => inArea(r.area, at))?.id;
    if (room && room !== this.room) this.opts.onRoom((this.room = room));
    this.renderer.render(this.scene, this.camera);
    const { clientWidth: w, clientHeight: h } = this.container;
    for (const o of this.tags) {
      const size = this.fit.size(o.element);
      if (!size) continue;
      const v = o.position.clone().project(this.camera);
      const x = ((v.x + 1) / 2) * w;
      const dx = this.fit.shift(x, size[0]);
      if (turning) this.fit.slide(o.element, dx);
      else this.fit.place(o.element, x, ((1 - v.y) / 2) * h, size, dx);
    }
    this.labels.render(this.scene, this.camera);
    if (!this.leaving && inArea(this.plan.exit, at)) {
      this.leaving = true;
      this.opts.onExit();
    }
  };

  private animate(dt: number, walking: boolean, pace: number) {
    if (this.rig.update) {
      this.rig.update(dt, walking, this.opts.reducedMotion, (SPEED * pace) / (CHAR_HEIGHT * PERSON));
      return;
    }
    const { legs, shins, arms, wheels, body } = this.rig;
    if (walking) this.stride += dt;
    const move = walking && !this.opts.reducedMotion;
    if (this.wheels) {
      if (walking) this.rolled += (SPEED * dt) / PERSON;
      const push = move ? (Math.sin(this.stride * 6) - 1) * 0.1 : 0;
      for (const a of arms) a.rotation.x += (push - a.rotation.x) * Math.min(1, dt * 12);
      wheels.forEach((w, i) => (w.rotation.x = this.rolled / (i % 2 === 0 ? 0.53 : 0.155)));
      return;
    }
    const swing = move ? Math.sin(this.stride * 10) * 0.55 : 0;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    shins[0].rotation.x = Math.max(0, -swing) * 0.9;
    shins[1].rotation.x = Math.max(0, swing) * 0.9;
    arms[0].rotation.x = swing * 0.8;
    arms[1].rotation.x = -swing * 0.8;
    body.position.y = Math.abs(swing) * 0.12;
  }
}

function inArea([x1, y1, x2, y2]: [number, number, number, number], [x, y]: Px) {
  return x >= x1 && x <= x2 && y >= y1 && y <= y2;
}
