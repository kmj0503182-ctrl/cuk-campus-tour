// 다솜길과 성모동산(스동), 그 옆 벽돌 계단과 아래 마당. 2026-11 현장조사 사진 4006~4026을 다시 보고 맞췄어요 (2026-12-29).
// 참과 단 묶음의 순서, 노란 줄, 담 모양은 사진대로이고 단 수와 나무 자리는 사진 비율로 잡은 어림값이에요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BRICK_STAIRS } from "../../lib/campus-data";
import type { FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";
import { SNOW_SOIL, markSnow } from "./seasons";

type Pt = [number, number];
const HALF = 0.9; // 벽돌 계단 반폭(담 안쪽 면까지)
// 계단 단 묶음(위에서부터 잰 거리). 그 사이는 평평한 참이고, 길이 꺾이는 곳은 모두 참이에요
const FLIGHTS: Pt[] = [[0.4, 1.1], [1.7, 2.05], [3.2, 3.85], [5.1, 6.05], [7.4, 8.3], [9.1, 10.35], [11.8, 12.6], [13.3, 14.6]];

export const HILL_TREES_CLEAR: Pt[] = [[-5, 4], [0.2, 2.5], [4, -3], [6, -5.6], [20.4, -5.6], [24, 3], [25, 11], [17, 13], [10, 13], [2, 11.6], [-5, 10.6]];

// 다솜길에서 니콜스관 앞마당으로 내려가는 벽돌 길의 가운데 줄. 아래쪽은 사진 4026, 휘는 모양은 사용자가 그려 준 선(2026-12-30)
export const YARD_PATH: Pt[] = [[-7.25, -11.4], [-6.1, -9.25], [-4.85, -6.9], [-3.9, -5.3], [-2.75, -3.5], [-1.45, -1.1], [-0.95, 1], [-0.95, 3.2], [-1.2, 4.75]];
const PATH_HALF = 0.75;
// 벽돌 계단이 끝나는 곳에서 갈라지는 두 번째 길: 니콜스관 벽 아래 필로티 통로로 내려가요 (사진 4270, 자리는 어림 2026-12-30)
const PILOTI = { z: -2.5, half: 0.62, way: [[-5.3, -3.55], [-7.2, -2.75], [-9.25, -2.5]] as Pt[] };

// 판석길: 다솜길 들머리 → 언덕 → 아래 벽돌 기둥 문 (들머리 사진 4013·4014, 아래쪽은 사용자가 그려 준 길 2026-12-29)
export const STONE_PATH: Pt[] = [[19.1, -2.9], [19.4, -0.6], [19.6, 2.4], [19.1, 5.7], [18.1, 8.6], [16.5, 11.6], [14.4, 14.5], [12.1, 17.2], [10.5, 19.4], [9.5, 21.9]];
// 그중 언덕을 내려가는 나무 계단 구간(들머리에서 잰 거리), 반폭, 한 단 높이. 단 수는 땅 높이에 맞춘 어림이에요 (사진 4288·4290)
const HILL_STAIRS = { from: 5.7, to: 19.3, half: 0.75, rise: 0.1 };
export const HILL_GATE = { x: 10.5, z: 19.4, yaw: -0.52 }; // 나무 지붕을 얹은 벽돌 기둥 문
export const MARY_STATUE: Pt = [20.8, 12.2]; // 사진 4014에서 길 왼쪽 앞, 언덕 끝

// 판석길 위와 성모상 앞이 트이게 나무를 심지 않는 곳
export function hillPathClear(x: number, z: number) {
  const near = (a: Pt, b: Pt, r: number) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r;
  };
  return STONE_PATH.some((p, i) => i > 0 && near(STONE_PATH[i - 1], p, 2.4)) || near(MARY_STATUE, [19.8, 5], 2.5);
}

