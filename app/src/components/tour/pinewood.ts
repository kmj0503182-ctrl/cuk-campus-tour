// 성당 광장 뒤 솔숲: 광장 옆 보행로와 경사로, 바위 화단, 다솔길 차단기 안쪽 길 (사진 4138·4142·4144·4148)
// 길이 이어지는 끝쪽과 나무 한 그루 한 그루의 자리는 사진에 나오지 않아 어림으로 잡았어요.
import * as THREE from "three";
import type { FacadeKit, Needle } from "./facades";
import type { DetailTools } from "./photo-details";
import { markEvergreen, markLeaves, markSnow } from "./seasons";

type Pt = [number, number];

// 차단기를 지나 솔숲 사이로 들어가는 길의 가운데줄(동 → 서)
const GATE_ROAD: Pt[] = [[-38.3, -12.15], [-39.6, -12.1], [-42, -11.6], [-46, -10.6], [-52, -9.5], [-60, -9.2], [-71.6, -10]];
const ROAD_HALF = 0.95;
// 나무로 채우는 곳. 북쪽은 다솔관 옆 건물 뒤 언덕까지, 서쪽은 지도 끝까지
const WOODS: Pt[] = [[-71, -13.6], [-57.6, -10.8], [-56, -14.4], [-44.6, -43], [-43.6, -43], [-43.6, -26.4], [-46.9, -26.4], [-46.9, -14.2], [-40.4, -13.4], [-40.4, 5], [-59.4, 5], [-61, 4.2], [-64, 3.8], [-71, 4.6]];
// 풀빛 바닥은 나무 자리보다 조금 넓게, 건물 벽과 길가까지 이어져요
const GRASS: Pt[] = [[-73, -15.2], [-57.2, -12], [-43.2, -46.2], [-41.6, -46.2], [-41.6, -40], [-43, -39], [-43, -26], [-37.4, -26], [-37.4, -18], [-38.4, -13.9], [-39.6, -13], [-39.4, 6.4], [-62, 6.4], [-63, 8], [-73, 8]];
// 광장 옆 보행로: 돌계단 앞(동쪽 끝)에서 성당 쪽(서쪽 끝)으로 가며, 끝에서 경사로로 광장에 내려와요
const WALK = { e: -42, ramp: -54, w: -58.6, z: 7.23, half: 0.7, lift: 0.05, top: 0.25 };

const inside = (poly: Pt[], x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};
// 길 가운데줄에서 가장 가까운 점과 거리
const toRoad = (x: number, z: number, line = GATE_ROAD) => {
  let best = { d: Infinity, x: 0, z: 0 };
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const [px, pz] = [ax + (bx - ax) * t, az + (bz - az) * t];
    const d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, x: px, z: pz };
  }
  return best;
};

// 길이 언덕 비탈에 비스듬히 걸리지 않게 둘레 땅을 길 높이로 골라요
export function gateRoadY(x: number, z: number, y: number, raw: (x: number, z: number) => number) {
  if (x > -38 || z < -16.5 || z > -6) return y;
  const r = toRoad(x, z);
  if (r.d > 3.4) return y;
  const k = 1 - THREE.MathUtils.smoothstep(r.d, 1.8, 3.4);
  const start = THREE.MathUtils.smoothstep(-x, 38, 39);
  return y + (raw(r.x, -9.8) - y) * k * start;
}

