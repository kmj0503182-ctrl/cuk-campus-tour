// 도서관 실내 가구: 책상 종류별 모양과 의자, 조명, 모니터. 같은 모양은 한 번에 그려 가볍게 해요.
// 중앙도서관 누리집의 공간 사진을 보고 어림한 치수예요(사진은 싣지 않아요).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { IndoorDesk } from "../../lib/indoor-plan";

type Box = { x1: number; z1: number; x2: number; z2: number };

const LOOKS = {
  study: { top: "#E2C89E", leg: "#858B91", seat: "#34363A", frame: "#F2F2F0" }, // 제1자유열람실
  square: { top: "#C78F57", leg: "#2B2B2D", seat: "#A3A5A8", frame: "#EFEFEC" }, // 메인스퀘어
  hall: { top: "#CFA36C", leg: "#CFA36C", seat: "#3E4A66", frame: "#F2F2F0" }, // 루멘홀
  pc: { top: "#9A6B46", leg: "#84593A", seat: "#A9ABB0", frame: "#F2F2F0" }, // 미디어실
} as const;
const SIDES = { w: [-1, 0, Math.PI / 2], e: [1, 0, -Math.PI / 2], n: [0, -1, 0], s: [0, 1, Math.PI] } as const;

const part = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const join = (list: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(list.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  list.forEach((p) => p.dispose());
  return g;
};

// 앉으면 +z를 보는 의자. 앞이 책상 쪽이에요
const cushion = () => join([part(0.44, 0.06, 0.42, 0, 0.45, 0), part(0.42, 0.42, 0.04, 0, 0.75, -0.2)]);
const frame = () =>
  join([
    part(0.46, 0.04, 0.05, 0, 0.98, -0.21),
    part(0.03, 0.44, 0.05, -0.225, 0.76, -0.21),
    part(0.03, 0.44, 0.05, 0.225, 0.76, -0.21),
    part(0.05, 0.36, 0.05, 0, 0.24, 0),
    part(0.46, 0.04, 0.06, 0, 0.05, 0),
    part(0.06, 0.04, 0.46, 0, 0.05, 0),
  ]);
const shade = () => join([new THREE.CylinderGeometry(0.05, 0.11, 0.14, 10).translate(0, 1.06, 0), part(0.02, 0.24, 0.02, 0, 0.87, 0)]);
const ring = () => join([new THREE.TorusGeometry(0.09, 0.018, 6, 16).rotateX(Math.PI / 2).translate(0, 1.06, 0.12), part(0.02, 0.32, 0.02, 0, 0.91, 0), part(0.02, 0.02, 0.05, 0, 1.06, 0.02), part(0.1, 0.02, 0.1, 0, 0.76, 0)]);
const monitor = () => join([part(0.5, 0.3, 0.03, 0, 1.0, 0), part(0.05, 0.16, 0.04, 0, 0.82, 0.02), part(0.2, 0.02, 0.14, 0, 0.75, 0)]);

// 책상과 의자를 놓고, 부딪히는 자리를 돌려줘요
export function buildDesks(scene: THREE.Scene, desks: IndoorDesk[], box: (area: IndoorDesk["area"]) => Box): Box[] {
  const solids: Box[] = [];
  const spots = { cushion: [] as [THREE.Matrix4, string][], frame: [] as [THREE.Matrix4, string][], shade: [] as [THREE.Matrix4, string][], ring: [] as [THREE.Matrix4, string][], monitor: [] as [THREE.Matrix4, string][] };
  const solid = new Map<string, THREE.BufferGeometry[]>();
  const add = (hex: string, g: THREE.BufferGeometry) => solid.set(hex, [...(solid.get(hex) ?? []), g]);
  const stand = (kind: keyof typeof spots, x: number, z: number, yaw: number, hex: string) => spots[kind].push([new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z), hex]);

  for (const d of desks) {
    const b = box(d.area);
    const look = LOOKS[d.look];
    const [w, l] = [b.x2 - b.x1, b.z2 - b.z1];
    const [cx, cz] = [(b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2];
    solids.push(b);
    add(look.top, part(w, 0.05, l, cx, 0.72, cz));
    const along = l > w; // 긴 쪽이 세로인지
    const long = along ? l : w;
    const wide = along ? w : l;
    const leg = (t: number, o: number, tw: number, ow: number, y0: number, y1: number) =>
      add(look.leg, along ? part(ow, y1 - y0, tw, cx + o, (y0 + y1) / 2, cz + t) : part(tw, y1 - y0, ow, cx + t, (y0 + y1) / 2, cz + o));
    if (d.look === "hall" || d.look === "pc") {
      // 앞을 막은 책상: 의자 반대쪽에 판이 있어요
      const [sx, sz] = SIDES[d.seats[0][0]];
      const back = along ? -sx : -sz;
      leg(0, back * (wide / 2 - 0.02), long, 0.04, 0, d.look === "hall" ? 0.86 : 0.7);
      for (const t of [-1, 1]) leg(t * (long / 2 - 0.02), 0, 0.04, wide, 0, 0.7);
    } else {
      const n = Math.max(1, Math.round(long / 3)); // 다리 한 쌍 사이가 3m쯤
      for (let i = 0; i <= n; i++) {
        const t = -long / 2 + 0.1 + ((long - 0.2) * i) / n;
        for (const s of [-1, 1]) leg(t, s * (wide / 2 - 0.08), 0.07, 0.07, 0, 0.7);
        if (d.look === "square") leg(t, 0, 0.05, wide - 0.1, 0.04, 0.1);
      }
    }
    for (const [side, count] of d.seats) {
      const [sx, sz, yaw] = SIDES[side];
      const pitch = long / count;
      const out = wide / 2 + 0.2;
      for (let i = 0; i < count; i++) {
        const t = -long / 2 + pitch * (i + 0.5);
        const [x, z] = along ? [cx + sx * out, cz + t] : [cx + t, cz + sz * out];
        stand("cushion", x, z, yaw, look.seat);
        stand("frame", x, z, yaw, look.frame);
        if (d.look === "pc") stand("monitor", x - sx * 0.55, z - sz * 0.55, yaw + Math.PI, "#1E2024");
        if (d.look === "square" && i % 2 === 0) stand("ring", x - sx * 0.62, z - sz * 0.62, yaw + Math.PI, "#FBFBF8");
      }
      const reach = 0.42;
      solids.push({ x1: sx < 0 ? b.x1 - reach : sx > 0 ? b.x2 : b.x1, x2: sx < 0 ? b.x1 : sx > 0 ? b.x2 + reach : b.x2, z1: sz < 0 ? b.z1 - reach : sz > 0 ? b.z2 : b.z1, z2: sz < 0 ? b.z1 : sz > 0 ? b.z2 + reach : b.z2 });
    }
    if (d.look === "study") for (const k of [-0.3, 0.15]) stand("shade", along ? cx : cx + k * long, along ? cz + k * long : cz, 0, "#FAF7EF");
  }

  const mat = () => new THREE.MeshStandardMaterial({ roughness: 0.85 });
  for (const [hex, list] of solid) {
    const m = mat();
    m.color.set(hex);
    scene.add(new THREE.Mesh(join(list), m));
  }
  const shapes = { cushion, frame, shade, ring, monitor };
  const c = new THREE.Color();
  for (const kind of Object.keys(shapes) as (keyof typeof shapes)[]) {
    const list = spots[kind];
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(shapes[kind](), mat(), list.length);
    list.forEach(([m, hex], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(hex));
    });
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  return solids;
}

// 벽 위 글자판: 갈색 책장 띠에 크림색 글자
export function buildSign(scene: THREE.Scene, text: string, x: number, y: number, z: number, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const g = c.getContext("2d")!;
  g.fillStyle = "#7B4A2D";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#F6E9CF";
  g.font = `700 ${Math.round(c.height * 0.62)}px sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.95);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }));
  m.position.set(x, y + h / 2, z);
  scene.add(m);
}