export function buildMariaHill(kit: FacadeKit, t: DetailTools) {
  const { ctx, cube, put, flush } = kit;
  const { ground } = ctx;
  const { sheet, drape, pattern, rand, block } = t;

  // ===== 벽돌 계단: 단 묶음과 참, 노란 줄, 계단처럼 낮아지는 벽돌 담, 산울타리 =====
  {
    const pts = BRICK_STAIRS.points as Pt[];
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1];
    const dir = (i: number): Pt => [(pts[i + 1][0] - pts[i][0]) / (cum[i + 1] - cum[i]), (pts[i + 1][1] - pts[i][1]) / (cum[i + 1] - cum[i])];
    // 위에서 s만큼 내려온 자리에서 옆으로 off만큼 떨어진 점
    const at = (s: number, off: number): Pt => {
      let i = 0;
      while (i < pts.length - 2 && s > cum[i + 1]) i++;
      const [dx, dz] = dir(i);
      return [pts[i][0] + dx * (s - cum[i]) - dz * off, pts[i][1] + dz * (s - cum[i]) + dx * off];
    };
    // 꺾이는 곳에서 두 옆줄이 만나는 점
    const corner = (i: number, off: number): Pt => {
      const [a, b] = [dir(i - 1), dir(i)];
      const k = off / (1 + a[0] * b[0] + a[1] * b[1]);
      return [pts[i][0] - (a[1] + b[1]) * k, pts[i][1] + (a[0] + b[0]) * k];
    };
    const side = (s0: number, s1: number, off: number): Pt[] => [at(s0 + 1e-6, off), ...cum.flatMap((c, i) => (i > 0 && i < pts.length - 1 && c > s0 && c < s1 ? [corner(i, off)] : [])), at(s1 - 1e-6, off)];
    const strip = (s0: number, s1: number, a: number, b: number): Pt[] => [...side(s0, s1, a), ...side(s0, s1, b).reverse()];
    const levelOf = (s: number) => Math.max(...[-HALF, 0, HALF].map((o) => ground(...at(s, o)))) + 0.05;

    const bag = new Map<string, THREE.BufferGeometry[]>();
    const slab = (hex: string, poly: Pt[], y0: number, y1: number) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, y0, 0);
      bag.set(hex, [...(bag.get(hex) ?? []), g]);
    };
    const steps: { s0: number; s1: number; y: number }[] = [];
    let from = 0;
    let y = levelOf(0);
    for (const [a, b] of FLIGHTS) {
      const next = levelOf(b);
      steps.push({ s0: from, s1: a, y });
      const n = Math.max(2, Math.round((y - next) / 0.1));
      for (let k = 1; k < n; k++) steps.push({ s0: a + ((b - a) * (k - 1)) / (n - 1), s1: a + ((b - a) * k) / (n - 1), y: y + ((next - y) * k) / n });
      for (const [s, h] of [[a - 0.05, y], [b + 0.05, next]] as Pt[]) slab("#E9C93B", strip(s - 0.045, s + 0.045, -HALF + 0.03, HALF - 0.03), h - 0.05, h + 0.012);
      [from, y] = [b, next];
    }
    steps.push({ s0: from, s1: total, y });
    steps.forEach(({ s0, s1, y: h }, i) => {
      const poly = strip(s0, s1, -HALF, HALF);
      slab(s1 - s0 > 0.45 ? "#A2A19B" : i % 2 ? "#B2B0A9" : "#A8A69F", poly, h - 1, h);
      ctx.flats.push({ poly, y: h, step: true });
    });
    const height = (s: number) => (steps.find((q) => s <= q.s1) ?? steps[steps.length - 1]).y;
    // 담: 0.75칸쯤마다 한 단씩 낮아지고 윗면은 세워 쌓은 벽돌
    const N = Math.round((total - 0.55) / 0.75);
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < N; k++) {
        const s0 = 0.3 + ((total - 0.55) * k) / N;
        const s1 = 0.3 + ((total - 0.55) * (k + 1)) / N;
        const top = Math.max(height(s0 + 0.05), height((s0 + s1) / 2)) + 0.42;
        slab(k % 2 ? "#B4533C" : "#AC4E38", strip(s0, s1, sgn * HALF, sgn * (HALF + 0.2)), top - 1.7, top);
        slab(k % 2 ? "#C4664C" : "#BD5F46", strip(s0, s1, sgn * (HALF - 0.03), sgn * (HALF + 0.23)), top, top + 0.07);
        ctx.props.push(strip(s0, s1, sgn * (HALF + 0.06), sgn * (HALF + 0.75)));
        // 담 바깥 산울타리. 군데군데 비어 있어요
        if (k === 0 || k === N - 1 || (sgn > 0 && k % 6 === 3)) continue;
        const [hx, hz] = at((s0 + s1) / 2, sgn * (HALF + 0.55));
        const hy = ground(hx, hz);
        slab(["#5F7F45", "#6F8648", "#577540"][k % 3], strip(s0, s1, sgn * (HALF + 0.27), sgn * (HALF + 0.82)), hy - 0.3, Math.max(top + 0.12, hy + 0.55) + rand(k * 3 + sgn) * 0.14);
      }
    }
    // 참 바깥쪽의 검은 기둥 흰 공 등
    for (const [s, sgn] of [[2.62, 1], [6.7, -1], [11.1, 1], [14.4, -1]] as Pt[]) {
      const [x, z] = at(s, sgn * (HALF + 0.42));
      const h = height(s);
      for (const [hex, r, y0, len] of [["#24272A", 0.06, h - 0.6, 1.75], ["#24272A", 0.1, h + 1.12, 0.08]] as [string, number, number, number][]) {
        const g = new THREE.CylinderGeometry(r, r, len, 8);
        g.translate(x, y0 + len / 2, z);
        put(hex, g);
      }
      const ball = new THREE.IcosahedronGeometry(0.17, 1);
      ball.translate(x, h + 1.34, z);
      put("#F2F1EA", ball);
    }
    for (const [hex, list] of bag) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, flatShading: true }));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.brickStairs = true;
      ctx.scene.add(mesh);
      ctx.pickables.push(mesh);
    }
  }

  // ===== 계단 아래 마당: 회색·분홍 지그재그 보도블록, 벽돌 화단, 흙무더기 위 나무, 흰 안내 표지 =====
  const paved = (tex: THREE.CanvasTexture, span: number, g: THREE.BufferGeometry, uv = true) => {
    if (uv) for (let i = 0; i < g.attributes.position.count; i++) g.attributes.uv.setXY(i, g.attributes.position.getX(i) / span, -g.attributes.position.getZ(i) / span);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    ctx.scene.add(mesh);
  };
  {
    const zigzag = pattern(256, (c) => {
      c.fillStyle = "#8E8A83";
      c.fillRect(0, 0, 256, 256);
      const tone = ["#B9B5AC", "#AFABA2", "#C2BDB3", "#BFA59B", "#B69C92"];
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 4; i++) {
          c.fillStyle = tone[Math.floor(rand(i * 5 + j * 11 + 2) * tone.length)];
          c.beginPath();
          const [x, y] = [i * 64, j * 32];
          [[1, 7], [16, 1], [32, 7], [48, 1], [63, 7], [63, 30], [48, 24], [32, 30], [16, 24], [1, 30]].forEach(([a, b], k) => (k ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)));
          c.fill();
        }
    });
    paved(zigzag, 1.5, sheet(-4.95, 1.75, 4.6, 10.2, 0.035, 0.6));
    // 다솜길로 오르는 벽돌 길과 양쪽 경계석
    const line = new THREE.CatmullRomCurve3(YARD_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const len = line.getLength();
    const ribbon = (o0: number, o1: number, lift: number, u0 = 0) => {
      const n = 70;
      const g = new THREE.PlaneGeometry(1, 1, 4, n);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const row = u0 + ((1 - u0) * Math.floor(i / 5)) / n;
        const [p, d] = [line.getPointAt(row), line.getTangentAt(row)];
        const o = o0 + ((o1 - o0) * (i % 5)) / 4;
        const [x, z] = [p.x - d.z * o, p.z + d.x * o];
        pos.setXYZ(i, x, ground(x, z) + lift, z);
        g.attributes.uv.setXY(i, o / 1.5, (row * len) / 1.5);
      }
      return g;
    };
    // 다솜길 쪽 위 절반은 노란 줄을 그은 벽돌 계단, 그 아래는 회색 보도블록 비탈길 (4269~4274). 단 수는 땅 높이에 맞춘 어림이에요
    const STEPS = 0.44; // 계단이 끝나는 자리(길 전체에서)
    const spot = (u: number, o: number): Pt => {
      const [p, d] = [line.getPointAt(u), line.getTangentAt(u)];
      return [p.x - d.z * o, p.z + d.x * o];
    };
    {
      const h = PATH_HALF + 0.12;
      const level = (u: number) => Math.max(...[-1, 0, 1].map((k) => ground(...spot(u, k * h)))) + 0.12; // 풀빛 바닥(0.09)보다 위
      const [u0, y0, y1] = [0.03, level(0.03), ground(...spot(STEPS, 0)) + 0.16];
      const n = Math.round((y0 - y1) / 0.12);
      const edges = [u0];
      for (let k = 1, u = u0; k < n; k++) {
        while (u < STEPS && level(u) > y0 - ((y0 - y1) * k) / n) u += 0.002;
        edges.push(Math.min(STEPS - (n - k) * 0.012, Math.max(u, edges[k - 1] + 0.014)));
      }
      edges.push(STEPS);
      const slab = (hex: string, a: number, b: number, o0: number, o1: number, low: number, top: number) => {
        const g = new THREE.ExtrudeGeometry(new THREE.Shape([spot(a, o0), spot(b, o0), spot(b, o1), spot(a, o1)].map(([x, z]) => new THREE.Vector2(x, -z))), { depth: top - low, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        g.translate(0, low, 0);
        put(hex, g);
      };
      const tone = ["#9A4B3C", "#8C4236", "#A65645", "#93483C"];
      for (let k = 0; k < n; k++) {
        const [a, b] = [edges[k], edges[k + 1]];
        const y = y0 - ((y0 - y1) * k) / n;
        slab("#B9A79B", a, b, -h, h, y - 0.6, y - 0.012);
        // 한 단에 세로로 놓은 벽돌
        for (let c = 0; c < 12; c++) slab(tone[(k * 5 + c * 3 + Math.floor(rand(k * 12 + c) * 4)) % 4], a + 0.0006, b - 0.0006, -h + (2 * h * c) / 12 + 0.012, -h + (2 * h * (c + 1)) / 12 - 0.012, y - 0.05, y);
        // 단 끝의 노란 줄은 군데군데 닳았어요
        for (const [o0, o1] of k % 3 === 1 ? [[-h + 0.02, -0.2]] : k % 3 === 2 ? [[0.1, h - 0.02]] : [[-h + 0.02, h - 0.02]]) slab("#D9B23A", b - 0.0045, b, o0, o1, y - 0.06, y + 0.006);
        ctx.flats.push({ poly: [spot(a, -h), spot(b, -h), spot(b, h), spot(a, h)], y, step: true });
      }
      // 계단 양옆 산울타리
      const m = 22;
      for (const s of [-1, 1])
        for (let k = 0; k < m; k++) {
          const [a, b] = [0.06 + ((STEPS - 0.08) * k) / m, 0.06 + ((STEPS - 0.08) * (k + 1)) / m];
          if (s > 0 && (k % 9 === 8 || b > STEPS - 0.05)) continue; // 두 길이 갈라지는 쪽은 트여 있어요
          const [x, z] = spot((a + b) / 2, s * (h + 0.3));
          const y = ground(x, z);
          slab(["#5F7F45", "#6F8648", "#577540"][(k + (s > 0 ? 1 : 0)) % 3], a, b + 0.002, s * (h + 0.1), s * (h + 0.55), y - 0.3, y + 0.62 + rand(k * 3 + s) * 0.1);
          ctx.props.push([spot(a, s * (h + 0.1)), spot(b, s * (h + 0.1)), spot(b, s * (h + 0.55)), spot(a, s * (h + 0.55))]);
        }
      const [lx, lz] = spot(0.25, 0);
      ctx.label("니콜스관 동쪽 벽돌 계단 · 휠체어 진입 불가", new THREE.Vector3(lx, ground(lx, lz) + 1.9, lz));
      // 길을 따라 선 검은 낮은 등
      for (const [u, o] of [[0.3, 1.65], [STEPS + 0.02, -1.5], [0.66, -1.5], [0.8, -1.5]]) {
        const [x, z] = spot(u, o);
        const y = ground(x, z);
        cube("#24272A", x, y - 0.1, z, 0.12, 0.6, 0.12);
        cube("#EDEBE2", x, y + 0.5, z, 0.1, 0.06, 0.1);
        cube("#24272A", x, y + 0.56, z, 0.13, 0.06, 0.13);
        ctx.post(x, z, 0.3);
      }
    }
    // 두 번째 길: 계단 끝에서 곧장 니콜스관 벽 쪽으로 이어지는 낮은 벽돌 단. 노란 줄은 오른쪽 절반에만 있어요 (4270)
    const fork = line.getPointAt(STEPS);
    {
      const start = spot(STEPS - 0.035, 0);
      const way = new THREE.CatmullRomCurve3([start, ...PILOTI.way].map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const long = way.getLength();
      const at = (s: number, o: number): Pt => {
        const u = Math.min(1, Math.max(0, s / long));
        const [p, d] = [way.getPointAt(u), way.getTangentAt(u)];
        return [p.x - d.z * o, p.z + d.x * o];
      };
      const h = PILOTI.half;
      const n = 10;
      const from = 0.75; // 앞 계단의 마지막 단 밑에서 시작해요
      const y0 = ground(...start) + 0.12;
      const end = ground(...at(long, 0)) + 0.1;
      const edges = Array.from({ length: n + 1 }, (_, k) => from + ((long - from) * k) / n);
      // 땅이 단을 뚫고 올라오지 않게 뒤에서부터 높이를 정해요
      const ys: number[] = [];
      for (let k = n - 1; k >= 0; k--) {
        const peak = Math.max(...[edges[k], (edges[k] + edges[k + 1]) / 2, edges[k + 1]].flatMap((s) => [-h, 0, h].map((o) => ground(...at(s, o))))) + 0.1;
        ys[k] = Math.max(peak, k === n - 1 ? end : ys[k + 1]);
      }
      const tone = ["#9A4B3C", "#8C4236", "#A65645", "#93483C"];
      const piece = (hex: string, a: number, b: number, o0: number, o1: number, low: number, top: number) => kit.plate(hex, [at(a, o0), at(b, o0), at(b, o1), at(a, o1)], low, top);
      for (let k = 0; k < n; k++) {
        const [a, b] = [edges[k], edges[k + 1]];
        const y = k === 0 ? Math.min(ys[0], Math.max(y0, ys[1])) : ys[k];
        piece("#B9A79B", a, b, -h, h, y - 0.6, y - 0.012);
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 9; c++) piece(tone[(k * 5 + c * 3 + r + Math.floor(rand(k * 12 + c + r * 40) * 4)) % 4], a + ((b - a) * r) / 3 + 0.012, a + ((b - a) * (r + 1)) / 3 - 0.012, -h + (2 * h * c) / 9 + 0.01, -h + (2 * h * (c + 1)) / 9 - 0.01, y - 0.05, y);
        if (k > 2) piece("#D9B23A", b - 0.06, b, 0.05, h - 0.02, y - 0.06, y + 0.006);
        ctx.flats.push({ poly: [at(a, -h), at(b, -h), at(b, h), at(a, h)], y: () => y, step: true });
      }

      // 필로티 통로: 흰 기둥과 보, 어두운 안쪽, 오른쪽 붉은 벽, 안에 놓인 긴 의자
      const f = kit.frame([-10.1, -9.93], [-9.24, 2.7], [1, 0]);
      const u = f.u(-9.6, PILOTI.z);
      const y = end - 0.08;
      const high = 1.95;
      kit.box(f, "#2B2422", u, y - 0.3, 0.03, 2.7, high + 0.3, 0.06);
      kit.box(f, "#4A1F1C", u - 0.75, y, 0.07, 1.1, high, 0.03); // 안쪽 벽돌 벽
      kit.box(f, "#1D1A1A", u + 0.35, y, 0.075, 0.75, high - 0.15, 0.03);
      kit.box(f, "#A3262C", u + 1.03, y, 0.12, 0.5, high, 0.14); // 붉은 벽
      for (const k of [-1.45, 1.42]) kit.box(f, "#EDEBE4", u + k, y - 0.4, 0.17, 0.3, high + 0.4, 0.34);
      kit.box(f, "#EDEBE4", u, y + high, 0.17, 3.2, 0.5, 0.34);
      kit.box(f, "#A9A69D", u, y - 0.3, 0.2, 2.6, 0.32, 0.4);
      kit.box(f, "#2F2B2C", u - 0.72, y, 0.24, 0.85, 0.24, 0.26);
      kit.box(f, "#3A3536", u - 0.72, y + 0.2, 0.14, 0.85, 0.32, 0.08);
      ctx.label("니콜스관 벽 아래 통로로 내려가는 길", new THREE.Vector3(...([at(long * 0.7, 0)].map(([x, z]) => [x, ground(x, z) + 1.7, z])[0] as [number, number, number])));
    }
    const grayBlock = pattern(256, (c) => {
      c.fillStyle = "#6E6A62";
      c.fillRect(0, 0, 256, 256);
      const tone = ["#8F8A80", "#99948A", "#87827A", "#948C80"];
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 4; i++) {
          c.fillStyle = tone[Math.floor(rand(i * 3 + j * 17 + 5) * tone.length)];
          c.beginPath();
          const [x, y] = [i * 64, j * 32];
          [[2, 8], [16, 2], [32, 8], [48, 2], [62, 8], [62, 29], [48, 23], [32, 29], [16, 23], [2, 29]].forEach(([a, b], k) => (k ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)));
          c.fill();
        }
    });
    paved(grayBlock, 1, ribbon(-PATH_HALF, PATH_HALF, 0.13, STEPS), false);
    // 길을 가로지르는 배수구 턱의 노란 줄 (4274)
    {
      const g = new THREE.PlaneGeometry(1, 1, 6, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const [x, z] = spot(0.86 + (i > 6 ? 0.006 : 0), ((i % 7) / 6 - 0.5) * 2 * PATH_HALF);
        pos.setXYZ(i, x, ground(x, z) + 0.15, z);
      }
      g.computeVertexNormals();
      const line = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#D9B23A", side: THREE.DoubleSide }));
      ctx.scene.add(line);
    }
    const curb = new THREE.MeshStandardMaterial({ color: "#CFCBC1", roughness: 0.95, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const g = ribbon(s * PATH_HALF, s * (PATH_HALF + 0.12), 0.16, STEPS);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, curb);
      mesh.receiveShadow = true;
      ctx.scene.add(mesh);
    }
    // 길과 니콜스관 사이 떨기나무 화단과 길 양쪽 나무 (4026, 자리는 어림)
    for (let k = 0; k < 13; k++) {
      const u = STEPS + 0.05 + (k / 12) * 0.43;
      const [p, d] = [line.getPointAt(u), line.getTangentAt(u)];
      const o = PATH_HALF + 0.5 + rand(k * 3) * 0.2;
      const [x, z] = [p.x - d.z * o, p.z + d.x * o];
      if (Math.hypot(x - fork.x, z - fork.z) < 2.1) continue; // 갈림길
      const g = new THREE.IcosahedronGeometry(0.3 + rand(k * 7) * 0.12, 0);
      g.scale(1.1, 0.8, 1);
      g.translate(x, ground(x, z) + 0.2, z);
      put(["#5F7F45", "#6F8648", "#577540"][k % 3], g);
      ctx.post(x, z, 0.4);
    }
    for (const [x, z, s] of [[-7.4, -4.6, 1], [-6.1, -0.4, 1.1], [-4.6, 2.2, 0.9], [-1.6, -5.2, 0.9], [1.2, -0.6, 1]]) {
      const y = ground(x, z);
      const trunk = new THREE.CylinderGeometry(0.08 * s, 0.13 * s, 1.9 * s, 7);
      trunk.translate(x, y + 0.8 * s, z);
      put("#6B5443", trunk);
      for (const [ox, oy, oz, q] of [[0, 2.3, 0, 0.75], [0.4, 1.95, 0.2, 0.5], [-0.38, 2, -0.2, 0.52]]) {
        const g = new THREE.IcosahedronGeometry(q * s, 0);
        g.translate(x + ox * s, y + oy * s, z + oz * s);
        put(oy > 2.1 ? "#8FAE6A" : "#7F9F5E", g);
      }
      ctx.post(x, z, 0.35);
    }
    // 니콜스관 벽 앞 벽돌 화단
    const y = ground(-4.8, 8.6);
    cube("#A9553F", -4.72, y - 0.1, 8.75, 0.66, 0.32, 1.7);
    cube("#6E5238", -4.76, y + 0.2, 8.75, 0.5, 0.04, 1.5);
    for (const z of [8.2, 8.75, 9.3]) {
      const g = new THREE.IcosahedronGeometry(0.34, 0);
      g.scale(0.85, 1.1, 1);
      g.translate(-4.76, y + 0.5, z);
      put(z === 8.75 ? "#6F8648" : "#5F7F45", g);
    }
    block(-5.1, -4.39, 7.9, 9.6);
    // 흙무더기 위 키 큰 나무
    const [mx, mz] = [2.2, 9.3];
    const my = ground(mx, mz);
    const mound = new THREE.SphereGeometry(0.95, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    mound.scale(1.25, 0.3, 0.85);
    mound.translate(mx, my + 0.02, mz);
    put("#9A7F60", mound);
    const trunk = new THREE.CylinderGeometry(0.1, 0.16, 2.6, 7);
    trunk.translate(mx, my + 1.4, mz);
    put("#6B5443", trunk);
    for (const [ox, oy, oz, r] of [[0, 3.1, 0, 0.85], [0.5, 2.6, 0.2, 0.55], [-0.45, 2.7, -0.2, 0.6]]) {
      const g = new THREE.IcosahedronGeometry(r, 0);
      g.translate(mx + ox, my + oy, mz + oz);
      put(oy > 3 ? "#8FAE6A" : "#7F9F5E", g);
    }
    ctx.post(mx, mz, 1.15);
    const [sx, sz] = [0.9, 10];
    cube("#B9BFC4", sx, my, sz, 0.05, 0.7, 0.05);
    cube("#F2F1EA", sx, my + 0.62, sz, 0.5, 0.3, 0.05);
    ctx.post(sx, sz, 0.3);
  }

  // ===== 성모동산: 흙바닥과 낙엽, 푸른 판석길, 볏짚을 두른 소나무, 말뚝과 밧줄 =====
  {
    // 흙바닥은 겨울에 잔디처럼 눈으로 덮여요
    const patch = (hex: string, x: number, z: number, rx: number, rz: number, lift: number, seed: number) => {
      const g = new THREE.RingGeometry(0.001, 1, 28, 10);
      g.rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const a = Math.atan2(pos.getZ(i), pos.getX(i));
        const k = 1 + 0.14 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 2.3);
        const [px, pz] = [x + pos.getX(i) * rx * k, z + pos.getZ(i) * rz * k];
        pos.setXYZ(i, px, ground(px, pz) + lift, pz);
      }
      g.computeVertexNormals();
      const dirt = new THREE.Mesh(g, markSnow(new THREE.MeshStandardMaterial({ color: hex, roughness: 1, side: THREE.DoubleSide }), SNOW_SOIL));
      dirt.receiveShadow = true;
      ctx.scene.add(dirt);
    };
    patch("#A8895F", 17.4, 5.6, 3.6, 5.2, 0.05, 1);
    patch("#B9A586", 17.2, 1.2, 2.6, 2.2, 0.065, 2.2);
    patch("#A67F55", 21.2, 8, 2.6, 3, 0.06, 3.1);
    patch("#B9A586", 13.4, 6.2, 2.4, 1.6, 0.06, 4.4);
    patch("#A8895F", 20.4, 10.8, 2.5, 3, 0.055, 5.2);

    const stones = pattern(256, (c) => {
      c.fillStyle = "#B7A68A";
      c.fillRect(0, 0, 256, 256);
      const tone = ["#6F7F8A", "#7C8A93", "#657580", "#87929A"];
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 5; i++) {
          const n = i * 7 + j * 13;
          const [cx, cy] = [i * 51 + 26 + (j % 2) * 18 - 9, j * 51 + 26];
          c.fillStyle = tone[n % 4];
          c.beginPath();
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + rand(n) * 2;
            const r = 20 + rand(n * 3 + k) * 8;
            const [x, y] = [cx + Math.cos(a) * r * 1.1, cy + Math.sin(a) * r * 0.9];
            if (k) c.lineTo(x, y);
            else c.moveTo(x, y);
          }
          c.fill();
        }
    });
    const line = new THREE.CatmullRomCurve3(STONE_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    line.arcLengthDivisions = 400;
    const total = line.getLength();
    // 들머리에서 s만큼 간 자리에서 옆으로 off만큼 떨어진 점
    const at = (s: number, off: number): Pt => {
      const u = Math.min(1, Math.max(0, s / total));
      const [p, d] = [line.getPointAt(u), line.getTangentAt(u)];
      return [p.x - d.z * off, p.z + d.x * off];
    };
    const stairLevel = (s: number) => Math.max(...[-1, 0, 1].map((k) => ground(...at(s, k * HILL_STAIRS.half)))) + 0.08;
    // 평평한 양 끝은 판석길. 계단과 만나는 쪽은 계단 높이에 맞춰 옆 기울기를 펴요
    for (const [s0, s1, end] of [[0, HILL_STAIRS.from, HILL_STAIRS.from], [HILL_STAIRS.to, total, HILL_STAIRS.to]]) {
      const flat = stairLevel(end);
      const surface = (s: number, x: number, z: number, lift: number) => {
        const k = Math.max(0, 1 - Math.abs(s - end) / 2.2);
        return ground(x, z) + lift + (flat - ground(x, z) - lift) * k * k * (3 - 2 * k);
      };
      const n = Math.ceil((s1 - s0) / 0.3);
      const g = new THREE.PlaneGeometry(1, 1, 6, n);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const s = s0 + ((s1 - s0) * Math.floor(i / 7)) / n;
        const c = i % 7;
        const o = (Math.min(4, Math.max(0, c - 1)) / 4 - 0.5) * 2 * HILL_STAIRS.half;
        const [x, z] = at(s, o);
        // 맨 바깥 줄은 옆면이라 땅속까지 내려요
        pos.setXYZ(i, x, c === 0 || c === 6 ? ground(x, z) - 0.05 : surface(s, x, z, 0.11), z);
        g.attributes.uv.setXY(i, (o + (c === 0 ? -0.1 : c === 6 ? 0.1 : 0)) / 1.6, s / 1.6);
      }
      paved(stones, 1, g, false);
      for (let k = 0; k < n; k++) {
        const [a, b] = [s0 + ((s1 - s0) * k) / n, s0 + ((s1 - s0) * (k + 1)) / n];
        if (Math.min(Math.abs(a - end), Math.abs(b - end)) > 2.2) continue;
        const h = HILL_STAIRS.half;
        // 걷는 높이는 땅에서 이어져, 휠체어도 평평한 판석길에는 턱 없이 오르내려요
        // 계단 가까이에서 땅보다 솟은 옆면은 휠체어가 넘지 못하는 턱이에요
        for (const o of [-h, h]) {
          const [x, z] = at((a + b) / 2, o);
          const y = (px: number, pz: number) => surface((a + b) / 2, px, pz, 0);
          const inner = o - Math.sign(o) * 0.2;
          if (y(x, z) - ground(x, z) > 0.05) ctx.flats.push({ poly: [at(a, inner), at(b, inner), at(b, o), at(a, o)], y, step: true });
        }
        ctx.flats.push({ poly: [at(a, -h), at(b, -h), at(b, h), at(a, h)], y: (x, z) => surface((a + b) / 2, x, z, 0) });
      }
    }
    // 언덕을 내려가는 구간은 낡은 나무 널 계단, 양옆은 나무 말뚝과 밧줄 (4288·4290). 땅이 한 단만큼 낮아질 때마다 한 단씩 내려가요
    {
      const { from, to, half, rise } = HILL_STAIRS;
      const [top, low] = [stairLevel(from), stairLevel(to)];
      const n = Math.round((top - low) / rise);
      const edges = [from];
      for (let k = 1, s = from; k < n; k++) {
        while (s < to && stairLevel(s) > top - ((top - low) * k) / n) s += 0.02;
        edges.push(Math.max(s, edges[k - 1] + 0.2));
      }
      edges.push(to);
      const slab = (hex: string, poly: Pt[], y0: number, y1: number) => {
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        g.translate(0, y0, 0);
        put(hex, g);
      };
      const strip = (s0: number, s1: number, a: number, b: number): Pt[] => [at(s0, a), at((s0 + s1) / 2, a), at(s1, a), at(s1, b), at((s0 + s1) / 2, b), at(s0, b)];
      const tone = ["#7D7160", "#8B7E6B", "#6F6454", "#948873"];
      for (let k = 0; k < n; k++) {
        const [s0, s1] = [edges[k], edges[k + 1]];
        const y = top - ((top - low) * k) / n;
        slab("#4E463B", strip(s0, s1, -half + 0.02, half - 0.02), y - 0.7, y - 0.02);
        // 한 단은 가로로 놓은 널 두세 장. 아래쪽 절반은 단 끝 널에 노란 칠이 남아 있어요
        const m = s1 - s0 > 0.42 ? 3 : 2;
        for (let c = 0; c < m; c++) {
          const [a, b] = [s0 + ((s1 - s0) * c) / m, s0 + ((s1 - s0) * (c + 1)) / m];
          const last = c === m - 1;
          const skew = (rand(k * 5 + c) - 0.5) * 0.06;
          slab(last && k > n * 0.4 ? (k % 3 ? "#C2A446" : "#B39A50") : tone[(k * 3 + c * 2 + (k % 3)) % 4], strip(a + 0.008, b + (last ? 0.03 : -0.008), -half + skew, half + skew), y - 0.075, y);
        }
        ctx.flats.push({ poly: strip(s0, s1, -half, half), y, step: true });
      }
      // 말뚝과 늘어진 밧줄
      const spans = 10;
      for (const o of [-1, 1]) {
        const tip = (k: number): [number, number, number] => {
          const s = from + 0.1 + ((to - from - 0.2) * k) / spans;
          const [x, z] = at(s, o * (half + 0.1));
          return [x, Math.max(ground(x, z), top - ((top - low) * edges.filter((e) => e <= s).length - 1) / n), z];
        };
        for (let k = 0; k <= spans; k++) {
          const [x, y, z] = tip(k);
          cube(k % 2 ? "#5B4A39" : "#51422F", x, y - 0.4, z, 0.13, 0.98, 0.13);
          if (k === spans) break;
          const q = tip(k + 1);
          const [a, b] = [new THREE.Vector3(x, y + 0.47, z), new THREE.Vector3(q[0], q[1] + 0.47, q[2])];
          put("#CFCBBD", new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY((a.y + b.y) / 2 - 0.24), b), 8, 0.022, 5));
          const [s0, s1] = [from + 0.1 + ((to - from - 0.2) * k) / spans, from + 0.1 + ((to - from - 0.2) * (k + 1)) / spans];
          ctx.props.push(strip(s0, s1, o * (half + 0.06), o * (half + 0.14)));
        }
      }
      // 길 옆 갓등 (4286·4290)
      for (const [s, o] of [[3.4, 1.5], [12.4, 1.45]]) {
        const [x, z] = at(s, o);
        const y = ground(x, z);
        cube("#8D9192", x, y - 0.1, z, 0.08, 2.5, 0.08);
        const cup = new THREE.CylinderGeometry(0.13, 0.08, 0.26, 8);
        cup.translate(x, y + 2.5, z);
        put("#F2EFD8", cup);
        const hat = new THREE.CylinderGeometry(0.1, 0.34, 0.08, 12);
        hat.translate(x, y + 2.67, z);
        put("#8D9192", hat);
        ctx.post(x, z, 0.33);
      }
      const [lx, lz] = at((from + to) / 2, 0);
      ctx.label("성모동산 나무 계단", new THREE.Vector3(lx, ground(lx, lz) + 1.6, lz));
    }

    const pine = (x: number, z: number, s: number, k: number) => {
      const y = ground(x, z);
      const lean = (rand(k * 7) - 0.5) * 0.24;
      const h = 2.9 * s;
      const trunk = new THREE.CylinderGeometry(0.07 * s, 0.13 * s, h + 0.4, 7);
      trunk.translate(0, h / 2 - 0.2, 0);
      trunk.rotateZ(lean);
      trunk.translate(x, y, z);
      put("#8A5B42", trunk);
      const wrap = new THREE.CylinderGeometry(0.145 * s, 0.15 * s, 0.3, 9);
      wrap.translate(0, 0.85, 0);
      wrap.rotateZ(lean);
      wrap.translate(x, y, z);
      put("#D9BE7C", wrap);
      for (const [ox, oy, oz, r] of [[0, 1, 0, 0.95], [0.55, 0.8, 0.25, 0.7], [-0.5, 0.84, -0.3, 0.72], [0.1, 1.17, -0.1, 0.62]]) {
        const hex = ["#4F7A4A", "#5C8650", "#456E44"][(k + Math.round(oy * 9)) % 3];
        ctx.needles.push({ at: [x - Math.sin(lean) * h * oy + ox * s, y + h * oy, z + oz * s], r: r * s * 1.15, ry: r * s * 0.5, yaw: k + ox, hex, tree: 1000 + k });
      }
      ctx.post(x, z, 0.42);
    };
    ([[22.6, 5, 1], [23.4, 7.4, 1.1], [23.9, 9.9, 0.95], [21.9, 2.6, 0.9], [19.2, 15.3, 1.1], [22.3, 15.4, 1.05]] as [number, number, number][]).forEach(([x, z, s], k) => pine(x, z, s, k));

    // 성모상 (사진 4014): 둥근 후광, 가슴의 성심, 앞으로 모은 두 손, 곧게 떨어지는 옷자락. 낮은 흙 둔덕 위에서 들머리 쪽을 봐요
    {
      const [mx, mz] = MARY_STATUE;
      const gy = ground(mx, mz);
      const mound = new THREE.SphereGeometry(1.9, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2);
      mound.scale(1, 0.2, 1);
      mound.translate(mx, gy - 0.02, mz);
      put("#A8895F", mound);
      const stone = "#F6F5F0";
      const shade = "#D6D4CC";
      const [white, pale] = [stone, shade].map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.32, roughness: 0.85, flatShading: true }));
      const yaw = Math.atan2(STONE_PATH[1][0] - mx, STONE_PATH[1][1] - mz); // 앞 = +z
      const add = (hex: string, g: THREE.BufferGeometry, x: number, y: number, z: number) => {
        g.translate(x, y, z);
        g.rotateY(yaw);
        g.translate(mx, gy + 0.3, mz);
        if (hex !== stone && hex !== shade) return put(hex, g);
        const flat = g.index ? g.toNonIndexed() : g;
        flat.computeVertexNormals();
        // 나무 그늘에서도 흰 돌로 보이게 살짝 밝혀요
        const mesh = new THREE.Mesh(flat, hex === stone ? white : pale);
        mesh.castShadow = true;
        ctx.scene.add(mesh);
      };
      add("#BDB9AF", new THREE.BoxGeometry(0.62, 0.3, 0.5), 0, 0.12, 0);
      const robe = new THREE.LatheGeometry([[0.001, 0], [0.27, 0], [0.265, 0.5], [0.25, 0.9], [0.22, 1.12], [0.12, 1.24], [0.001, 1.26]].map(([r, h]) => new THREE.Vector2(r, h)), 14);
      robe.scale(1, 1, 0.72);
      add(stone, robe, 0, 0.27, 0);
      for (const s of [-1, 1]) {
        add(shade, new THREE.BoxGeometry(0.05, 0.98, 0.2), s * 0.26, 0.86, -0.02); // 망토 자락
        const arm = new THREE.BoxGeometry(0.09, 0.3, 0.1);
        arm.rotateZ(s * 0.75);
        add(shade, arm, s * 0.13, 1.06, 0.2);
      }
      add(stone, new THREE.BoxGeometry(0.22, 0.06, 0.12), 0, 0.95, 0.24);
      const heart = new THREE.IcosahedronGeometry(0.06, 0);
      add(shade, heart, 0, 1.3, 0.18);
      const halo = new THREE.CylinderGeometry(0.235, 0.235, 0.05, 22);
      halo.rotateX(Math.PI / 2);
      add(shade, halo, 0, 1.68, -0.05);
      const rim = new THREE.TorusGeometry(0.225, 0.025, 6, 22);
      add(stone, rim, 0, 1.68, -0.02);
      const head = new THREE.IcosahedronGeometry(0.125, 1);
      head.scale(0.88, 1.12, 0.95);
      add(stone, head, 0, 1.63, 0.06);
      // 발치를 두른 관목
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2;
        const b = new THREE.IcosahedronGeometry(0.3 + rand(k * 5) * 0.08, 0);
        b.scale(1.2, 0.8, 1);
        add(["#5F7F45", "#6F8648", "#577540"][k % 3], b, Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.72);
      }
      ctx.post(mx, mz, 1.95);
      ctx.label("성모상", new THREE.Vector3(mx, gy + 2.9, mz));
    }

    // 진리의길 가장자리의 흰 말뚝과 밧줄
    const fence: Pt[] = [[21, 0.7], [22.7, 3.4], [25.1, 7.2], [27.1, 10.6]];
    for (let i = 0; i + 1 < fence.length; i++) {
      const [a, b] = [fence[i], fence[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = Math.round(len / 0.9);
      const q = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m];
      for (let k = 0; k < m; k++) {
        const [p0, p1] = [q(k), q(k + 1)];
        cube("#EDEAE0", p0[0], ground(...p0) - 0.1, p0[1], 0.07, 0.62, 0.07);
        const [y0, y1] = [ground(...p0) + 0.42, ground(...p1) + 0.42];
        const rope = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(p0[0], y0, p0[1]), new THREE.Vector3((p0[0] + p1[0]) / 2, (y0 + y1) / 2 - 0.12, (p0[1] + p1[1]) / 2), new THREE.Vector3(p1[0], y1, p1[1])), 5, 0.02, 4);
        put("#D8CFB6", rope);
      }
      const [nx, nz] = [(-(b[1] - a[1]) / len) * 0.04, ((b[0] - a[0]) / len) * 0.04];
      ctx.props.push([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]]);
    }
  }

  // ===== 다솜길 아래 숲 비탈(니콜스관 동쪽): 바닥 그림이 비어 있어 풀빛으로 덮어요 =====
  {
    const edge: Pt[] = [[-11.2, -10.1], [-5.5, -10.1], [-4.6, -9.85], [-2.75, -8.55], [-0.75, -5.75], [1.05, -3.95], [2, -3.2], [2.2, 4.4], [-11.2, 4.4]];
    const hit = (x: number, z: number) => edge.reduce((k, [ax, az], i) => {
      const [bx, bz] = edge[(i + 1) % edge.length];
      return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !k : k;
    }, false);
    const v: number[] = [];
    const c = 0.25;
    for (let x = -11.25; x < 2.3; x += c)
      for (let z = -10.25; z < 4.6; z += c) {
        if (!hit(x + c / 2, z + c / 2)) continue;
        const p = ([[x, z], [x, z + c], [x + c, z + c], [x, z], [x + c, z + c], [x + c, z]] as Pt[]).flatMap(([a, b]) => [a, ground(a, b) + 0.09, b]);
        v.push(...p);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    put("#79AC6C", g);
  }

  // ===== 다솜길: 횡단보도, 길 남쪽 갈색 난간, 공 모양 등 =====
  {
    for (const [x, z0, z1] of [[7.3, -5.9, -4.1], [18.1, -6.6, -4.1], [-5.6, -14.4, -11.9]]) {
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 5) drape("#FFFFFF", x - 0.7, x + 0.7, z - 0.13, z + 0.13, 0.05);
    }
    const rail = (list: Pt[]) => {
      for (let i = 0; i + 1 < list.length; i++) {
        const [a, b] = [list[i], list[i + 1]];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const m = Math.max(1, Math.round(len / 0.8));
        for (let k = 0; k < m; k++) {
          const p0: Pt = [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m];
          const p1: Pt = [a[0] + ((b[0] - a[0]) * (k + 1)) / m, a[1] + ((b[1] - a[1]) * (k + 1)) / m];
          const [y0, y1] = [ground(...p0), ground(...p1)];
          cube("#8C8274", p0[0], y0 - 0.1, p0[1], 0.06, 0.66, 0.06);
          if (k === m - 1 && i === list.length - 2) cube("#8C8274", p1[0], y1 - 0.1, p1[1], 0.06, 0.66, 0.06);
          // 맨 위 손잡이만 나뭇빛이고 나머지는 회갈색 (4282·4283)
          for (const h of [0.14, 0.27, 0.4, 0.55]) {
            const w = h > 0.5 ? 0.055 : 0.032;
            const g = new THREE.BoxGeometry(w, w, Math.hypot(p1[0] - p0[0], y1 - y0, p1[1] - p0[1]));
            g.lookAt(new THREE.Vector3(p1[0] - p0[0], y1 - y0, p1[1] - p0[1]));
            g.translate((p0[0] + p1[0]) / 2, (y0 + y1) / 2 + h, (p0[1] + p1[1]) / 2);
            put(h > 0.5 ? "#B97B4E" : "#A0968A", g);
          }
        }
        const [nx, nz] = [(-(b[1] - a[1]) / len) * 0.03, ((b[0] - a[0]) / len) * 0.03];
        ctx.props.push([[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]]);
      }
    };
    // 학생미래인재관 정문 건너편, 벽돌 계단 들머리: 양옆 낮은 벽돌담, 오른쪽 파란 안내 기둥, 왼쪽 태양광 등 (4280)
    {
      for (const [x, w] of [[5.6, 1.2], [8.85, 0.9]]) {
        const y = ground(x, -2.75);
        cube("#AC4E38", x, y - 0.4, -2.75, w, 0.95, 0.22);
        cube("#C4664C", x, y + 0.55, -2.75, w + 0.06, 0.06, 0.28);
        block(x - w / 2, x + w / 2, -2.86, -2.64);
      }
      const y = ground(5.9, -2.75);
      cube("#1F4FB0", 5.9, y + 0.5, -2.75, 0.42, 1.05, 0.16);
      cube("#17408F", 5.9, y + 1.55, -2.75, 0.42, 0.04, 0.2);
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) cube("#E6ECF5", 5.9, y + 0.68 + k * 0.12, -2.75 + s * 0.083, 0.26 - (k % 3) * 0.05, 0.025, 0.006);
      const [x, z] = [9.05, -3.15];
      const g = ground(x, z);
      cube("#A7ABAD", x, g - 0.1, z, 0.06, 2.5, 0.06);
      cube("#D8DADA", x, g + 0.35, z - 0.05, 0.24, 0.3, 0.16);
      const panel = new THREE.BoxGeometry(0.62, 0.03, 0.5);
      panel.rotateX(0.75);
      panel.translate(x, g + 2.42, z + 0.05);
      put("#26374F", panel);
      ctx.post(x, z, 0.33);
    }
    rail([[12.4, -3.9], [17.9, -3.9]]);
    rail([[-5.4, -10.3], [-4.6, -10], [-2.7, -8.7], [-0.7, -5.9], [1.1, -4.1], [2, -3.4]]);
    for (const [x, z] of [[11.4, -0.9], [14.2, -0.95], [3.65, -2.5]] as Pt[]) {
      const y = ground(x, z);
      cube("#24272A", x, y - 0.1, z, 0.09, 1.5, 0.09);
      const ball = new THREE.IcosahedronGeometry(0.17, 1);
      ball.translate(x, y + 1.53, z);
      put("#F2F1EA", ball);
      ctx.post(x, z, 0.35);
    }
    // 성모동산 북쪽 끝의 갈색 가로등
    const y = ground(17.6, -3.2);
    cube("#7E4A35", 17.6, y, -3.2, 0.1, 2.5, 0.1);
    cube("#7E4A35", 17.85, y + 2.36, -3.2, 0.5, 0.05, 0.05);
    const ball = new THREE.IcosahedronGeometry(0.18, 1);
    ball.translate(18.06, y + 2.2, -3.2);
    put("#F2F1EA", ball);
    ctx.post(17.6, -3.2, 0.33);
  }
  flush(null);
}