// 다솔관 서쪽 보행길의 가운데줄(남 → 북). 다솔길 아래 끝에서 갈라져 다솔관 입구 옆으로 올라가요 (사진 4150·4151, 사용자 확인)
const SIDE_ROAD: Pt[] = [[-36.15, -15.5], [-35.95, -17.6], [-35.75, -21], [-35.75, -30], [-35.75, -37.6]];
const SIDE_HALF = 0.8;
// 다솔길 아래 끝에서 차단기 앞으로 내려가는 두 길 (사진 4148, 사용자 확인):
// 곧장 내려가는 벽돌 계단과, 바위 화단 뒤로 돌아 차단기를 지나는 가파른 길(계단 위 → 차단기 안쪽)
const STEPS = { x0: -37.65, x1: -35.9, z0: -12.4, z1: -13.65, n: 8 };
const LOOP: Pt[] = [[-36.9, -14.85], [-39.2, -15], [-41.3, -14.85], [-42.45, -13.95], [-42.6, -12.8], [-42.1, -11.6]];
const LOOP_HALF = 0.68;
// 다솔길 차단기의 가로막대: x 자리에서 from부터 to까지. 리모컨으로 열 수 없어 닫혀 있을 수도 있어요 (사용자 확인)
export const DASOL_BAR = { x: -38.9, from: -11.05, to: -13.65 };

// 지형 격자는 차단기 북쪽과 다솔관 앞을 두 칸 만에 한 층 넘게 솟게 그려 절벽처럼 보여요.
// 사진처럼 길을 따라 고르게 오르도록 솟은 땅만 깎아요. 낮은 땅을 돋우지는 않아요. 기울기는 어림이에요
export function dasolSideY(x: number, z: number, y: number, raw: (x: number, z: number) => number) {
  if (x < -58 || x > -20 || z > -10 || z < -42) return y;
  if (x > -31 && z < -19.5) return y; // 다솔관 안쪽
  const { smoothstep } = THREE.MathUtils;
  const side = raw(x, -9.8) + 0.6 * smoothstep(-z, 12.4, 14.4) + 0.21 * Math.max(0, -14.8 - z);
  const front = z > -15 ? y : raw(x, -15) + 1.8 * smoothstep(-z, 15.7, 17.1); // 다솔관 남쪽 화단
  const k = smoothstep(x, -34.4, -33.4) * smoothstep(z, -20.5, -18);
  const h = Math.min(y, side + (front - side) * k);
  // 벽돌 계단 위쪽은 차단기 앞보다 한 단 높아요. 다솔길이 그보다 높아지는 데까지만 돋워요
  if (z < -17 || z > -12.4) return h;
  const clamp = (t: number) => Math.max(0, Math.min(1, t));
  const up = Math.max(clamp((-z - 12.52) / 1.12), z <= -12.5 ? clamp((x + 35.58) / 1.12) : 0);
  return h + Math.max(0, raw(x, -9.8) + 0.6 - h) * up;
}

// 노란색은 아니지만 휠체어로 오르기 가파른 길
export const steepWalk = (x: number, z: number) =>
  (z < -13 && toRoad(x, z, LOOP).d < LOOP_HALF) || toRoad(x, z, SIDE_ROAD).d < SIDE_HALF;

export const inWoods = (x: number, z: number) => inside(WOODS, x, z);
export const woodsGreen = (x: number, z: number) => inside(GRASS, x, z);
// 보행로와 솔숲 자리에는 원래 있던 나무를 심지 않아요
export const pinewoodClear = (x: number, z: number) => inWoods(x, z) || (x > -62 && x < -39 && z > 2 && z < 9.4);

