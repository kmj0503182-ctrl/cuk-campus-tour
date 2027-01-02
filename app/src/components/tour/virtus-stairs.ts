// 비르투스관 북쪽 골목과 큰 돌계단: 다솔길 차단기 쪽에서 옹벽을 따라 들어가, 밤비노관 3층 입구 쪽 네거리로 올라가요.
// 사진 4149(차단기 앞에서 골목 끝을 바라본 장면)를 따랐어요. 단 수는 사진에서 센 어림이고, 높이는 투어 지형에 맞췄어요 (2026-12-30).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hedgeBox } from "./shrubs";
import type { FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";

type Pt = [number, number];
// 골목 서쪽 끝, 비르투스관 동쪽 벽, 계단 아래·위 끝, 위쪽 참의 끝
const X = { west: -35.6, wall: -25.5, foot: -24.2, top: -20.3, end: -19.35 };
// 다솔길 보도와 만나는 옹벽, 비르투스관 북쪽 벽 안쪽, 계단 남쪽 담, 뒷마당과 만나는 자리
const Z = { road: -12.5, virtus: -10.85, side: -11.1, yard: -6.9 };
const STEPS = 38;

// 땅보다 낮게 지나가는 자리. 이만큼 땅 면을 오려 내고 바닥을 따로 그려요 [x0, x1, z0, z1]
export const LANE_CUTS: [number, number, number, number][] = [
  [X.west, X.foot, Z.road, Z.virtus],
  [X.wall, X.foot, Z.virtus, Z.yard],
  [X.foot, X.end, Z.road, Z.side],
];

// 땅 면의 삼각형을 네모 자리만큼 오려 내요. 걷는 높이(terrainY)는 바꾸지 않아요
export function cutGround(geo: THREE.BufferGeometry, cuts: [number, number, number, number][]) {
  const names = ["position", "normal", "uv", "color"].filter((n) => geo.attributes[n]);
  const data = names.map((n) => Array.from(geo.attributes[n].array as Float32Array));
  const sizes = names.map((n) => geo.attributes[n].itemSize);
  const at = (i: number, k: number) => data[0][i * 3 + k];
  let tris = Array.from(geo.index!.array);
  // 두 꼭짓점 사이, axis 좌표가 v인 점을 더해요
  const between = (a: number, b: number, axis: number, v: number) => {
    const t = (v - at(a, axis)) / (at(b, axis) - at(a, axis));
    const id = data[0].length / 3;
    data.forEach((d, n) => {
      for (let k = 0; k < sizes[n]; k++) d.push(d[a * sizes[n] + k] * (1 - t) + d[b * sizes[n] + k] * t);
    });
    return id;
  };
  const split = (poly: number[], axis: number, v: number, sign: number) => {
    const keep: number[] = [];
    const rest: number[] = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const [ka, kb] = [(at(a, axis) - v) * sign, (at(b, axis) - v) * sign];
      if (ka >= 0) keep.push(a);
      if (ka <= 0) rest.push(a);
      if (ka * kb < 0) {
        const m = between(a, b, axis, v);
        keep.push(m);
        rest.push(m);
      }
    });
    return [keep, rest];
  };
  for (const [x0, x1, z0, z1] of cuts) {
    const out: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      const t = tris.slice(i, i + 3);
      const [xs, zs] = [t.map((p) => at(p, 0)), t.map((p) => at(p, 2))];
      if (Math.max(...xs) <= x0 || Math.min(...xs) >= x1 || Math.max(...zs) <= z0 || Math.min(...zs) >= z1) {
        out.push(...t);
        continue;
      }
      let inner = t;
      for (const [axis, v, sign] of [[0, x0, -1], [0, x1, 1], [2, z0, -1], [2, z1, 1]]) {
        const [keep, rest] = split(inner, axis, v, sign);
        for (let k = 1; k + 1 < keep.length; k++) out.push(keep[0], keep[k], keep[k + 1]);
        inner = rest;
        if (inner.length < 3) break;
      }
    }
    tris = out;
  }
  names.forEach((n, k) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(data[k]), sizes[k])));
  geo.setIndex(tris);
}

