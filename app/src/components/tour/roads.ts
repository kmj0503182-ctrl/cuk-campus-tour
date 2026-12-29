// 정문에서 대운동장·콘서트홀로 이어지는 진리의길과 그 둘레 시설.
// 길 중심선은 네이버 위성지도·거리뷰(2025-11, 2026-05)를 투어 좌표에 겹쳐 읽은 값이에요 (2026-12-24).
import * as THREE from "three";
import { markEvergreen, markLeaves, markSnow } from "./seasons";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HILL_GATE } from "./maria-hill";

type Pt = [number, number];

export const MAIN_ROAD: Pt[] = [
  [-41, 65], [-33.2, 60], [-20, 53.2], [-4.3, 45.4], [-0.7, 41.4], [2.5, 31.4], [5, 24.9], [11.4, 24.1], [22.9, 24.1],
  [26.8, 22.9], [30.6, 19], [31.8, 14.8], [30.4, 10.6], [22.9, -1.4], [22.3, -5], [23.6, -8.4], [26.4, -10.8], [35.7, -18.2], [45, -25.7], [55, -32.3],
];
const STEEP_END: Pt = [43.5, -24.5]; // 급경사로 표시가 끝나는 곳(캠퍼스맵 기준)

// 진리의길 급경사 구간 위인지
export function onSteepRoad(x: number, z: number) {
  for (let i = 0; i + 2 < MAIN_ROAD.length; i++) {
    const [ax, az] = MAIN_ROAD[i];
    const [bx, bz] = MAIN_ROAD[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < 1.95) return true;
  }
  return false;
}
// 성심관 앞 주차장(약학관 앞 벽돌 계단 위)
export const UPPER_LOT = { x: [56.3, 61.7] as Pt, z: [-72, -57.8] as Pt };

export type RoadContext = {
  scene: THREE.Scene;
  props: Pt[][];
  post: (x: number, z: number, r: number) => void; // 둥근 시설물: 캐릭터 가운데가 r 안으로 못 들어와요
  tree: (trunk: number, crownY: number, rx: number, ry: number) => number; // 나무에 다가갈 수 있는 거리
  ground: (x: number, z: number) => number;
  free: (x: number, z: number, gap: number) => boolean; // 건물·시설에서 gap만큼 떨어졌는지
  light: boolean; // 성능이 낮은 기기에서는 나무를 줄여요
  yellow: Pt[]; // 나무를 심지 않을 길 중심선(추가)
};