export function buildPinewood(kit: FacadeKit, t: DetailTools) {
  const { ctx, cube, put, flush } = kit;
  const { ground, walkways } = ctx;
  const { block, sheet, drape, rand } = t;
  const { e, ramp, w, z: wz, half, lift, top } = WALK;
  const liftAt = (x: number) => (x > ramp ? lift + ((e - x) / (e - ramp)) * (top - lift) : 0.03 + ((x - w) / (ramp - w)) * (top - 0.03));

  // ===== 광장 옆 보행로 =====
  const [z0, z1] = [wz - half - 0.12, wz + half + 0.1];
  put("#BDBCB6", sheet(w, e, z0, z1, (x) => liftAt(x), 0.5));
  walkways.push({ pts: [[e, wz], [ramp, wz]], half, lift, liftTo: top }, { pts: [[ramp, wz], [w, wz]], half, lift: top, liftTo: 0.03 });
  for (const x of [w + 0.12, ramp + 0.1]) put("#E5AE35", sheet(x - 0.1, x + 0.1, z0 + 0.1, z1 - 0.1, liftAt(x) + 0.015));
  // 경사로 끝과 계단 앞 벽돌 바닥
  drape("#B9BCBD", -61.4, w, z0, 8.55, 0.03);
  const rail = (x: number, z: number, y: number, len: number, h: number, posts = 4) => {
    cube("#C3CACD", x, y + h, z, len + 0.02, 0.045, 0.045);
    cube("#C3CACD", x, y + 0.08, z, len + 0.02, 0.03, 0.03);
    for (let k = 0; k < posts; k++) cube("#B9C0C4", x - len / 2 + ((k + 0.5) * len) / posts, y + 0.08, z, 0.025, h - 0.08, 0.025);
  };
  const n = 24;
  const step = (e - w) / n;
  for (let k = 0; k < n; k++) {
    const x = w + (k + 0.5) * step;
    const g = ground(x, wz);
    const y = g + liftAt(x);
    // 광장 쪽: 낮은 크림색 턱과 은색 난간
    cube("#DDD5BF", x, g - 0.3, 8.14, step + 0.01, liftAt(x) + 0.42, 0.2);
    rail(x, 8.14, y + 0.12, step, 0.62);
    // 숲 쪽: 크림색 옹벽과 그 위 짧은 난간
    cube("#DDD5BF", x, g - 0.3, 6.32, step + 0.01, liftAt(x) + 0.88, 0.18);
    rail(x, 6.32, y + 0.58, step, 0.26, 5);
  }
  block(w, e, 8.04, 8.24);
  block(w, e, 6.23, 6.41);
  // 돌계단 옆벽까지 비스듬히 이어지는 옹벽
  {
    const [a, b]: Pt[] = [[e - 0.05, 6.32], [-39.62, 8.12]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const parts = 5;
    for (let k = 0; k < parts; k++) {
      const s = (k + 0.5) / parts;
      const [x, z] = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
      const y = ground(x, z);
      const bar = (hex: string, up: number, l: number, h: number, d: number) => {
        const g = new THREE.BoxGeometry(l, h, d);
        g.rotateY(yaw);
        g.translate(x, y + up + h / 2, z);
        put(hex, g);
      };
      bar("#DDD5BF", -0.3, len / parts + 0.03, 0.93, 0.18);
      for (const h of [0.71, 0.87]) bar("#C3CACD", h, len / parts + 0.03, 0.04, 0.04);
      bar("#B9C0C4", 0.6, 0.03, 0.3, 0.03);
    }
    const [nx, nz] = [((b[1] - a[1]) / len) * 0.09, (-(b[0] - a[0]) / len) * 0.09];
    ctx.props.push([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]]);
  }
  ctx.label("광장 옆 보행로 · 경사로", new THREE.Vector3(-57.6, ground(-57.6, wz) + 1.9, wz));
  flush(null);

  // ===== 바위 화단, 떨기나무, 소나무 (눈이 쌓이는 한 덩어리) =====
  const scene = ctx.scene;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const turn = (a: number, tilt = 0) => q.setFromEuler(new THREE.Euler(tilt, a, tilt * 0.7));
  const many = (geo: THREE.BufferGeometry, list: { at: THREE.Vector3; size: THREE.Vector3; yaw: number; tilt?: number; hex: string }[], shadow = true) => {
    const mesh = new THREE.InstancedMesh(geo, markSnow(new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9 }), 1), list.length);
    list.forEach((o, i) => {
      mesh.setMatrixAt(i, m.compose(o.at, turn(o.yaw, o.tilt), o.size));
      mesh.setColorAt(i, new THREE.Color(o.hex));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  type Item = Parameters<typeof many>[1][number];
  const rocks: Item[] = [];
  const shrubs: Item[] = [];
  const rock = (x: number, z: number, r: number, k: number, up = 0) =>
    rocks.push({ at: v(x, ground(x, z) + up + r * 0.3, z), size: v(r * (1.15 + rand(k * 3) * 0.7), r * (0.75 + rand(k * 5) * 0.35), r * (0.85 + rand(k * 7) * 0.3)), yaw: rand(k) * 6, tilt: (rand(k * 11) - 0.5) * 0.5, hex: ["#8B8A83", "#9B9991", "#A5A39A", "#7E7D77"][k % 4] });
  const shrub = (x: number, z: number, r: number, k: number, up = 0) =>
    shrubs.push({ at: v(x, ground(x, z) + up + r * 0.45, z), size: v(r * 1.25, r * 0.85, r), yaw: rand(k) * 6, hex: ["#8A6A45", "#7A7046", "#7C8A4E", "#94714A"][k % 4] });
  // 크고 작은 바위가 띄엄띄엄 놓이고, 사이마다 떨기나무가 자라요
  const edge = (x: number) => (x > e ? 6.32 + ((x - e) / 2.38) * 1.8 : 6.32);
  let x = w + 0.3;
  for (let k = 0; x < -40.6; k++) {
    const r = 0.24 + rand(k * 1.7) * 0.24;
    const back = edge(x) - 0.42;
    rock(x, back - rand(k * 2.3) * 0.12, r, k, 0.3);
    if (k % 3 === 1) shrub(x + r + 0.2, back - 0.1, 0.26, k, 0.3);
    if (k % 2 === 0) rock(x + 0.3, back - 0.72, 0.2 + rand(k * 4.1) * 0.2, k + 50, 0.28);
    else shrub(x + 0.25, back - 0.75, 0.3, k + 9, 0.2);
    x += r * 2 + 0.35 + rand(k * 3.3) * 0.45;
  }
  block(w - 0.1, -41.6, 5.2, 6.3);

  // ===== 차단기 안쪽 길 =====
  {
    const [N, M] = [90, 6];
    const line = (pts: Pt[]) => new THREE.CatmullRomCurve3(pts.map(([a, b]) => v(a, 0, b)));
    const strip = (curve: THREE.CatmullRomCurve3, hex: string, a: number, b: number, up: number, snow: number) => {
      const g = new THREE.PlaneGeometry(1, 1, M, N);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const row = Math.floor(i / (M + 1)) / N;
        const p = curve.getPointAt(row);
        const d = curve.getTangentAt(row);
        const o = a + ((b - a) * (i % (M + 1))) / M;
        const [px, pz] = [p.x + d.z * o, p.z - d.x * o];
        pos.setXYZ(i, px, ground(px, pz) + up, pz);
      }
      g.deleteAttribute("uv");
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, markSnow(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, side: THREE.DoubleSide }), snow));
      mesh.receiveShadow = true;
      scene.add(mesh);
    };
    for (const [pts, half] of [[GATE_ROAD, ROAD_HALF], [SIDE_ROAD, SIDE_HALF], [LOOP, LOOP_HALF]] as [Pt[], number][]) {
      const curve = line(pts);
      strip(curve, "#7C7E80", -half, half, 0.08, 0.35);
      if (pts !== LOOP) for (const s of [-1, 1]) strip(curve, "#C6C7C2", s * half - 0.06, s * half + 0.06, 0.12, 0.5);
    }
    // 차단기 앞 아스팔트 (4148·4149)
    drape("#77756F", -38.25, -35.6, -12.45, -9.65, 0.05);
    drape("#77756F", -35.6, -34.3, -10.85, -9.65, 0.05);
    flush(null);

    // ===== 1번: 벽돌 계단 여덟 단. 맨 위와 맨 아래 단 끝은 노란색이고, 양옆은 비스듬한 벽돌 턱 (4148·4149) =====
    {
      const { x0, x1, z0, z1, n } = STEPS;
      const mid = (x0 + x1) / 2;
      const low = ground(mid, z0) + 0.05;
      const rise = (ground(mid, z1) + 0.05 - low) / n;
      const run = (z0 - z1) / n;
      for (let k = 0; k < n; k++) {
        const y = low + rise * (k + 1);
        const z = z0 - run * (k + 0.5);
        cube(k % 2 ? "#74443A" : "#7E4B3F", mid, y - 0.6, z, x1 - x0, 0.6, run + 0.005);
        cube(k === 0 || k === n - 1 ? "#E5B02F" : "#5C342D", mid, y - 0.02, z + run / 2 - 0.02, x1 - x0, 0.026, 0.05);
        for (const x of [x0, x1]) cube("#8A4F41", x, y - 0.6, z, 0.17, 0.72, run + 0.005);
      }
      ctx.flats.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y: (_, z) => low + rise * Math.min(n, Math.floor((z0 - z) / run) + 1), step: true });
      for (const x of [x0, x1]) block(x - 0.08, x + 0.08, z1, z0);
      flush(null);
      ctx.label("벽돌 계단 · 휠체어는 차단기 쪽으로 돌아가기", v(mid, low + 2, z0));
    }
    // 계단과 차단기 안쪽 길 사이의 바위 화단. 2번 길이 이 뒤로 돌아가요
    drape("#7B6A4C", -41, -37.7, -13.95, -13.1, 0.06);
    drape("#7B6A4C", -39.4, -37.7, -13.15, -12.4, 0.13);
    drape("#7B6A4C", -35.85, -35.35, -13.6, -12.52, 0.06);
    for (let k = 0; k < 6; k++) {
      const a = -38.15 - k * 0.52;
      rock(a, -13.2 - (k % 2) * 0.08, 0.3 + rand(k * 2.7) * 0.08, k + 80, 0.05);
      shrub(a - 0.1, -13.72, 0.38, k + 3, 0.18);
    }
    block(-41.05, -37.8, -13.95, -13.1);
    // 계단 오른쪽, 골목 옹벽이 시작되는 모퉁이
    [[-35.6, -12.75, 0.24], [-35.62, -13.2, 0.2]].forEach(([a, b, r], k) => rock(a, b, r, k + 95, 0.1));
    shrub(-35.55, -12.98, 0.24, 98, 0.25);
    block(-35.8, -35.4, -13.35, -12.55);
    flush(null);
    ctx.label("차단기 안쪽 길", new THREE.Vector3(-44, ground(-44, -11) + 1.7, -11));
  }

  // ===== 나무: 소나무 사이사이에 낙엽수 =====
  const trunks: Item[] = [];
  const wraps: Item[] = [];
  const pine = (tx: number, tz: number, s: number, k: number) => {
    const y = ground(tx, tz);
    trunks.push({ at: v(tx, y + 1.2 * s, tz), size: v(s, 2.7 * s, s), yaw: 0, tilt: (rand(k + 5) - 0.5) * 0.16, hex: "#8A5A40" });
    wraps.push({ at: v(tx, y + 0.62 * s, tz), size: v(s, s, s), yaw: k, hex: "#C9A766" }); // 겨울 짚 싸개
    [[0, 2.65, 0, 0.88], [0.45, 2.25, 0.22, 0.6], [-0.42, 2.1, -0.26, 0.56]].forEach(([ox, oy, oz, r], c) => {
      ctx.needles.push({ at: [tx + ox * s, y + oy * s, tz + oz * s], r: r * 1.2 * s, ry: r * 0.6 * s, yaw: k + c, hex: ["#446E48", "#4A744B", "#3F6845"][(k + c) % 3], tree: k });
    });
    ctx.post(tx, tz, ctx.tree(0.12 * s, 2.4 * s, 0.9 * s, 0.6 * s));
  };

  // ===== 다솔관 모퉁이 화단: 바위를 앞세운 떨기나무 울타리와 소나무 (4150·4151). 포기마다의 자리는 어림 =====
  for (let k = 0; k < 19; k++) {
    const sx = -34.1 + k * 0.7;
    shrub(sx, -16.72, 0.42 + rand(k * 2.9) * 0.1, k + 20, 0.05);
    if (k % 2 === 0) rock(sx + 0.2, -16.2, 0.17 + rand(k * 3.7) * 0.1, k + 120);
  }
  block(-34.6, -21.2, -17.1, -16.15);
  [[-34.75, -17.1], [-34.7, -17.9], [-34.65, -18.7]].forEach(([a, b], k) => shrub(a, b, 0.4, k + 45, 0.05));
  block(-35.1, -34.3, -19.1, -16.8);
  // 길 서쪽 (4151 왼쪽)
  for (let k = 0; k < 4; k++) {
    const sz = -16.6 - k * 0.8;
    shrub(-37.75 - rand(k * 1.9) * 0.2, sz, 0.36 + rand(k * 2.3) * 0.1, k + 60, 0.03);
    if (k % 2) rock(-37.3, sz + 0.3, 0.15 + rand(k * 4.3) * 0.1, k + 150);
  }
  block(-38.1, -37.2, -19.4, -16.2); // 더 북쪽은 바오로관·국제교류관으로 드나드는 자리라 비워요
  [[-33.2, -16.45, 0.8], [-30.4, -16.4, 0.72], [-27.4, -16.45, 0.78], [-24.3, -16.4, 0.7], [-39.8, -16.6, 0.9], [-38.4, -17.4, 0.85]].forEach(([a, b, s], k) => pine(a, b, s, 700 + k * 7));

  const pitch = 2.35;
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 24; j++) {
      const k = i * 31 + j * 17;
      const tx = -71 + (i + (j % 2) * 0.5) * pitch + (rand(k + 1) - 0.5) * 1.1;
      const tz = 5 - j * pitch * 0.9 + (rand(k + 2) - 0.5) * 1.1;
      if (!inWoods(tx, tz) || toRoad(tx, tz).d < 1.9 || toRoad(tx, tz, LOOP).d < 1.7 || (tx > -41.2 && tz > -10)) continue;
      const y = ground(tx, tz);
      const s = 0.95 + rand(k + 3) * 0.45;
      if (rand(k + 4) < 0.2) {
        trunks.push({ at: v(tx, y + 0.7 * s, tz), size: v(0.8 * s, 1.6 * s, 0.8 * s), yaw: 0, hex: "#7A5F4C" });
        ctx.leafy.push([tx, y + 2.05 * s, tz, 0.95 * s, 1.1 * s]);
        ctx.post(tx, tz, ctx.tree(0.12 * s, 2.05 * s, 0.95 * s, 1.05 * s));
        continue;
      }
      pine(tx, tz, s, k);
    }
  many(new THREE.DodecahedronGeometry(1, 0), rocks);
  many(new THREE.IcosahedronGeometry(1, 0), shrubs);
  many(new THREE.CylinderGeometry(0.07, 0.12, 1, 6), trunks);
  many(new THREE.CylinderGeometry(0.135, 0.14, 0.26, 7), wraps, false);
}

// 여러 곳에서 모은 낙엽수 잎 덩어리를 한 번에 그려요
export function buildLeafy(scene: THREE.Scene, list: [number, number, number, number, number][]) {
  if (!list.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), markSnow(new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9 }), 1), list.length);
  const m = new THREE.Matrix4();
  list.forEach(([x, y, z, r, ry], i) => {
    m.makeRotationY(i * 2.4).scale(new THREE.Vector3(r, ry, r)).setPosition(x, y, z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, new THREE.Color("#7DB474"));
  });
  mesh.castShadow = true;
  markLeaves(mesh, 1);
  scene.add(mesh);
}

// 소나무 잎 덩어리도 모아서 한 번에. 봄·가을에는 계절 모듈이 색을 바꿔요
export function buildNeedles(scene: THREE.Scene, list: Needle[]) {
  if (!list.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), markSnow(new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9 }), 1), list.length);
  const m = new THREE.Matrix4();
  list.forEach(({ at, r, ry, yaw, hex }, i) => {
    m.makeRotationY(yaw).scale(new THREE.Vector3(r, ry, r)).setPosition(...at);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, new THREE.Color(hex));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  markEvergreen(mesh, list.map((n) => n.tree));
  scene.add(mesh);
}