export function buildVirtusStairs(kit: FacadeKit, t: DetailTools) {
  const { ctx, cube, plate, put, flush } = kit;
  const { ground } = ctx;
  const { rect, block, bush, rand } = t;
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const ease = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);

  const low = ground(-33.5, -9) + 0.04;
  const foot = low + 0.85; // 골목은 계단 쪽으로 조금씩 올라가요 (4149)
  const top = ground(-19.8, Z.road) + 0.06;
  const yard = ground(-24.8, Z.yard) + 0.04;
  // 골목과 뒷마당으로 이어지는 바닥
  const floor = (x: number, z: number) => {
    if (z > Z.virtus && x > X.wall) return mix(foot, yard, (z - Z.virtus) / (Z.yard - Z.virtus));
    const y = mix(low, foot, Math.max(0, (x + 33.5) / (X.wall + 33.5)));
    return mix(ground(x, z) + 0.04, Math.min(foot, y), ease((x - X.west) / 1.6));
  };
  const rise = (top - foot) / STEPS;
  const stairY = (x: number) => foot + rise * Math.min(STEPS, Math.floor(((x - X.foot) / (X.top - X.foot)) * STEPS) + 1);

  // ===== 아스팔트 골목 =====
  const tiles: THREE.BufferGeometry[] = [];
  for (const [x0, x1, z0, z1] of LANE_CUTS.slice(0, 2)) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 0.4), Math.ceil((z1 - z0) / 0.4));
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, floor(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    tiles.push(g);
    ctx.flats.push({ poly: rect(x0, x1, z0, z1), y: floor });
  }
  const lane = new THREE.Mesh(mergeGeometries(tiles, false), new THREE.MeshStandardMaterial({ color: "#77756F", roughness: 1 }));
  tiles.forEach((g) => g.dispose());
  lane.receiveShadow = true;
  lane.userData.lot = true; // 누르면 땅처럼 걸어가요
  ctx.scene.add(lane);
  ctx.pickables.push(lane);

  // ===== 돌계단: 짙은 돌에 밝은 단 끝 =====
  const run = (X.top - X.foot) / STEPS;
  for (let k = 0; k < STEPS; k++) {
    const x = X.foot + run * k;
    const y = foot + rise * (k + 1);
    plate(["#858077", "#8D887E", "#7D786F"][Math.floor(rand(k * 3) * 3)], rect(x, x + run + 0.01, Z.road, Z.side), y - 0.5, y);
    plate("#BDB8AC", rect(x - 0.006, x + 0.028, Z.road, Z.side), y - 0.03, y + 0.004);
  }
  plate("#A29D92", rect(X.top, X.end, Z.road - 0.06, Z.side), top - 0.5, top);
  ctx.flats.push({ poly: rect(X.foot, X.top, Z.road, Z.side), y: (x) => stairY(x), step: true }, { poly: rect(X.top, X.end, Z.road - 0.06, Z.side), y: () => top });

  // 계단을 눌러도 그 자리로 걸어가게 하는 보이지 않는 면
  {
    const g = new THREE.BufferGeometry();
    const v = ([[X.foot, foot, Z.road], [X.foot, foot, Z.side], [X.end, top, Z.side], [X.end, top, Z.road]] as const).map(([x, y, z]) => [x, y + rise + 0.02, z]);
    g.setAttribute("position", new THREE.Float32BufferAttribute([v[0], v[1], v[2], v[0], v[2], v[3]].flat(), 3));
    const touch = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    touch.userData.lot = true;
    ctx.scene.add(touch);
    ctx.pickables.push(touch);
  }

  // ===== 다솔길을 받치는 콘크리트 옹벽과 그 위의 떨기나무 =====
  const edge = X.top + 0.1; // 위쪽 참은 보도 쪽으로 트여 있어요
  const cell = 0.42;
  for (let x = X.west + 0.4, k = 0; x < edge - 0.05; x += cell, k++) {
    const w = Math.min(cell, edge - x);
    const mid = x + w / 2;
    const base = (x < X.foot ? floor(mid, Z.road + 0.1) : stairY(x)) - 0.3;
    const cap = Math.max(ground(x, Z.road), ground(x + w, Z.road)) + 0.1;
    cube(k % 2 ? "#BDB19A" : "#B5A992", mid, base, Z.road + 0.04, w + 0.005, cap - base, 0.24);
    if (cap - base > 0.7) put(["#7C7A45", "#6F8648", "#8A7A4C", "#5F7F45"][Math.floor(rand(k * 5) * 4)], hedgeBox(mid, cap - 0.06, Z.road + 0.01, w + 0.01, 0.34 + rand(k) * 0.14, 0.26));
  }
  block(X.west + 0.4, edge, Z.road - 0.03, Z.road);

  // ===== 계단 남쪽 돌담, 뒷마당 쪽 옹벽, 그 사이 화단 =====
  const stone = ["#8B8479", "#9A9287", "#7E776D", "#A39B8F"];
  for (let x = X.foot, k = 0; x < X.end - 0.05; x += 0.35, k++) {
    const w = Math.min(0.35, X.end - x);
    const s = x < X.top ? stairY(x + w - 0.01) : top;
    const cap = Math.max(s + 0.22, ground(x, Z.side) + 0.08, ground(x + w, Z.side) + 0.08);
    const base = Math.min(s, ground(x, -10.9)) - 0.6;
    for (let y = base, j = 0; y < cap - 0.01; y += 0.26, j++) cube(stone[(k * 3 + j * 5 + (k % 2)) % 4], x + w / 2, y, Z.side + 0.08, w, Math.min(0.26, cap - y), 0.17 + (j % 2) * 0.02);
  }
  for (let z = Z.side, k = 0; z < Z.yard - 0.35; z += 0.4, k++) {
    const cap = Math.max(ground(X.foot, z), ground(X.foot, z + 0.4)) + 0.08;
    const base = floor(X.foot - 0.1, z + 0.2) - 0.3;
    if (cap - base > 0.32) cube(stone[(k * 3) % 4], X.foot + 0.06, base, z + 0.2, 0.17, cap - base, 0.405);
  }
  const bank: Pt[] = [[X.foot + 0.05, Z.side + 0.05], [X.end, Z.side + 0.05], [X.end, -9.75], [-19.95, -9.45], [-22.7, -5.85], [X.foot + 0.05, -7.2]];
  // 흙바닥
  {
    const hit = (x: number, z: number) => bank.reduce((h, [ax, az], i) => {
      const [bx, bz] = bank[(i + 1) % bank.length];
      return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !h : h;
    }, false);
    const v: number[] = [];
    const c = 0.2;
    for (let x = X.foot; x < X.end; x += c)
      for (let z = Z.side; z < -5.8; z += c)
        if (hit(x + c / 2, z + c / 2)) for (const [a, b] of [[x, z], [x, z + c], [x + c, z + c], [x, z], [x + c, z + c], [x + c, z]]) v.push(a, ground(a, b) + 0.05, b);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    put("#79AC6C", g);
  }
  for (const [x, z, r] of [[-23.6, -10.5, 0.36], [-22.7, -10.45, 0.42], [-21.7, -10.5, 0.4], [-20.7, -10.45, 0.44], [-19.8, -10.4, 0.34], [-23.5, -9.4, 0.4], [-22.3, -9.3, 0.36], [-23.4, -8.1, 0.36]]) bush(x, z, r);
  ctx.props.push(bank);
  // 계단 맨 위 담 끝의 흰 쇠기둥 (4149)
  cube("#D9DBDA", X.end - 0.1, top, Z.side + 0.08, 0.05, 0.75, 0.05);

  ctx.label("밤비노관 입구 ↔ 비르투스관 1층 돌계단 · 계단으로만 이어짐", new THREE.Vector3((X.foot + X.top) / 2, (foot + top) / 2 + 1.9, (Z.road + Z.side) / 2));
  flush(null);
}