export function buildRoads(ctx: RoadContext) {
  const { ground } = ctx;
  const parts: THREE.BufferGeometry[] = [];
  const put = (hex: string, g: THREE.BufferGeometry) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute("uv");
    flat.computeVertexNormals();
    const col = new THREE.Color(hex);
    const n = flat.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    flat.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    parts.push(flat);
  };
  // 중심선을 0.6칸마다 끊은 점과 진행 방향의 오른쪽
  const curve = new THREE.CatmullRomCurve3(MAIN_ROAD.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  const total = curve.getLength();
  const N = Math.round(total / 0.6);
  const line = Array.from({ length: N + 1 }, (_, i) => {
    const p = curve.getPointAt(i / N);
    const t = curve.getTangentAt(i / N);
    return { x: p.x, z: p.z, tx: t.x, tz: t.z, rx: -t.z, rz: t.x };
  });
  const near = (x: number, z: number) => {
    let best = 0;
    let d = Infinity;
    line.forEach((p, i) => {
      const q = Math.hypot(p.x - x, p.z - z);
      if (q < d) [d, best] = [q, i];
    });
    return best;
  };
  const at = (i: number, off: number): Pt => [line[i].x + line[i].rx * off, line[i].z + line[i].rz * off];
  // 길을 따라가는 띠. lift = 땅에서 띄우는 높이
  const ribbon = (hex: string, i0: number, i1: number, a: number, b: number, lift: number, dash = 0) => {
    const v: number[] = [];
    for (let i = i0; i < i1; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      const q = [at(i, a), at(i, b), at(i + 1, b), at(i + 1, a)].map(([x, z]) => [x, ground(x, z) + lift, z]);
      for (const k of [0, 2, 1, 0, 3, 2]) v.push(...q[k]);
    }
    if (!v.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    put(hex, g);
  };
  // 길 위 i 자리에 놓는 상자(u = 진행 방향, off = 오른쪽)
  const box = (hex: string, i: number, off: number, y: number, along: number, h: number, across: number, shift = 0, tilt = 0) => {
    const p = line[i];
    const g = new THREE.BoxGeometry(across, h, along);
    if (tilt) g.rotateZ(tilt);
    g.rotateY(Math.atan2(p.tx, p.tz));
    const x = p.x + p.rx * off + p.tx * shift;
    const z = p.z + p.rz * off + p.tz * shift;
    g.translate(x, y + h / 2, z);
    put(hex, g);
  };
  const yAt = (i: number, off: number) => ground(...at(i, off));

  // ---------- 인도, 연석, 차선 ----------
  const iField = near(31.6, 15.5); // 대운동장 들어가는 갈림길
  const iFork = near(5, 24.9); // 마리아관 쪽 갈림길
  const i0 = near(-37, 62.4);
  // 노란 급경사로 띠를 실제 차도 너비로 고르게 이어요(바닥 그림의 노란색과 같은 색)
  ribbon("#F8CF34", i0, near(...STEEP_END), -1.96, 2.05, 0.035);
  ribbon("#A98C82", i0, iField, 2.15, 3.15, 0.07);
  ribbon("#D3CFC6", i0, iField, 2.02, 2.17, 0.12);
  ribbon("#D3CFC6", near(-14, 50.2), iFork - 5, -2.1, -1.95, 0.12);
  ribbon("#D3CFC6", iFork + 6, iField, -2.1, -1.95, 0.12);
  ribbon("#FFF6D8", near(-24, 55.3), iFork - 8, -0.06, 0.06, 0.06);
  ribbon("#FFF6D8", iFork + 8, line.length - 1, -0.06, 0.06, 0.06, 3);
  // 횡단보도
  const crossing = (i: number) => {
    for (let k = -4; k <= 4; k++) {
      const [x, z] = at(i, k * 0.46);
      const g = new THREE.PlaneGeometry(0.26, 1.5, 1, 4);
      g.rotateX(-Math.PI / 2);
      g.rotateY(Math.atan2(line[i].tx, line[i].tz));
      g.translate(x, 0, z);
      const pos = g.attributes.position;
      for (let j = 0; j < pos.count; j++) pos.setY(j, ground(pos.getX(j), pos.getZ(j)) + 0.07);
      put("#FFFFFF", g);
    }
  };
  for (const [x, z] of [[-37.6, 62.8], [3.6, 28.6], [9.2, 24.2], [50, -29.2]] as Pt[]) crossing(near(x, z));
  // 도서관 올라가는 길: 왼쪽에만 높은 턱의 인도 (2024-05 사진)
  const iUp = near(26.4, -10.8);
  const iTop = near(42.6, -23.9);
  ribbon("#A98C82", iUp, iTop, -3.1, -2.12, 0.08);
  ribbon("#D3CFC6", iUp, iTop, -2.14, -1.96, 0.13);
  ribbon("#D3CFC6", iUp, near(44, -25), 1.98, 2.14, 0.12);
  // 과속방지턱
  for (const [x, z] of [[-2.2, 43.6], [15.5, 24.1], [23.2, -7], [28.4, -12.4], [53.3, -31]] as Pt[]) {
    const i = near(x, z);
    for (let k = -4; k <= 4; k++) box(k % 2 ? "#FFFFFF" : "#E8B93A", i, k * 0.44, yAt(i, k * 0.44) - 0.03, 0.55, 0.1, 0.44);
  }

  // ---------- 왼쪽 돌 축대와 오른쪽 가드레일 ----------
  const chain = (pts: Pt[]) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [(-(b[1] - a[1]) / l) * 0.12, ((b[0] - a[0]) / l) * 0.12];
      ctx.props.push([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]]);
    }
  };
  const w0 = near(-13, 49.7);
  const w1 = near(-0.4, 40.6);
  for (let i = w0; i < w1; i++) {
    const y = yAt(i, -2.45);
    const h = 1.05 * Math.min(1, (i - w0 + 1) / 5, (w1 - i) / 5);
    box(i % 2 ? "#8A8C80" : "#7D8174", i, -2.6, y - 0.2, 0.66, h + 0.2, 0.5);
    box("#6E7A5C", i, -2.6, y + h - 0.02, 0.66, 0.07, 0.56);
    if (h > 0.5) for (const k of [0.2, 0.55]) box("#A3A498", i, -2.34, y + k, 0.24, 0.2, 0.05, ((i * 7) % 5) * 0.06 - 0.12);
  }
  chain(Array.from({ length: Math.ceil((w1 - w0) / 4) + 1 }, (_, k) => at(Math.min(w1, w0 + k * 4), -2.6)));
  const rail = (a: number, b: number, off: number, kind: "guard" | "fence") => {
    for (let i = a; i < b; i++) {
      const y = yAt(i, off);
      if (kind === "guard") {
        for (const h of [0.28, 0.52]) box("#AEB4B8", i, off, y + h, 0.64, 0.13, 0.07);
        if ((i - a) % 4 === 0) box("#8F969A", i, off + 0.07, y - 0.1, 0.1, 0.75, 0.1);
      } else {
        for (const h of [0.12, 0.5]) box("#26292C", i, off, y + h, 0.64, 0.04, 0.04);
        for (const s of [-0.2, 0, 0.2]) box("#26292C", i, off, y, 0.03, 0.56, 0.03, s);
      }
    }
    chain(Array.from({ length: Math.ceil((b - a) / 4) + 1 }, (_, k) => at(Math.min(b, a + k * 4), off)));
  };
  rail(near(-11, 48.8), near(3.2, 30), 3.35, "guard");
  rail(iFork + 8, near(27.5, 22.4), 3.35, "fence");

  // ---------- 주차 차단기와 파란 지붕 (거리뷰 2025-11) ----------
  {
    const i = near(-32.4, 59.5);
    const off = -2.3; // 들어오는 차로와 나가는 차로 사이 안전지대
    const y = yAt(i, off);
    box("#3F8F63", i, off, y - 0.1, 5.2, 0.2, 0.8);
    box("#E0B22E", i, off - 0.42, y - 0.08, 5.2, 0.2, 0.05);
    box("#E0B22E", i, off + 0.42, y - 0.08, 5.2, 0.2, 0.05);
    // 정산소
    box("#C9CCCB", i, off, y + 0.1, 1.5, 1.75, 0.72, 0.6);
    box("#2F4F9E", i, off, y + 1.05, 1.53, 0.5, 0.75, 0.6);
    box("#E5683A", i, off, y + 0.3, 0.05, 0.5, 0.66, -0.18);
    box("#F2F3F1", i, off, y + 1.82, 1.8, 0.26, 0.95, 0.6);
    // 차단기 두 개
    for (const [s, dir] of [[-1.4, -1], [1.9, 1]] as Pt[]) {
      box("#E9EAE8", i, off, y + 0.1, 0.24, 0.85, 0.24, s);
      box("#F5F5F3", i, off + dir * 1.05, y + 0.85, 0.06, 0.07, 1.8, s);
      for (const k of [0.4, 0.9, 1.4]) box("#D9482F", i, off + dir * k, y + 0.845, 0.065, 0.08, 0.2, s);
    }
    // 서행 표지
    box("#F4F4F2", i, off, y + 0.1, 0.1, 1.1, 0.42, -2.25);
    box("#E5683A", i, off, y + 0.78, 0.12, 0.26, 0.26, -2.25);
    // 둥근 파란 지붕과 기둥
    for (const s of [-1.9, 1.9]) for (const o of [-0.32, 0.32]) box("#B9BFC4", i, off + o, y, 0.12, 2.9, 0.12, s);
    for (let k = -4; k <= 4; k++) {
      const a = (k / 4) * 0.62;
      box(k % 2 ? "#3F86C9" : "#4C95D6", i, off + Math.sin(a) * 4.2, y + 2.9 + (Math.cos(a) - Math.cos(0.62)) * 4.2, 4.6, 0.07, 0.68, 0, a);
    }
    const rect = (u0: number, u1: number, a: number, b: number): Pt[] =>
      ([[u0, a], [u1, a], [u1, b], [u0, b]] as Pt[]).map(([u, o]) => [line[i].x + line[i].tx * u + line[i].rx * o, line[i].z + line[i].tz * u + line[i].rz * o]);
    ctx.props.push(rect(-2.4, 2.4, off - 0.42, off + 0.42));
    // 내려온 차단봉
    ctx.props.push(rect(-1.44, -1.36, off - 1.95, off), rect(1.86, 1.94, off, off + 1.95));
  }

  // ---------- 지하주차장 입구 (거리뷰, 정문 광장 오른쪽 안) ----------
  {
    const [cx, cz] = [-22.9, 46.2];
    const y = ground(cx, 48.6);
    const slab = (hex: string, x: number, y0: number, z: number, w: number, h: number, d: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y0 + h / 2, z);
      put(hex, g);
    };
    slab("#CFCCC3", cx, y + 1.9, cz, 4.6, 0.55, 2.6);
    for (const s of [-1, 1]) slab("#C4C1B8", cx + s * 2.15, y - 0.4, cz, 0.3, 2.4, 2.6);
    slab("#1E2124", cx, y - 0.3, cz + 0.3, 4, 2.25, 0.1);
    slab("#33383C", cx, y + 1.62, cz + 0.9, 4, 0.28, 0.08);
    slab("#E7B83A", cx, y + 1.7, cz + 0.96, 1.4, 0.1, 0.04);
    for (let k = 0; k < 6; k++) slab("#DAD7CE", cx + 2.6 + k * 0.42, y - 0.4, cz + 1.05, 0.44, 2.7 - k * 0.38, 0.3);
    slab("#7E9A5E", cx, y + 2.45, cz - 0.1, 4.3, 0.25, 2.2);
    ctx.props.push([[cx - 2.35, cz - 1.3], [cx + 2.35, cz - 1.3], [cx + 2.35, cz + 1.2], [cx - 2.35, cz + 1.2]]);
    ctx.props.push([[cx + 2.35, cz + 0.9], [cx + 4.9, cz + 0.9], [cx + 4.9, cz + 1.2], [cx + 2.35, cz + 1.2]]);
  }

  // ---------- 갈림길의 흰 성상과 성모동산 들머리 ----------
  const lathe = (hex: string, prof: Pt[], x: number, y: number, z: number) => {
    const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 10);
    g.translate(x, y, z);
    put(hex, g);
  };
  const cube = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(yaw);
    g.translate(x, y + h / 2, z);
    put(hex, g);
  };
  {
    const [x, z] = [4.9, 21.1];
    const y = ground(x, z);
    cube("#C9C6BD", x, y - 0.1, z, 0.66, 0.62, 0.66);
    cube("#DAD7CF", x, y + 0.52, z, 0.76, 0.08, 0.76);
    lathe("#F4F2EC", [[0.001, 0], [0.28, 0], [0.25, 0.4], [0.2, 0.8], [0.24, 1.02], [0.13, 1.16], [0.001, 1.18]], x, y + 0.6, z);
    const head = new THREE.IcosahedronGeometry(0.14, 1);
    head.translate(x, y + 1.86, z);
    put("#F4F2EC", head);
    lathe("#ECE9E1", [[0.17, 0], [0.19, 0.16], [0.13, 0.32], [0.001, 0.36]], x, y + 1.72, z - 0.03);
    for (const s of [-1, 1]) cube("#EFECE4", x + s * 0.12, y + 1.36, z + 0.17, 0.1, 0.3, 0.16);
    ctx.props.push([[x - 0.36, z - 0.36], [x + 0.36, z - 0.36], [x + 0.36, z + 0.36], [x - 0.36, z + 0.36]]);
    // 나무 지붕을 얹은 벽돌 기둥 문. 판석길이 가운데로 지나가요 (2026-12-29 사용자 확인: 길과 이어짐)
    const { x: gx, z: gz, yaw: gyaw } = HILL_GATE;
    const gy = ground(gx, gz);
    const [gc, gs] = [Math.cos(gyaw), Math.sin(gyaw)];
    const gAt = (u: number, v: number): Pt => [gx + u * gc + v * gs, gz - u * gs + v * gc];
    const beam = (hex: string, u: number, v: number, by: number, w: number, h: number, d: number) => {
      const [px, pz] = gAt(u, v);
      cube(hex, px, by, pz, w, h, d, gyaw);
    };
    for (const u of [-0.95, 0.95])
      for (const v of [-0.6, 0.6]) {
        beam("#8E4A3A", u, v, gy - 0.2, 0.34, 2.1, 0.34);
        ctx.props.push([gAt(u - 0.17, v - 0.17), gAt(u + 0.17, v - 0.17), gAt(u + 0.17, v + 0.17), gAt(u - 0.17, v + 0.17)]);
      }
    for (let k = -3; k <= 3; k++) beam("#6B4A34", k * 0.4, 0, gy + 2.02, 0.12, 0.12, 2);
    for (const v of [-0.6, 0.6]) beam("#5C3F2C", 0, v, gy + 1.9, 2.6, 0.14, 0.14);
    // 초록 안내판과 방향 표지
    const [bx, bz] = [12.6, 21.2];
    const by = ground(bx, bz);
    cube("#2F6A55", bx, by, bz, 0.95, 1.5, 0.12);
    cube("#3C6FC0", bx, by + 1.5, bz, 1, 0.2, 0.14);
    for (let k = 0; k < 6; k++) cube("#DDE7E0", bx, by + 0.3 + k * 0.18, bz + 0.07, 0.75, 0.07, 0.02);
    cube("#9AA1A6", bx + 0.85, by, bz, 0.07, 2.1, 0.07);
    cube("#2648A8", bx + 0.6, by + 1.85, bz, 0.6, 0.15, 0.05);
    cube("#2648A8", bx + 1.15, by + 1.65, bz, 0.6, 0.15, 0.05);
    ctx.props.push([[bx - 0.48, bz - 0.1], [bx + 0.9, bz - 0.1], [bx + 0.9, bz + 0.1], [bx - 0.48, bz + 0.1]]);
  }
  // 갈림길 앞 파란 캠퍼스맵 안내판
  const totem = (x: number, z: number, yaw: number) => {
    const y = ground(x, z);
    cube("#2648A8", x, y, z, 0.72, 2.1, 0.14, yaw);
    const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
    cube("#B9BCBC", x + nx * 0.09, y, z + nz * 0.09, 0.62, 1.9, 0.06, yaw);
    cube("#F4F5F3", x + nx * 0.13, y + 1.35, z + nz * 0.13, 0.55, 0.46, 0.02, yaw);
    for (let k = 0; k < 8; k++) cube("#2648A8", x + nx * 0.13, y + 0.35 + k * 0.115, z + nz * 0.13, 0.5, 0.07, 0.02, yaw);
    ctx.props.push([[x - 0.3, z - 0.3], [x + 0.3, z - 0.3], [x + 0.3, z + 0.3], [x - 0.3, z + 0.3]]);
  };
  totem(6.6, 33.6, 0.2);
  totem(57.6, -36.2, 0.9);
  // 콘서트홀 앞 파란 주차 표지
  {
    const [x, z] = [56.7, -36.9];
    const y = ground(x, z);
    cube("#9AA1A6", x, y, z, 0.07, 1.5, 0.07);
    cube("#2F62C9", x, y + 1.4, z, 0.6, 0.85, 0.06, 0.9);
    cube("#FFFFFF", x - 0.03, y + 1.75, z + 0.03, 0.2, 0.36, 0.07, 0.9);
    ctx.post(x, z, 0.27);
  }

  // 도서관·콘서트홀 갈림길의 표지: 초록 안내판, 좌회전 금지, 파란 주차 표지
  {
    const [x, z] = at(near(40.6, -22.3), -3.7);
    const y = ground(x, z);
    cube("#2E3336", x, y, z, 0.08, 2.1, 0.08, 0.6);
    cube("#2F7A62", x, y + 1.95, z, 0.9, 0.24, 0.08, 0.6);
    for (let k = 0; k < 4; k++) for (const s of [-0.42, 0.42]) cube("#2F6A55", x + s * 0.83, y + 0.75 + k * 0.28, z - s * 0.56, 0.7, 0.2, 0.05, 0.6);
    ctx.props.push([[x - 0.5, z - 0.4], [x + 0.5, z - 0.4], [x + 0.5, z + 0.4], [x - 0.5, z + 0.4]]);
    const [sx, sz] = at(near(46.4, -26.8), -2.5);
    const sy = ground(sx, sz);
    cube("#9AA1A6", sx, sy, sz, 0.06, 1.5, 0.06);
    ctx.post(sx, sz, 0.27);
    for (const [hex, r, o] of [["#D0342C", 0.27, 0], ["#FAFAF7", 0.2, 0.03]] as [string, number, number][]) {
      const g = new THREE.CylinderGeometry(r, r, 0.05, 18);
      g.rotateX(Math.PI / 2);
      g.rotateY(-0.7);
      g.translate(sx - o * 0.64, sy + 1.5, sz + o * 0.77);
      put(hex, g);
    }
    // 갈림길 모퉁이 자연석과 흰 철쭉
    const i0 = near(47.4, -27.5);
    for (let k = 0; k < 9; k++) {
      const [rx, rz] = at(Math.min(line.length - 1, i0 + k), -3.1 - (k % 2) * 0.35);
      const g = k % 2 ? new THREE.IcosahedronGeometry(0.42, 0) : new THREE.DodecahedronGeometry(0.34, 0);
      g.scale(1.2, 0.8, 1);
      g.translate(rx, ground(rx, rz) + 0.16, rz);
      ctx.post(rx, rz, 0.58);
      put(k % 2 ? (k % 4 === 1 ? "#F1F1EA" : "#5F8A4C") : "#A9A79E", g);
    }
    const [px, pz] = at(near(33, -16), 2.6);
    const py = ground(px, pz);
    cube("#9AA1A6", px, py, pz, 0.06, 1.2, 0.06);
    ctx.post(px, pz, 0.27);
    cube("#2F62C9", px, py + 1.1, pz, 0.5, 0.62, 0.05, -0.7);
    cube("#FFFFFF", px, py + 1.35, pz, 0.18, 0.28, 0.07, -0.7);
  }

  // ---------- 성심관 앞 주차장 ----------
  const drape = (hex: string, x0: number, x1: number, z0: number, z1: number, lift: number) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.ceil((x1 - x0) / 0.5)), Math.max(1, Math.ceil((z1 - z0) / 0.5)));
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)) + lift);
    put(hex, g);
  };
  {
    const [[x0, x1], [z0, z1]] = [UPPER_LOT.x, UPPER_LOT.z];
    drape("#8E9092", x0, x1, z0, z1, 0.05);
    const cars = ["#F2F3F4", "#2B2E33", "#C9CDD1", "#F2F3F4", "#5B6470", "#F2F3F4", "#20232A", "#8E1F2A", "#DADDE0"];
    const pitch = 0.92;
    const n = Math.floor((z1 - z0 - 1.4) / pitch);
    for (let k = 0; k <= n; k++) {
      const z = z0 + 0.7 + k * pitch;
      drape("#F4F4F1", x0 + 0.1, x0 + 1.8, z - 0.03, z + 0.03, 0.075);
      drape("#F4F4F1", x1 - 1.8, x1 - 0.1, z - 0.03, z + 0.03, 0.075);
      if (k === n) break;
      for (const [cx, seed] of [[x0 + 0.95, k * 7], [x1 - 0.95, k * 5 + 3]] as Pt[]) {
        if (seed % 4 === 1 || (cx < 58 && z > -60.4)) continue; // 빈자리와 계단 나오는 곳
        const y = ground(cx, z + pitch / 2) + 0.06;
        const c = cars[seed % cars.length];
        cube(c, cx, y + 0.12, z + pitch / 2, 1.5, 0.26, 0.64);
        cube("#33424C", cx - 0.05, y + 0.38, z + pitch / 2, 0.82, 0.22, 0.56);
        cube(c, cx - 0.05, y + 0.58, z + pitch / 2, 0.7, 0.04, 0.52);
        for (const s of [-0.48, 0.48]) cube("#17191B", cx + s, y, z + pitch / 2, 0.24, 0.22, 0.67);
        ctx.props.push([[cx - 0.75, z + 0.14], [cx + 0.75, z + 0.14], [cx + 0.75, z + pitch - 0.14], [cx - 0.75, z + pitch - 0.14]]);
      }
    }
    // 주차장 남쪽 벽돌 보도
    drape("#B27A62", 56.2, 61.7, z1, z1 + 1.1, 0.055);
  }

  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  if (merged) {
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    ctx.scene.add(mesh);
  }

  // ---------- 길가 나무: 소나무와 단풍 ----------
  const spots: { x: number; z: number; s: number; pine: boolean; red: boolean }[] = [];
  const rand = (n: number) => {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let i = near(-29, 58); i < line.length - 4; i += 3)
    for (const side of [-1, 1])
      for (const row of ctx.light ? [0] : [0, 1]) {
        const r = rand(i * 3.1 + side * 11 + row * 5);
        if (r < 0.16) continue;
        const off = side * (4.2 + row * 2.4 + r * 1.4);
        const [x, z] = at(i, off);
        if (line.some((p) => Math.hypot(p.x - x, p.z - z) < 3.7) || ctx.yellow.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.4) || !ctx.free(x, z, 1.5)) continue;
        spots.push({ x, z, s: 0.95 + rand(i + row * 7 + side) * 0.7, pine: r < 0.62, red: r > 0.84 });
      }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.17, 1, 5), new THREE.MeshStandardMaterial({ color: "#7A5238", flatShading: true }), spots.length);
  const pines = spots.filter((t) => t.pine);
  const rounds = spots.filter((t) => !t.pine);
  spots.forEach((t, i) => {
    const h = (t.pine ? 2.3 : 1.4) * t.s;
    m.compose(new THREE.Vector3(t.x, ground(t.x, t.z) + h / 2 - 0.1, t.z), q, new THREE.Vector3(1, h, 1));
    trunk.setMatrixAt(i, m);
    ctx.post(t.x, t.z, t.pine ? 0.75 * t.s : ctx.tree(0.17, 1.9 * t.s, 1.05 * t.s, 1.1 * t.s));
  });
  const leaf = markSnow(new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9 }), 1);
  const layers = pines.length ? new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), leaf, pines.length * 2) : null;
  pines.forEach((t, i) => {
    const y = ground(t.x, t.z);
    [[1.15, 1.5, 1.9], [0.8, 1.2, 2.8]].forEach(([w, h, up], k) => {
      m.compose(new THREE.Vector3(t.x, y + up * t.s, t.z), q, new THREE.Vector3(w * t.s, h * t.s, w * t.s));
      layers!.setMatrixAt(i * 2 + k, m);
      layers!.setColorAt(i * 2 + k, new THREE.Color(["#3F6B4A", "#4A7852", "#557F4E"][i % 3]));
    });
  });
  // 원뿔 소나무는 봄·가을에 둥근 벚나무·단풍나무로 바뀌어요
  if (layers) {
    const bloom = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.15, 0), leaf, pines.length);
    pines.forEach((t, i) => {
      m.compose(new THREE.Vector3(t.x, ground(t.x, t.z) + 2.35 * t.s, t.z), q, new THREE.Vector3(t.s, t.s * 1.05, t.s));
      bloom.setMatrixAt(i, m);
      bloom.setColorAt(i, new THREE.Color("#ffffff"));
    });
    bloom.castShadow = true;
    markEvergreen(layers, pines.flatMap((_, i) => [i, i]), bloom);
    ctx.scene.add(bloom);
  }
  const crowns = rounds.length ? new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.05, 0), leaf, rounds.length) : null;
  rounds.forEach((t, i) => {
    m.compose(new THREE.Vector3(t.x, ground(t.x, t.z) + 1.9 * t.s, t.z), q, new THREE.Vector3(t.s, t.s * 1.05, t.s));
    crowns!.setMatrixAt(i, m);
    crowns!.setColorAt(i, new THREE.Color(t.red ? "#B9483C" : ["#6FA25F", "#86B066", "#C98A4A"][i % 3]));
  });
  if (crowns) markLeaves(crowns, 1.05);
  for (const o of [trunk, layers, crowns])
    if (o) {
      o.castShadow = true;
      ctx.scene.add(o);
    }
}
