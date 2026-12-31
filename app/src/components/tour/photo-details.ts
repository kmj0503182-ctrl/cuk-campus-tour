// 2026-12-28에 새로 찍은 사진(3D 투어 제작용 4136~4184)에 나온 곳곳.
// 사진 GPS를 투어 좌표로 옮기고, 그림자와 촬영 시각의 해 방향으로 바라본 쪽을 맞췄어요. 크기와 단 수는 사진 비율로 잡은 어림값이에요.
import * as THREE from "three";
import { SMOKING_YARD } from "../../lib/campus-data";
import { DOOR_H, type FacadeKit } from "./facades";

type Pt = [number, number];
export type DetailTools = {
  rect: (x0: number, x1: number, z0: number, z1: number) => Pt[];
  block: (x0: number, x1: number, z0: number, z1: number) => void;
  sheet: (x0: number, x1: number, z0: number, z1: number, lift: number | ((x: number, z: number) => number), cell?: number) => THREE.BufferGeometry;
  drape: (hex: string, x0: number, x1: number, z0: number, z1: number, lift?: number) => void;
  pattern: (size: number, draw: (c: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
  rand: (n: number) => number;
  bush: (x: number, z: number, r: number, hex?: string) => void;
};

// 니콜스관 서쪽 벽돌길: 믿음의길에서 돌계단을 올라 다솔길까지 이어져요
const PATH = { x: -38.2, half: 1.35, stair: [8.9, 7.1] as Pt, end: -9.6, lift: 0.5 };
// 밤비노관 3층 출입구 앞 바닥 높이와 진입로
export const BAMBINO = { deck: 9.62, path: [-18.95, -16.95] as Pt };

// 니콜스관 학생생활상담소 쪽 출입구 가운데와 앞마당 반폭 (4254·4255). GPS 두 점의 가운데로 잡은 자리예요
export const COUNSEL = { x: -28.8, half: 1.9 };

// 스동 단상과 흡연구역 사이: 단상 쪽 땅이 한 단 높아요 (4182). edge = 턱이 지는 줄의 z, lift = 원래 땅에서 돋운 높이
// 높이 1.5m는 사용자 확인(2026-12-30)
const BANK = { x: [-3.2, -2.45, 7.5, 9] as const, deep: 4, high: 0.5 };
const bankEdge = (x: number) => (x < 4.2 ? 16.28 + (x - 1.4) * 0.577 : 17.9 + (x - 4.2) * 0.22);
const bankLift = (x: number, z: number) => {
  const ease = (t: number) => {
    const k = Math.min(1, Math.max(0, t));
    return k * k * (3 - 2 * k);
  };
  const [a, b, c, d] = BANK.x;
  return BANK.high * ease((x - a) / (b - a)) * ease((d - x) / (d - c)) * ease((BANK.deep - (bankEdge(x) - z)) / (BANK.deep - 1.2)) * ease(Math.hypot(Math.max(0, x + 0.6), Math.max(0, z - 12.9)) / 0.9); // 끝은 안내판 화단 앞에서 땅과 만나게
};

export function buildPhotoDetails(kit: FacadeKit, t: DetailTools) {
  const { ctx, frame, box, post, solid, door, curtain, sign, cube, put, flush } = kit;
  const { polys, tops, ground, platforms, walkways, floor: F } = ctx;
  const { rect, block, sheet, drape, rand, bush } = t;

  // 두 색 벽돌이 번갈아 깔린 바닥
  const checker = (colors: [string[], string[]], base: string) =>
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: t.pattern(256, (c) => {
        c.fillStyle = base;
        c.fillRect(0, 0, 256, 256);
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++)
            for (let k = 0; k < 4; k++) {
              const list = colors[(i + j) % 2];
              c.fillStyle = list[Math.floor(rand(i * 7 + j * 13 + k * 3) * list.length)];
              if ((i + j) % 2) c.fillRect(i * 64 + 1, j * 64 + k * 16 + 1, 62, 14);
              else c.fillRect(i * 64 + k * 16 + 1, j * 64 + 1, 14, 62);
            }
      }),
    });
  const tiled = (m: THREE.Material, g: THREE.BufferGeometry, span: number) => {
    const { position: pos, uv } = g.attributes;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / span, -pos.getZ(i) / span);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    ctx.scene.add(mesh);
  };
  // 검은 낮은 등
  const bollard = (x: number, z: number, lift = 0) => {
    const y = ground(x, z) + lift;
    cube("#24272A", x, y, z, 0.13, 0.5, 0.13);
    cube("#D9D6C4", x, y + 0.5, z, 0.11, 0.07, 0.11);
    cube("#24272A", x, y + 0.57, z, 0.15, 0.05, 0.15);
    block(x - 0.07, x + 0.07, z - 0.07, z + 0.07);
  };
  const rock = (x: number, z: number, r: number, k: number, lift = 0) => {
    const g = new THREE.DodecahedronGeometry(r, 0);
    g.scale(1.35, 0.85, 1);
    g.translate(x, ground(x, z) + lift + r * 0.35, z);
    put(k % 2 ? "#9C9A92" : "#86857E", g);
  };
  // 파란 틀 게시판
  const notice = (x: number, z: number, yaw: number, w: number, panels: number) => {
    const out: Pt = [Math.sin(yaw), Math.cos(yaw)];
    const f = frame([x - (out[1] * w) / 2, z + (out[0] * w) / 2], [x + (out[1] * w) / 2, z - (out[0] * w) / 2], out);
    const y = ground(x, z);
    const pw = w / panels;
    for (let k = 0; k <= panels; k++) box(f, "#2450B8", pw * k, y - 0.1, 0, 0.1, 1.2, 0.12);
    box(f, "#2450B8", w / 2, y + 0.36, 0, w, 0.76, 0.08);
    box(f, "#2450B8", w / 2, y + 1.1, 0.03, w + 0.2, 0.1, 0.26);
    for (let k = 0; k < panels; k++) box(f, "#DAD9D2", pw * (k + 0.5), y + 0.44, 0.05, pw - 0.16, 0.6, 0.02);
    solid(f, 0, w, -0.08, 0.1);
  };

  // ===== 니콜스관 서쪽: 돌계단, 두 색 벽돌길, 길 가운데 화단 (4142~4147) =====
  if (polys.nichols) {
    const { x: cx, half, stair: [z0, z1], end, lift: L } = PATH;
    const red = checker([["#A9523F", "#B25C47", "#9E4A39"], ["#5B5250", "#665C59", "#524A49"]], "#7C5A50");
    const [x0, x1] = [cx - half, cx + half];
    const rise = (z: number) => 0.03 + ((L - 0.03) * (z - end)) / (z1 - end);
    tiled(red, sheet(x0, x1, end, z1, (_, z) => rise(z), 0.5), 0.95);
    tiled(red, sheet(-39.9, -36.4, z0, 10.35, 0.05), 0.95);
    tiled(red, sheet(-42, -39.9, 6.9, 10.35, 0.05), 0.95); // 광장 옆 보행로 들머리 (pinewood.ts)
    drape("#7E8385", -42, -36.4, 10.35, 10.6, 0.055); // 배수로 덮개
    for (let x = -41.9; x < -36.5; x += 0.14) drape("#4E5254", x, x + 0.05, 10.39, 10.56, 0.06);
    walkways.push({ pts: [[cx, z0], [cx, z1]], half: half - 0.2, lift: 0.04, liftTo: L, tread: 0.2 });
    walkways.push({ pts: [[cx, z1], [cx, end]], half, lift: L, liftTo: 0.03 });
    const n = Math.round((z0 - z1) / 0.2);
    for (let k = 0; k < n; k++) {
      const z = z0 - (k + 0.5) * 0.2;
      const y = ground(cx, z) + 0.04 + (L - 0.04) * ((k + 0.5) / n);
      cube(k % 2 ? "#B4B1A8" : "#A7A49B", cx, y - 0.5, z, (half - 0.2) * 2, 0.5, 0.21);
      cube("#CBC8BF", cx, y - 0.03, z + 0.09, (half - 0.2) * 2, 0.035, 0.03);
    }
    for (const [z, y] of [[z0 + 0.14, 0.065], [z1 - 0.14, rise(z1 - 0.14) + 0.015]] as Pt[]) put("#E5AE35", sheet(cx - half + 0.2, cx + half - 0.2, z - 0.1, z + 0.1, y));
    // 계단 옆 크림색 벽
    for (const s of [-1, 1]) {
      const x = cx + s * (half - 0.05);
      cube("#DDD5BF", x, ground(x, z0) - 0.2, (z0 + z1) / 2, 0.26, L + 0.42, z0 - z1 + 0.1);
      block(x - 0.13, x + 0.13, z1 - 0.05, z0 + 0.05);
    }
    // 길 가장자리: 서쪽은 화강석 경계와 산울타리, 동쪽은 은색 난간
    for (let z = end; z < z1 - 0.05; z += 0.7) {
      const m = z + 0.35;
      for (const s of [-1, 1]) {
        const x = cx + s * (half + 0.06);
        cube("#B9BBBA", x, ground(x, m) - 0.25, m, 0.13, rise(m) + 0.29, 0.7);
      }
      const hx = x0 - 0.42;
      cube(rand(m) > 0.5 ? "#7A7046" : "#6D7A48", hx, ground(hx, m) - 0.05, m, 0.46, 0.62 + rise(m) + rand(m * 3) * 0.08, 0.71);
      if (m > 1.6) {
        const y = ground(x1, m) + rise(m);
        for (const h of [0.18, 0.36, 0.54]) cube("#B9C0C4", x1 + 0.06, y + h, m, 0.03, 0.03, 0.7);
        cube("#B9C0C4", x1 + 0.06, y - 0.05, z, 0.045, 0.64, 0.045);
      }
    }
    block(x0 - 0.65, x0 - 0.19, end, z1);
    // 가운데 화단: 흙, 나무 세 그루, 검은 낮은 등
    // 자동 길찾기 격자(1칸)가 동쪽 차선으로 지나가게 서쪽으로 조금 치우쳐 두어요
    const bx = cx - 0.25;
    const bed: Pt[] = [];
    for (let k = 0; k < 16; k++) bed.push([bx + Math.cos((k / 16) * Math.PI * 2) * 0.28, -1.6 + Math.sin((k / 16) * Math.PI * 2) * 2.1]);
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(bed.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 0.14, bevelEnabled: false });
    shape.rotateX(-Math.PI / 2);
    const sp = shape.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) + ground(sp.getX(i), sp.getZ(i)) + rise(sp.getZ(i)) - 0.05);
    put("#8B7A5E", shape);
    ctx.props.push(bed);
    // 가지가 높아 그 아래로 걸어 다녀요
    for (const [z, s] of [[-2.9, 0.62], [-1.6, 0.74], [-0.3, 0.6]] as Pt[]) {
      const y = ground(bx, z) + rise(z);
      const trunk = new THREE.CylinderGeometry(0.05, 0.09, 2.6, 6);
      trunk.translate(bx, y + 1.3, z);
      put("#6E5240", trunk);
      ctx.leafy.push([bx, y + 2.9, z, s * 0.85, s * 1.35]);
    }
    for (const z of [-3.3, -2.2, -1, 0.15]) for (const s of [-1, 1]) bollard(bx + s * 0.2, z, rise(z));
    // 니콜스관 벽 앞 화단: 돌과 나무
    drape("#8A9A66", x1 + 0.13, -36.35, -9.4, 8.6);
    for (let k = 0; k < 7; k++) {
      const z = 7.6 - k * 0.75;
      rock(-36.55, z, 0.2 + rand(k) * 0.08, k);
      if (k % 2 === 0) bush(-36.45, z - 0.35, 0.3, k % 4 ? "#7A7046" : "#5F8A4C");
    }
    block(x1 + 0.1, -35.9, 2.4, 8.6);
    // 계단 오른쪽 모퉁이의 큰 바위 (파노라마 4139)
    drape("#8B7F5C", -35.7, -32.9, 9.55, 10.55, 0.045);
    for (let k = 0; k < 6; k++) {
      const x = -35.35 + k * 0.45;
      rock(x, 10.2, 0.3 + rand(k + 3) * 0.1, k);
      if (k > 1) rock(x + 0.15, 9.8, 0.36 + rand(k + 9) * 0.12, k + 1, 0.22);
    }
    for (let x = -35.7; x < -32.95; x += 0.55) cube("#C9CBC9", x + 0.275, ground(x + 0.275, 10.6) - 0.1, 10.6, 0.56, 0.2, 0.1);
    block(-35.75, -32.9, 9.5, 10.65);
    ctx.label("니콜스관 옆 돌계단 · 휠체어 진입 불가", new THREE.Vector3(cx, ground(cx, 8) + 1.9, 8));
    // 안드레아관 앞 모퉁이: 흰 연석, 큰 바위, 키 작은 소나무 (파노라마 4139)
    if (polys.andrea) {
      const [g0, g1] = [-37.1, -33.2]; // 서쪽 끝은 출입구 앞 계단의 벽돌 옆벽(andrea.ts)과 만나요
      drape("#A08A58", g0, g1, 13.5, 14.4, 0.05);
      for (let x = g0; x < g1 - 0.01; x += 0.6) {
        cube("#DADBD8", x + 0.3, ground(x + 0.3, 13.45) - 0.1, 13.45, 0.61, 0.22, 0.1);
        rock(x + 0.3, 13.8, 0.27 + rand(x) * 0.09, Math.round(x * 5));
      }
      cube("#DADBD8", g0, ground(g0, 13.95) - 0.1, 13.95, 0.1, 0.22, 1);
      for (const [x, s] of [[-36.5, 0.62], [-35.6, 0.75], [-34.2, 0.66]] as Pt[]) {
        const y = ground(x, 14.15);
        const trunk = new THREE.CylinderGeometry(0.05, 0.09, 1.1 * s, 6);
        trunk.rotateZ(0.18);
        trunk.translate(x, y + 0.5 * s, 14.15);
        put("#A9764F", trunk);
        for (const [ox, oy, r] of [[-0.1, 1.2, 0.62], [0.4, 1, 0.4], [-0.5, 0.95, 0.38]]) {
          ctx.needles.push({ at: [x + ox * s, y + oy * s + 0.1, 14.15], r: r * s * 1.1, ry: r * s * 0.55, yaw: x + ox, hex: ox > 0 ? "#6E8A45" : "#5D7D42", tree: 1200 + Math.round(-x) });
        }
      }
      block(g0 - 0.05, g1, 13.4, 14.4);
    }
    flush(null);

    // 믿음의길 뒤편 마당 쪽 문: 흰 틀에 얇은 차양 (4184)
    const e = frame([-5.2, 9.6], [-5.6, 4.72], [1, 0]);
    const eu = e.u(-5.35, 6.7);
    const [ex, ez] = e.world(eu, 0.3);
    const ey = ground(ex, ez);
    box(e, "#F0EFEA", eu, ey - 0.1, 0.03, 1.5, F * 2, 0.12);
    door(e, eu, ey, 0.1, 0.86, 2, "#8E959A");
    box(e, "#E9E8E2", eu, ey + DOOR_H + 0.1, 0.35, 1.4, 0.07, 0.7);
    flush("nichols");
  }

  // ===== 다솔길 오르막 보도: 갈색 벽돌, 나무 난간 기둥, 낮은 등 (4150~4152) =====
  if (polys.dasol && polys.virtus) {
    const [x0, x1] = [-34.5, -19.4];
    const [z0, z1] = [-13.55, -12.53]; // 폭은 처음의 1.7배 (2026-12-29 사용자 요청)
    tiled(checker([["#9C7F5C", "#A68863", "#93775A"], ["#6E5248", "#795A4E", "#654B43"]], "#83694F"), sheet(x0, x1, z0, z1, 0.05, 0.4), 0.8);
    for (let x = x0; x < x1 - 0.01; x += 0.755) {
      for (const z of [z0 - 0.05, z1 + 0.05]) {
        const [a, b] = [ground(x, z), ground(x + 0.755, z)];
        const curb = new THREE.BoxGeometry(Math.hypot(0.755, b - a) + 0.02, 0.16, 0.1);
        curb.rotateZ(Math.atan2(b - a, 0.755));
        curb.translate(x + 0.3775, (a + b) / 2, z);
        put("#B9BBBA", curb);
      }
    }
    for (let x = x0 + 0.3; x < x1; x += 1.05) {
      const y = ground(x, z0 - 0.09);
      cube("#7A5734", x, y, z0 - 0.09, 0.1, 0.5, 0.1);
      cube("#2E2A26", x, y + 0.5, z0 - 0.09, 0.11, 0.05, 0.11);
      if (x + 1.05 > x1) continue;
      const y2 = ground(x + 1.05, z0 - 0.09);
      const rail = new THREE.BoxGeometry(Math.hypot(1.05, y2 - y), 0.05, 0.05);
      rail.rotateZ(Math.atan2(y2 - y, 1.05));
      rail.translate(x + 0.525, (y + y2) / 2 + 0.36, z0 - 0.09);
      put("#8E6A42", rail);
    }
    block(x0 + 0.2, x1 - 0.2, z0 - 0.13, z0 - 0.05);
    for (const x of [-32.6, -28.4, -24.2, -20.6]) bollard(x, z1 - 0.12); // 보도 바로 옆은 골목 옹벽이에요
    flush(null);
  }

  // ===== 밤비노관 3층 출입구 (4154): 콘크리트 기둥벽, 평평한 지붕과 옥상 난간, 남색 벽을 따라 내려오는 옥상 계단, 아래층으로 가는 계단 =====
  // 건물 벽(o = 0) 안쪽은 보이지 않으니 모두 바깥(o > 0)에 만들어요. 크기는 사진 비율로 잡은 어림값이에요
  if (polys.bambino) {
    const D = BAMBINO.deck;
    const f = frame([-17, -7.3], [-19.6, -9.5], [0.65, -0.76]);
    const T = tops.bambino;
    const y0 = ground(-18, -8.6) - 0.3;
    const [px0, px1] = BAMBINO.path;
    const [WHITE, RAW, NAVY, BLACK] = ["#EFEEE8", "#A8A397", "#1E3272", "#26292C"];
    const NU = [1.6, 2.75] as const; // 남색 벽의 왼쪽·오른쪽 끝
    const OUT = 0.24; // 남색 벽이 튀어나온 만큼(지붕 끝선을 가려요)
    const WELL = { u: 1.9, o: 0.58 }; // 아래층 계단이 시작하는 자리와 폭
    // 옆에서 본 모양(u, 높이)을 o0~o1 두께로 세운 덩어리
    const slab = (hex: string, pts: Pt[], o0: number, o1: number) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y))), { depth: o1 - o0, bevelEnabled: false });
      g.translate(0, 0, o0);
      put(hex, g, f.m);
    };
    // 오른쪽으로 내려가는 계단: 위는 단, 아래는 비스듬한 한 덩어리
    const flight = (hex: string, u0: number, u1: number, ya: number, yb: number, n: number, o0: number, o1: number) => {
      const [run, drop] = [(u1 - u0) / n, (ya - yb) / n];
      const pts: Pt[] = [[u0, ya]];
      for (let k = 0; k < n; k++) pts.push([u0 + run * k, ya - drop * (k + 1)], [u0 + run * (k + 1), ya - drop * (k + 1)]);
      slab(hex, [...pts, [u1, yb - 0.14], [u0, ya - 0.2]], o0, o1);
    };
    // 검은 난간: 굵은 손잡이와 가는 가로줄 네 개. 높이가 다르면 비스듬히 이어요
    const rail = (a: Pt, b: Pt, ya = D, yb = ya) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], 0, a[1]);
      const bar = (h: number, t: number) => {
        const g = new THREE.BoxGeometry(Math.hypot(len, yb - ya), t, t);
        g.rotateZ(Math.atan2(yb - ya, len));
        g.translate(len / 2, (ya + yb) / 2 + h, 0);
        put(BLACK, g, at);
      };
      bar(0.56, 0.045);
      for (const h of [0.12, 0.23, 0.34, 0.45]) bar(h, 0.016);
      const n = Math.max(1, Math.round(len / 0.45));
      for (let k = 0; k <= n; k++) {
        const g = new THREE.BoxGeometry(0.03, 0.56, 0.03);
        g.translate((len * k) / n, ya + ((yb - ya) * k) / n + 0.28, 0);
        put(BLACK, g, at);
      }
    };

    // 흰 벽과 남색 벽. 남색 벽은 지붕 위로 솟고 이름이 붙어요
    box(f, WHITE, NU[0] / 2, y0, 0.03, NU[0], T - y0, 0.06);
    box(f, NAVY, (NU[0] + NU[1]) / 2, y0, OUT / 2, NU[1] - NU[0], T + 0.64 - y0, OUT);
    box(f, WHITE, (NU[1] + f.len) / 2, y0, OUT / 2, f.len - NU[1], T + 0.5 - y0, OUT);
    sign(f, "8 밤비노관", (NU[0] + NU[1]) / 2 + 0.03, T + 0.4, OUT + 0.02, 0.27, "#E3E5DA");
    // 문: 유리문과 열어 둔 옥빛 문짝, 오른쪽에 소화전
    door(f, 0.95, D, 0.06, 0.84, 2, "#7F9A95");
    box(f, "#A9D6CB", 0.47, D + 0.04, 0.28, 0.025, DOOR_H - 0.36, 0.4);
    box(f, "#1F4E9E", 0.47, D + DOOR_H * 0.42, 0.28, 0.035, 0.07, 0.4);
    box(f, "#C6CAC8", 1.5, D + 0.62, 0.08, 0.14, 0.36, 0.05);
    box(f, "#B5322E", 1.5, D + 0.7, 0.11, 0.07, 0.07, 0.02);
    for (const [u, o, h] of [[1.44, 0.09, 1.12], [2.3, OUT + 0.03, 0.62], [3.05, OUT + 0.03, 0.3]]) box(f, "#D5D3C8", u, D + h, o, 0.07, 0.14, 0.07);

    // 왼쪽 노출 콘크리트 기둥벽과 파란 안내판
    box(f, RAW, -0.09, y0, 1.02, 0.18, T + 0.42 - y0, 0.84);
    for (const o of [0.74, 0.92, 1.1, 1.28]) box(f, "#979287", 0.002, D - 0.1, o, 0.008, T + 0.4 - D, 0.02);
    const side = frame(f.world(0, 0.6), f.world(0, 1.44), [-0.763, -0.646]);
    const su = side.u(...f.world(0, 1.24));
    box(side, "#22409C", su, D + 0.66, 0.012, 0.3, 0.38, 0.02);
    sign(side, "밤비노관", su, D + 0.94, 0.028, 0.08, "#FFFFFF");
    box(side, "#C9D2EA", su, D + 0.84, 0.024, 0.26, 0.012, 0.01);

    // 문 위 평평한 지붕과 보. 지붕 위에는 옥상 난간
    const EDGE = 0.86;
    box(f, WHITE, NU[0] / 2, T - 0.13, EDGE / 2, NU[0], 0.14, EDGE);
    box(f, WHITE, 1.18, T - 0.27, EDGE / 2, 0.16, 0.15, EDGE - 0.02);
    // 옥상에서 남색 벽을 따라 내려오는 계단과 오른쪽 참
    const LAND = T - 0.94;
    flight(WHITE, NU[0], NU[1], T + 0.01, LAND, 9, OUT, EDGE);
    box(f, WHITE, (NU[1] + f.len + 0.12) / 2, LAND - 0.12, (OUT + EDGE) / 2, f.len + 0.12 - NU[1], 0.12, EDGE - OUT);
    box(f, WHITE, NU[1] + 0.08, LAND - 0.26, (OUT + EDGE) / 2, 0.16, 0.15, EDGE - OUT);
    const lip = EDGE - 0.04;
    rail(f.world(0.02, lip), f.world(NU[0], lip), T);
    rail(f.world(NU[0], lip), f.world(NU[1], lip), T, LAND);
    rail(f.world(NU[1], lip), f.world(f.len + 0.08, lip), LAND);
    rail(f.world(f.len + 0.08, lip), f.world(f.len + 0.08, OUT), LAND);

    // 문 앞 바닥과 길에서 들어오는 3층 통로. 위로 걸어 들어갈 수 있어요 (2026-12-29 사용자 확인)
    const turn = (f.world(0, WELL.o)[0] - px0) / (f.world(0, 0)[0] - f.world(1, 0)[0]); // 통로 바깥 모서리가 계단통과 만나는 자리
    const bend: Pt = [px1, -9.4];
    const pier: Pt = f.world(0, 1.42);
    const deck: Pt[] = [[px0, -12.6], [px1, -12.6], bend, pier, f.world(0, 0), f.world(WELL.u, 0), f.world(WELL.u, WELL.o), f.world(turn, WELL.o)];
    ctx.flats.push({ poly: deck, y: D });
    const floor = new THREE.ExtrudeGeometry(new THREE.Shape(deck.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 0.2, bevelEnabled: false });
    floor.rotateX(-Math.PI / 2);
    floor.translate(0, D - 0.18, 0);
    put("#9C9086", floor);
    // 길과 문 앞을 받치는 콘크리트 옹벽
    const yard = ground(-21, -11) - 0.3;
    const corner = f.world(turn, WELL.o);
    cube("#B4B0A5", px0 - 0.06, yard, (corner[1] - 12.55) / 2, 0.14, D + 0.06 - yard, corner[1] + 12.55);
    box(f, "#B4B0A5", (WELL.u + turn) / 2, y0, WELL.o + 0.03, turn - WELL.u, D + 0.06 - y0, 0.08);
    box(f, "#B4B0A5", WELL.u - 0.04, y0, WELL.o / 2, 0.08, D - 0.01 - y0, WELL.o);
    box(f, "#B4B0A5", 0.03, y0, 0.3, 0.06, D - 0.01 - y0, 0.6);
    cube("#B4B0A5", -16, yard, -7.72, 1.7, D + 0.22 - yard, 0.3);
    // 남색 벽 앞에서 아래층으로 내려가는 계단. 투어에서는 내려갈 수 없어요
    const LOW = D - 1.15;
    flight(WHITE, WELL.u, 3.15, D, LOW, 10, OUT, WELL.o);
    box(f, "#B4B0A5", 3.4, y0 - 0.6, (OUT + WELL.o) / 2, 0.5, LOW + 0.6 - y0, WELL.o - OUT);
    rail(f.world(WELL.u, OUT + 0.05), f.world(3.15, OUT + 0.05), D, LOW);

    rail([px0, -12.5], corner);
    rail(corner, f.world(WELL.u, WELL.o + 0.03));
    rail([px1, -12.5], bend);
    rail(bend, pier);
    rail(f.world(0.03, 0.08), f.world(0.03, 0.6));
    rail([-16, -7.9], [-15.3, -7.9]);
    solid(f, NU[0], f.len, 0, OUT);
    solid(f, WELL.u, f.len + 0.2, 0, WELL.o + 0.06);
    solid(f, -0.18, 0.06, 0, 1.44);
    solid(f, 0.45, 0.49, 0.08, 0.48);
    ctx.props.push(rect(px0 - 0.06, px0, -12.5, corner[1]), rect(px1, px1 + 0.06, -12.5, bend[1]), [bend, pier, [pier[0] + 0.05, pier[1] + 0.05], [px1 + 0.06, bend[1]]]);
    block(-16.9, -15.2, -7.95, -7.85);
    drape("#A9A397", px0 - 0.1, px1 + 0.1, -12.95, -12.5, 0.05);
    ctx.label("밤비노관 3층 출입구 · 계단 없는 진입로", new THREE.Vector3(-18.1, D + 2.6, -9.6));
    flush("bambino");
    // 진입로 옆 게시판, 니콜스관 4층 출입구 옆 두 칸 게시판과 파란 안내 기둥 (4153·4154)
    notice(-15.9, -11.3, Math.PI, 1.7, 1);
    notice(-9, -11.1, Math.PI, 2, 2);
    // 안내 기둥은 네거리로 가는 길을 막지 않게 출입구 벽에 붙여요
    const [qx, qz] = [-14.45, -10.55];
    const qy = ground(qx, qz);
    cube("#2450B8", qx, qy, qz, 0.24, 1.25, 0.36);
    cube("#3A6BD6", qx - 0.13, qy + 0.8, qz, 0.02, 0.32, 0.28);
    block(qx - 0.12, qx + 0.12, qz - 0.18, qz + 0.18);
    flush(null);
  }

  // ===== 스테파노기숙사 광장 쪽 벽 (4136·4137): 이름, 밝은 세로 띠, 발코니 =====
  if (polys.kimsuhwan) {
    const f = frame([-63.32, 22.47], [-44.9, 23.29], [0, -1]);
    const top = tops.kimsuhwan;
    const U = (x: number) => f.u(x, 23);
    const y = ground(...f.world(U(-52), 0.3));
    sign(f, "3 김수환관 K (스테파노기숙사)", U(-50.6), y + F * 3.02, 0.06, 0.42, "#F1ECE0");
    const strip = U(-52.9);
    box(f, "#CFCFCB", strip, y + F * 1.9, 0.02, 0.9, top - y - F * 2.1, 0.07);
    for (let k = 2; y + F * (k + 1) < top; k++) curtain(f, strip - 0.36, strip + 0.36, y + F * k + 0.36, y + F * k + 0.98, 0.05, 2, 1, ["#C3D3DA", "#D9E3E6"], "#F1F1EE");
    // 다섯 칸 발코니: 층마다 짙은 안쪽, 흰 난간, 콘크리트 격자
    const [a, b] = [U(-57.3), U(-61.6)].sort((m, n) => m - n);
    const rows = Math.min(7, Math.floor((top - y - F * 1.6) / F));
    const lo = y + F * 1.6;
    const hi = lo + rows * F;
    box(f, "#3B3F42", (a + b) / 2, lo, 0.1, b - a, hi - lo, 0.2);
    for (let c = 0; c <= 5; c++) box(f, "#A9A59B", a + ((b - a) * c) / 5, lo - 0.05, 0.35, 0.09, hi - lo + 0.1, 0.62);
    for (let r = 0; r <= rows; r++) box(f, "#A9A59B", (a + b) / 2, lo + r * F - 0.05, 0.35, b - a + 0.09, 0.1, 0.62);
    for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) box(f, "#F0F0EC", (a + b) / 2, lo + r * F + 0.1 + k * 0.12, 0.6, b - a, 0.07, 0.03);
    box(f, "#8E3F33", (a + b) / 2, hi, 0.3, b - a + 0.2, 0.18, 0.75);
    flush("kimsuhwan");
  }

  // ===== 마리아관 동쪽: 유리 계단실, 학생군사교육단 출입구 (4177~4179) =====
  if (polys.maria) {
    const top = tops.maria;
    const w = frame([-9.6, 14.8], [-9.1, 21.1], [1, 0]);
    // 1층 출입구와 긴 경사로는 underpass.ts
    // 전 층 유리 계단실
    const gu = w.u(-9.2, 19.5);
    const gy = ground(-8.9, 19.5);
    box(w, "#A9553F", gu, gy - 0.2, 0.1, 1.7, 0.42, 0.24);
    curtain(w, gu - 0.8, gu + 0.8, gy + 0.22, top - 0.25, 0.12, 2, 7, ["#5E7A80", "#6F8C91", "#4F6A71"], "#22282B");
    flush("maria");
    // 학생군사교육단: 꺾인 벽 아래 안으로 들어간 문과 낮은 계단
    const r = frame([-7.8, 26.9], [-6.2, 26.9], [0, -1]);
    const ry = ground(-7, 26.5);
    box(r, "#2A2D30", 0.8, ry - 0.1, 0.02, 1.5, 2.15, 0.05);
    door(r, 1.15, ry + 0.24, 0.05, 0.59, 2, "#8E959A");
    box(r, "#EDEBE4", 0.67, ry, 0.34, 0.12, 2.1, 0.12); // 처마를 받치는 흰 기둥
    for (let k = 0; k < 3; k++) box(r, "#ADA9A0", 0.8, ry - 0.15, 0.12 + (2 - k) * 0.14, 1.56, 0.15 + (k + 1) * 0.08, 0.15);
    solid(r, 0, 1.6, 0, 0.5);
    box(r, "#23459E", 0.8, ry + 2.72, 0.05, 0.26, 0.3, 0.04);
    sign(r, "207학생군사교육단", 0.8, ry + 2.48, 0.06, 0.2, "#F1ECE0");
    sign(r, "Reserve Officers' Training Corps", 0.8, ry + 2.27, 0.06, 0.1, "#F1ECE0");
    flush("maria");

    // 앞마당 화단의 초록 방향 안내판과 킥보드 주차 표지 (4180·4181)
    const [sx, sz] = [-2.35, 12.45];
    const sy = ground(sx, sz) + 0.35;
    cube("#A9AFB3", sx, sy, sz, 0.14, 1.75, 0.1);
    cube("#1F6B4A", sx, sy + 1.75, sz, 0.62, 0.17, 0.1);
    const p = frame([sx - 1, sz], [sx + 1, sz], [0, 1]);
    sign(p, "안내", 1, sy + 1.835, 0.06, 0.15, "#F4F6F2");
    const left = ["마리아관 · 학군단", "니콜스관 · 비르투스관", "김수환관", "안드레아관", "예수성심성당"];
    const right = ["미카엘관", "미카엘홀", "학생미래인재관", "약학관", "다솔관", "중앙도서관", "콘서트홀"];
    [left, right].forEach((list, i) =>
      list.forEach((name, k) => {
        const u = i ? 1.42 : 0.58;
        const y = sy + 1.5 - k * 0.19;
        box(p, name === "예수성심성당" ? "#2648A8" : "#1F6B4A", u, y, 0.02, 0.7, 0.16, 0.05);
        sign(p, i ? `${name} →` : `← ${name}`, u, y + 0.08, 0.055, Math.min(0.12, 1.05 / (name.length + 2)), "#F4F6F2");
      }),
    );
    const [kx, kz] = [-4.4, 13.7];
    const ky = ground(kx, kz);
    cube("#2A2D31", kx, ky, kz, 0.04, 0.6, 0.04);
    cube("#2648A8", kx, ky + 0.4, kz, 0.4, 0.26, 0.04);
    cube("#EDC52E", kx, ky + 0.66, kz, 0.4, 0.16, 0.04);
    const kf = frame([kx - 0.5, kz], [kx + 0.5, kz], [0, 1]);
    sign(kf, "P", 0.5, ky + 0.74, 0.03, 0.15, "#23272C");
    sign(kf, "킥보드 주차구역", 0.5, ky + 0.53, 0.03, 0.075, "#F4F6F2");
    block(kx - 0.06, kx + 0.06, kz - 0.06, kz + 0.06);
    flush(null);
  }

  // ===== 니콜스관 학생생활상담소 쪽 출입구 (4254·4255): 흰 벽돌 벽의 글자, 유리문, 낮은 계단과 왼쪽 경사로, 벽돌 마당 =====
  if (polys.nichols) {
    const { x: cx, half } = COUNSEL;
    const f = frame([-35.95, 9.3], [-15.6, 9.5], [0, 1]);
    const u = f.u(cx, 9.4);
    const L = 0.165;
    const [front, foot] = [10.2, 11.9]; // 문 앞 참의 앞선, 경사로 끝
    const rail = cx - 0.5;
    const y = ground(cx, front) + L;
    const [hw, H] = [1.42, DOOR_H + 0.3];
    // 유리벽과 가운데 자동문, 파란 띠
    box(f, "#20262B", u, y - 0.2, 0.02, hw * 2, H + 0.2, 0.04);
    curtain(f, u - hw, u + hw, y, y + H, 0.05, 6, 1, ["#7F9BA3", "#8CA8AF", "#728E97"], "#7A6458");
    box(f, "#7A6458", u, y + DOOR_H - 0.03, 0.09, hw * 2, 0.07, 0.06);
    box(f, "#1F4E9E", u, y + DOOR_H * 0.46, 0.085, hw * 2, 0.07, 0.015);
    door(f, u - 0.1, y, 0.06, 0.82, 2, "#7A6458");
    // 양옆 흰 기둥과 위쪽 흰 벽돌 벽
    for (const s of [-1, 1]) {
      box(f, "#F0EFEA", u + s * (hw + 0.1), y - 0.4, 0.17, 0.2, H + 1.5, 0.34);
      solid(f, u + s * (hw + 0.1) - 0.1, u + s * (hw + 0.1) + 0.1, 0, 0.34);
    }
    box(f, "#F3F2EE", u, y + H, 0.15, hw * 2, 1.05, 0.3);
    for (let k = 1; k < 9; k++) box(f, "#DEDDD7", u, y + H + k * 0.115, 0.3, hw * 2, 0.012, 0.012);
    box(f, "#FAFAF7", u, y + H + 1.05, 0.18, hw * 2 + 0.4, 0.1, 0.38);
    sign(f, "Career Dream Space", u, y + H + 0.62, 0.32, 0.3, "#23315E");
    sign(f, "학생생활상담소 | 진로·취업 지원", u, y + H + 0.32, 0.32, 0.16, "#5A5048");
    // 문 앞 참, 세 번 오르는 낮은 화강암 계단
    const [x0, x1] = [cx - hw, cx + hw];
    put("#BDBBB4", sheet(x0, x1, 9.4, front, L));
    platforms.push({ poly: rect(x0, x1, 9.4, front), lift: L });
    for (let k = 1; k < 3; k++) {
      const [a, b] = [front + (k - 1) * 0.2, front + k * 0.2];
      const lift = (L * (3 - k)) / 3;
      put("#C6C4BD", sheet(rail, x1, a, b, lift));
      platforms.push({ poly: rect(rail, x1, a, b), lift, step: true });
    }
    platforms.push({ poly: rect(rail, x1, front - 0.08, front), lift: L, step: true });
    for (let k = 0; k < 3; k++) {
      const z = front + k * 0.2;
      const lift = (L * (3 - k)) / 3;
      for (let x = rail; x < x1 - 0.05; x += 0.37) cube(k % 2 ? "#A3A19A" : "#ABA9A2", x + 0.185, ground(x + 0.185, z) - 0.15, z - 0.01, 0.37, 0.145 + lift, 0.03);
    }
    for (const [a, k] of [[rail + 0.06, 0], [x1 - 0.8, 2]] as Pt[]) put("#E3BE3A", sheet(a, a + 0.7, front + k * 0.2 - 0.05, front + k * 0.2, (L * (3 - k)) / 3 + 0.006)); // 노란 줄
    cube("#E3BE3A", cx - 0.1, y + 0.004, 9.72, 0.95, 0.012, 0.16);
    // 왼쪽 경사로 (실측 4~6°)와 스테인리스 난간
    const rx = (x0 + rail - 0.06) / 2;
    const slope = (_: number, z: number) => L + ((0.04 - L) * (z - front)) / (foot - front);
    put("#A9A7A0", sheet(x0, rail - 0.06, front, foot, slope, 0.2));
    walkways.push({ pts: [[rx, foot], [rx, front]], half: (rail - 0.06 - x0) / 2, lift: 0.04, liftTo: L });
    const n = 5;
    for (let k = 0; k <= n; k++) {
      const z = front - 0.1 + ((foot - front) * k) / n;
      const g = ground(rail, z) + slope(0, Math.max(front, z));
      cube("#C4CACD", rail - 0.03, g - 0.1, z, 0.035, 0.68, 0.035);
      if (k < n) for (const h of [0.34, 0.56]) cube("#C4CACD", rail - 0.03, g + h, z + (foot - front) / n / 2, 0.035, 0.035, (foot - front) / n + 0.02);
    }
    block(rail - 0.06, rail, front - 0.1, foot - 0.1);
    // 붉은색과 황토색이 번갈아 깔린 마당, 길과 만나는 경계석, 양옆 자연석과 회양목
    tiled(checker([["#A9685B", "#B0746A", "#9F5F54"], ["#C2A57C", "#B99A72", "#CBB08A"]], "#8C6F5C"), sheet(rail, cx + half, front + 0.4, foot, 0.04), 1.4);
    put("#C9C8C2", sheet(cx - half, cx + half, foot, foot + 0.12, 0.05));
    for (const s of [-1, 1])
      for (let k = 0; k < 5; k++) rock(cx + s * (half + 0.2), 10.55 + k * 0.3, 0.17 + rand(k + s) * 0.06, k);
    for (const s of [-1, 1]) block(cx + s * (half + 0.2) - 0.15, cx + s * (half + 0.2) + 0.15, 10.4, 11.9);
    for (const [x, z, r] of [[cx - half - 0.35, 10, 0.34], [cx + half + 0.3, 9.95, 0.36], [cx + half + 0.85, 10.05, 0.32]]) bush(x, z, r, "#5F7F45");
    ctx.label("니콜스관 학생생활상담소 쪽 출입구 · 경사로", new THREE.Vector3(cx, y + 3.9, 10.4));
    flush("nichols");
  }

  // ===== 단상 옆 돋운 땅 (4182): 흡연구역 쪽 가장자리의 바위와 낮은 돌계단 =====
  {
    const [xa, , , xb] = BANK.x;
    const g = new THREE.PlaneGeometry(1, 1, 40, 12);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = xa + (pos.getX(i) + 0.5) * (xb - xa);
      const z = bankEdge(x) - (0.5 - pos.getY(i)) * BANK.deep;
      const l = bankLift(x, z);
      pos.setXYZ(i, x, ground(x, z) + l + (l > 0.004 ? 0.03 : -0.05), z);
    }
    g.index!.array.reverse();
    put("#A2CC8A", g);
    // 턱의 옆면
    const N = 48;
    for (let k = 0; k < N; k++) {
      const x = xa + ((xb - xa) * (k + 0.5)) / N;
      const l = bankLift(x, bankEdge(x));
      if (l > 0.02) cube(k % 3 ? "#8A7358" : "#7D6850", x, ground(x, bankEdge(x)) - 0.1, bankEdge(x) - 0.03, (xb - xa) / N + 0.02, 0.12 + l, 0.18);
    }
    const y = (x: number, z: number) => ground(x, z) + bankLift(x, z);
    const strip = (x0: number, x1: number, d0: number, d1: number): Pt[] => [[x0, bankEdge(x0) - d0], [x1, bankEdge(x1) - d0], [x1, bankEdge(x1) - d1], [x0, bankEdge(x0) - d1]];
    // 돌계단: 흡연구역 왼쪽 긴 의자 옆에서 올라가요. 단 수는 높이에 맞춘 어림이에요
    const s = { x: -1.75, half: 0.6, run: 0.13, n: 8 };
    const n: Pt = SMOKING_YARD.facing;
    const w: Pt = [n[1], -n[0]];
    const at = (a: number, o: number): Pt => [s.x + w[0] * a + n[0] * o, bankEdge(s.x) + w[1] * a + n[1] * o];
    const base = ground(...at(0, s.run * s.n));
    const top = y(...at(0, -0.05));
    for (let k = 0; k < s.n; k++) {
      const poly = [at(-s.half, k * s.run - 0.02), at(s.half, k * s.run - 0.02), at(s.half, (k + 1) * s.run), at(-s.half, (k + 1) * s.run)];
      const h = base + ((top - base) * (s.n - k)) / (s.n + 1);
      const b = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h - base + 0.2, bevelEnabled: false });
      b.rotateX(-Math.PI / 2);
      b.translate(0, base - 0.2, 0);
      put(k % 2 ? "#A9A69C" : "#B7B4AA", b);
      ctx.flats.push({ poly, y: h, step: true });
    }
    // 계단 양옆 돌 소맷돌
    for (const e of [-1, 1])
      for (let k = 0; k < s.n; k++) {
        const [x, z] = at(e * (s.half + 0.07), (k + 0.5) * s.run);
        const h = base + ((top - base) * (s.n - k)) / (s.n + 1) + 0.05;
        cube("#8F8C83", x, base - 0.2, z, 0.17, h - base + 0.2, 0.17);
        if (k < s.n - 2) block(x - 0.05, x + 0.05, z - 0.05, z + 0.05);
      }
    // 바위로 막힌 턱. 돌계단 자리와 낮아지는 양 끝만 지나갈 수 있어요
    for (const [x0, x1] of [[-2.9, s.x - 0.6], [s.x + 0.6, 1.4], [1.4, 4.2], [4.2, 8.6]] as Pt[]) {
      ctx.flats.push({ poly: strip(x0, x1, 0, 0.35), y, step: true });
      ctx.props.push(strip(x0, x1, -0.1, 0.3));
    }
    ctx.flats.push({ poly: strip(s.x - 0.6, s.x + 0.6, 0, 0.35), y, step: true });
    ctx.flats.push({ poly: [[xa, bankEdge(xa)], [4.2, bankEdge(4.2)], [xb, bankEdge(xb)], [xb, 16.6], [2.72, 14.22], [2.95, 13.2], [xa, bankEdge(xa) - BANK.deep]], y, step: true }); // 비탈이 가팔라 휠체어는 돌아가요
    for (let k = 0; k < 50; k++) {
      // 위아래 두 줄로 쌓인 바위
      const row = k % 2;
      const x = -2.8 + k * 0.23;
      if (x > 8.5 || Math.abs(x - s.x) < 0.8) continue;
      rock(x, bankEdge(x) + (row ? -0.1 : 0.06) - rand(k) * 0.08, 0.17 + rand(k + 40) * 0.1, k, bankLift(x, bankEdge(x)) * (row ? 0.72 : 0.12));
    }
    for (const [x, d, r] of [[-0.45, 0.55, 0.32], [0.2, 0.75, 0.28], [3.9, 0.6, 0.3], [5.4, 0.55, 0.34], [6.9, 0.55, 0.3]]) {
      const z = bankEdge(x) - d;
      const b = new THREE.IcosahedronGeometry(r, 0);
      b.translate(x, y(x, z) + r * 0.6, z);
      put("#577540", b);
      ctx.post(x, z, r + 0.1);
    }
    flush(null);
  }

  // ===== 스동 단상 아래 흡연구역 (4181~4183): 나무 격자 가림막 두 칸, 스테인리스 재떨이, 양옆 긴 의자 =====
  {
    const [cx, cz] = SMOKING_YARD.at;
    const [nx, nz] = SMOKING_YARD.facing;
    const w: Pt = [nz, -nx];
    const f = frame([cx - w[0] * 3, cz - w[1] * 3], [cx + w[0] * 3, cz + w[1] * 3], SMOKING_YARD.facing);
    const M = 3; // 벽 가운데
    const low = (u: number, o = 0) => ground(...f.world(u, o));
    // 앞쪽 아스팔트 바닥
    const pad = new THREE.RingGeometry(0.001, 1, 30, 8);
    pad.rotateX(-Math.PI / 2);
    const pos = pad.attributes.position;
    const [px, pz] = f.world(M, 1.25);
    for (let i = 0; i < pos.count; i++) {
      const [a, b] = [pos.getX(i) * 3.1, pos.getZ(i) * 1.9];
      const [x, z] = [px + w[0] * a + nx * b, pz + w[1] * a + nz * b];
      pos.setXYZ(i, x, ground(x, z) + 0.06, z);
    }
    put("#8B8D8D", pad);
    const slat = (u: number, y: number, len: number, tilt: number) => {
      const g = new THREE.BoxGeometry(0.035, len, 0.02);
      g.rotateZ(tilt);
      g.translate(u, y, 0);
      put("#8B7A64", g, f.m);
    };
    const [W, H] = [1.45, 1.15];
    for (const s of [-1, 1]) {
      const u = M + s * 0.95;
      const y = low(u);
      const base = y + 0.42;
      for (const e of [-1, 1]) {
        box(f, "#75644F", u + (e * W) / 2, y - 0.1, 0, 0.09, H + 0.56, 0.09);
        box(f, "#5B4D3E", u + (e * W) / 2, y - 0.05, 0, 0.12, 0.12, 0.7);
      }
      for (const h of [0, H]) box(f, "#75644F", u, base + h - 0.04, 0, W, 0.08, 0.08);
      // 격자: 틀 안에서만 엇갈리는 살
      const step = 0.2;
      for (const t of [-1, 1])
        for (let c = -(W + H) / 2 + step; c < (W + H) / 2; c += step) {
          const a = Math.max(-W / 2, c - H / 2);
          const b = Math.min(W / 2, c + H / 2);
          if (b - a < 0.08) continue;
          slat(u + t * ((a + b) / 2), base + H / 2 + (a + b) / 2 - c, (b - a) * Math.SQRT2, -t * (Math.PI / 4));
        }
      // 긴 의자
      const v = M + s * 2.35;
      const g = low(v, 0.2);
      box(f, "#2E2B29", v, g + 0.36, 0.2, 1.2, 0.06, 0.34);
      for (const e of [-0.5, 0.5]) box(f, "#2E2B29", v + e, g - 0.05, 0.2, 0.06, 0.42, 0.3);
      solid(f, v - 0.6, v + 0.6, 0, 0.4);
    }
    const y = low(M);
    solid(f, M - 1.75, M + 1.75, -0.12, 0.12);
    // 파란 표지
    box(f, "#2648A8", M + 0.95, y + 1.12, 0.06, 0.62, 0.3, 0.03);
    sign(f, "흡연구역", M + 0.95, y + 1.27, 0.08, 0.17, "#F4F6F2");
    // 스테인리스 재떨이 겸 쓰레기통
    box(f, "#B4B7B6", M + 0.1, y - 0.05, 0.42, 0.8, 0.95, 0.45);
    for (const s of [-0.19, 0.19]) {
      box(f, "#4A4E50", M + 0.1 + s, y + 0.62, 0.65, 0.32, 0.2, 0.02);
      box(f, "#CDD0CF", M + 0.1 + s, y + 0.05, 0.65, 0.34, 0.5, 0.02);
      box(f, "#8C9090", M + 0.1 + s, y + 0.9, 0.42, 0.24, 0.07, 0.24);
    }
    solid(f, M - 0.32, M + 0.52, 0.1, 0.68);
    const [lx, lz] = f.world(M, 0.4);
    ctx.label(SMOKING_YARD.label, new THREE.Vector3(lx, y + 2.3, lz));
    flush(null);
  }
}
