// 안드레아관 1층: 가운데가 뚫린 필로티와 V자 기둥, 뒤편 안드레아 마루광장, 김수환관 쪽 경사로와 마당, 컨벤션센터 뒷문 (2026-12-29 사진 4213~4226)
import * as THREE from "three";
import type { FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";
import { DOOR_H } from "./facades";
import { SNOW_SOIL, markSnow } from "./seasons";

type Pt = [number, number];

// 건물 밑이 뚫린 구간(x)과 천장 높이(층)
export const ANDREA_GAP = { x: [-27.6, -21.6] as Pt, floors: 2 };
// 나무 데크의 왼쪽·오른쪽 가장자리 [z, x]
const LEFT: Pt[] = [[14.75, -27.6], [21.55, -27.6], [24.7, -30.4], [25.3, -31], [30.5, -31], [33.5, -29.6]];
const RIGHT: Pt[] = [[14.75, -21.6], [20.95, -21.6], [21.05, -18.4], [21.1, -14.4], [24.2, -13.55], [24.4, -14.36], [26.7, -14.2], [33.5, -13.8]];
const edgeAt = (e: Pt[], z: number) => {
  let i = 1;
  while (i < e.length - 1 && z > e[i][0]) i++;
  const [[a, p], [b, q]] = [e[i - 1], e[i]];
  return p + (q - p) * Math.min(1, Math.max(0, (z - a) / (b - a)));
};
// 붉은 마당과 마루광장 사이: 화단이 아니라 바닥이 한 층 가까이 꺼진 틈이에요. 두 바닥은 서로 떨어져 있어요 (사용자 확인 2026-12-31, 사진 4217·4224)
// [z, x]로 적은 서쪽(마당·컨벤션센터 벽)과 동쪽(마루광장) 가장자리. depth는 어림
const PIT = {
  west: [[25.25, -32.1], [27.2, -32.3], [28.4, -32.85], [32.7, -32.95], [33.1, -32.92], [35.9, -30.32], [36.6, -30.36]] as Pt[],
  east: [[25.25, -31.02], [30.5, -31.02], [33.5, -29.62], [36.6, -29.6]] as Pt[],
  north: 25.25,
  slope: 34.4, // 여기부터 솔밭 쪽으로 비탈져 올라와요
  south: 36.6,
  depth: 1.9,
};
// 꺼진 자리만큼 땅 면을 오려 내요 [x0, x1, z0, z1]. 틈 밖으로 남는 자리는 마당과 데크 바닥이 덮어요
export const SUNKEN_CUTS: [number, number, number, number][] = [[-32.95, -29.6, 25.25, 34.3], [-32, -29.6, 34.3, 36.6]];

// 데크와 둘레 화단: 자동으로 심는 나무가 들어오지 않아요
export const andreaClear = (x: number, z: number) =>
  (z > 14 && z < 34.6 && x > edgeAt(LEFT, z) - 1 && x < edgeAt(RIGHT, z) + 2.6) || (z >= 34.6 && z < 42 && x > -30 && x < -12.4) || (x > -42 && x < -31 && z > 22 && z < 34);
// 데크 남쪽 가장자리의 긴 의자 [x, z, 방향]. 흉상과 나란한 의자는 솔밭을 바라봐요 (사진 4219, 사용자 확인)
export const DECK_BENCHES: [number, number, number][] = [[-28.2, 32.15, 0], [-25.4, 32.15, 0], [-20, 32.15, 0], [-17.2, 32.15, 0], [-14.9, 27.6, -Math.PI / 2], [-19.2, 21.9, 0]];

// 김수환관 쪽 출입구 앞(사진 4141·4221~4223): 문 앞 돌바닥이 길보다 낮아, 길에서는 둥근 계단으로 내려가고
// 붉은 마당에서는 경사로로 내려가요. 각도는 둥근 벽의 가운데에서 잰 값(도)이에요
const ARC = { o: [-32.9, 19.9] as Pt, R: 5.36, tread: 6.76, lip: 7.3, rampTop: 122, rampEnd: 160, end: 231 };
const arcAt = (deg: number, r: number): Pt => [ARC.o[0] + Math.cos((deg * Math.PI) / 180) * r, ARC.o[1] + Math.sin((deg * Math.PI) / 180) * r];
// 낮은 돌바닥 위로 원래 땅이 솟지 않게 그 밑의 땅 면만 내려요. gap = 땅 면 한 칸의 크기
export const forecourtDrop = (x: number, z: number, gap: number) => {
  const [dx, dz] = [x - ARC.o[0], z - ARC.o[1]];
  if (Math.hypot(dx, dz) > ARC.lip + gap) return 0;
  const deg = (Math.atan2(dz, dx) * 180) / Math.PI;
  const d = deg < 0 ? deg + 360 : deg;
  // 옆벽 너머로는 벽 안쪽만 조금 더 내려서, 바깥 도로 면은 그대로 둬요
  const end = ARC.end + (Math.hypot(dx, dz) < ARC.tread ? 10 : 0);
  return d > ARC.rampTop && d < end ? 0.5 : 0;
};

// 마리아관 마루광장 쪽 출입구(사진 4218): 두 단 높은 돌길, 데크 쪽 계단(왼쪽)과 나무 경사로(오른쪽)
const MARIA_WAY = { lift: 0.22, north: 15.45, south: 21.2, split: -16.05, ramp: { x: -15.35, half: 0.58, end: 23 } };

export function buildAndrea(kit: FacadeKit, t: DetailTools) {
  const { ctx, put, flush, frame, box, cube, curtain, door, sign, solid, ring } = kit;
  const { ground, floor: F } = ctx;
  const { block, sheet, drape, rand, bush, pattern } = t;
  const poly = ring("andrea");
  const [gx0, gx1] = ANDREA_GAP.x;
  const roofY = Math.max(...poly.map(([x, z]) => ground(x, z))) + ANDREA_GAP.floors * F;
  const pine = (x: number, z: number, s: number, k: number) => {
    const y = ground(x, z);
    const h = 2.7 * s;
    const lean = (rand(k + 5) - 0.5) * 0.18;
    const g = new THREE.CylinderGeometry(0.06 * s, 0.12 * s, h, 6);
    g.translate(0, h / 2 - 0.1, 0);
    g.rotateZ(lean);
    g.translate(x, y, z);
    put("#8A5A40", g);
    [[0, 1, 0, 0.9], [0.5, 0.82, 0.24, 0.62], [-0.46, 0.76, -0.28, 0.58]].forEach(([ox, oy, oz, r], c) => {
      ctx.needles.push({ at: [x - Math.sin(lean) * h * oy + ox * s, y + h * oy, z + oz * s], r: r * 1.15 * s, ry: r * 0.6 * s, yaw: k + c, hex: ["#446E48", "#4A744B", "#3F6845"][(k + c) % 3], tree: 1300 + k });
    });
    ctx.post(x, z, ctx.tree(0.12 * s, 2.4 * s, 0.9 * s, 0.6 * s));
  };
  // 청동 흉상 (사진 4214·4217·4219): 짧은 머리, 로만 칼라 옷깃, 팔 없이 끊긴 어깨. 윤나는 검은 돌 받침. 앞 = -z(데크 쪽)
  const bust = (x: number, y: number, z: number) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = Math.PI; // 아래 모양은 앞이 +z
    const stone = new THREE.MeshStandardMaterial({ color: "#191B1F", roughness: 0.18, metalness: 0.15 });
    const bronze = new THREE.MeshStandardMaterial({ color: "#5C7F70", roughness: 0.55, metalness: 0.25 });
    const dark = new THREE.MeshStandardMaterial({ color: "#3A5449", roughness: 0.65, metalness: 0.2 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    const part = (m: THREE.Material, w: number, h: number, d: number, px: number, py: number, pz: number, rz = 0, rx = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.rotateX(rx);
      g.rotateZ(rz);
      g.translate(px, py, pz);
      add(g, m);
    };
    const ball = (m: THREE.Material, rx: number, ry: number, rz: number, px: number, py: number, pz: number) => {
      const g = new THREE.SphereGeometry(1, 18, 14);
      g.scale(rx, ry, rz);
      g.translate(px, py, pz);
      add(g, m);
    };
    // 가로로 자른 타원 [높이, 반너비, 반두께, 앞뒤 치우침]을 이어 만든 몸
    const loft = (m: THREE.Material, rows: [number, number, number, number][], square: number) => {
      const seg = 28;
      const pos: number[] = [];
      const idx: number[] = [];
      const pw = (v: number) => Math.sign(v) * Math.abs(v) ** square;
      rows.forEach(([h, w, d, off], r) => {
        for (let k = 0; k < seg; k++) {
          const a = (k / seg) * Math.PI * 2;
          pos.push(pw(Math.cos(a)) * w, h, off + pw(Math.sin(a)) * d);
          if (!r) continue;
          const [p, q] = [r * seg + k, r * seg + ((k + 1) % seg)];
          idx.push(p - seg, p, q - seg, q - seg, p, q);
        }
      });
      const c = pos.length / 3;
      pos.push(0, rows[rows.length - 1][0], rows[rows.length - 1][3]);
      for (let k = 0; k < seg; k++) idx.push(c - seg + k, c, c - seg + ((k + 1) % seg));
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      add(g, m);
    };
    part(stone, 0.72, 0.04, 0.68, 0, 0.02, 0);
    part(stone, 0.58, 1, 0.54, 0, 0.54, 0);
    const T = 1.04; // 받침 윗면
    loft(bronze, [[T, 0.24, 0.17, 0], [T + 0.08, 0.255, 0.18, 0], [T + 0.2, 0.275, 0.19, 0.01], [T + 0.3, 0.285, 0.18, 0.005], [T + 0.36, 0.27, 0.16, 0], [T + 0.4, 0.22, 0.135, -0.005], [T + 0.43, 0.14, 0.11, -0.005], [T + 0.46, 0.09, 0.09, 0]], 0.82);
    // 앞섶과 옷깃
    part(dark, 0.012, 0.3, 0.02, 0, T + 0.2, 0.196, 0, -0.03);
    for (const s of [-1, 1]) part(bronze, 0.045, 0.3, 0.03, s * 0.075, T + 0.22, 0.188, s * 0.16, -0.05);
    for (const s of [-1, 1]) part(dark, 0.012, 0.2, 0.02, s * 0.215, T + 0.14, 0.13, -s * 0.06);
    const collar = new THREE.CylinderGeometry(0.083, 0.098, 0.075, 20);
    collar.translate(0, T + 0.475, 0);
    add(collar, bronze);
    part(dark, 0.05, 0.05, 0.012, 0, T + 0.478, 0.09);
    // 목, 머리, 턱
    loft(bronze, [[T + 0.48, 0.07, 0.075, 0], [T + 0.54, 0.07, 0.08, 0.008], [T + 0.575, 0.085, 0.105, 0.022], [T + 0.62, 0.105, 0.125, 0.018], [T + 0.68, 0.116, 0.134, 0.01], [T + 0.74, 0.116, 0.136, 0.002], [T + 0.79, 0.103, 0.124, -0.006], [T + 0.825, 0.075, 0.092, -0.01], [T + 0.845, 0.035, 0.045, -0.012]], 0.94);
    // 얼굴: 눈썹뼈, 눈, 코, 광대, 입, 귀
    for (const s of [-1, 1]) {
      part(bronze, 0.062, 0.018, 0.03, s * 0.044, T + 0.728, 0.126, -s * 0.08);
      ball(dark, 0.024, 0.013, 0.012, s * 0.043, T + 0.705, 0.131);
      part(bronze, 0.046, 0.008, 0.012, s * 0.043, T + 0.713, 0.138, -s * 0.05);
      ball(bronze, 0.032, 0.026, 0.02, s * 0.058, T + 0.665, 0.115);
      ball(bronze, 0.016, 0.036, 0.024, s * 0.118, T + 0.69, 0.002);
      ball(dark, 0.006, 0.02, 0.012, s * 0.131, T + 0.69, 0.006);
    }
    part(bronze, 0.022, 0.07, 0.034, 0, T + 0.69, 0.144, 0, -0.22);
    ball(bronze, 0.022, 0.014, 0.018, 0, T + 0.66, 0.152);
    part(dark, 0.054, 0.007, 0.012, 0, T + 0.626, 0.14);
    ball(bronze, 0.028, 0.008, 0.012, 0, T + 0.616, 0.139);
    ball(bronze, 0.036, 0.022, 0.02, 0, T + 0.588, 0.118);
    // 짧게 넘긴 머리
    const hair = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    hair.scale(0.121, 0.115, 0.14);
    hair.rotateX(-0.42);
    hair.translate(0, T + 0.742, -0.01);
    add(hair, dark);
    ctx.scene.add(group);
  };
  const maple = (x: number, z: number, s: number) => {
    const y = ground(x, z);
    const g = new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 1.5 * s, 5);
    g.translate(x, y + 0.65 * s, z);
    put("#7A5238", g);
    ctx.leafy.push([x, y + 2 * s, z, 0.85 * s, 0.8 * s]);
    ctx.post(x, z, ctx.tree(0.1 * s, 2 * s, 0.85 * s, 0.8 * s));
  };

  // ===== 마루광장: 붉은 갈색 널. 땅을 따라 깔아 바퀴로도 이어져요 =====
  const wood = pattern(512, (c) => {
    for (let r = 0; r < 16; r++) {
      const v = rand(r * 7 + 3);
      c.fillStyle = ["#8E4C3C", "#96523F", "#854536", "#9B5945"][Math.floor(v * 4)];
      c.fillRect(0, r * 32, 512, 32);
      c.fillStyle = "rgba(40,16,12,0.55)";
      c.fillRect(0, r * 32, 512, 3);
      c.fillRect((v * 991) % 512, r * 32, 3, 32); // 널이 이어진 자리
      c.fillStyle = "rgba(255,220,200,0.07)";
      c.fillRect(0, r * 32 + 6 + v * 14, 512, 3);
    }
  });
  {
    const rows = 40;
    const cols = 34;
    const [z0, z1] = [LEFT[0][0], LEFT[LEFT.length - 1][0]];
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    // 가장자리가 꺾이는 자리도 줄에 넣어 모서리가 맞게
    const zs = [...new Set([...Array.from({ length: rows + 1 }, (_, i) => z0 + ((z1 - z0) * i) / rows), ...LEFT.map(([z]) => z), ...RIGHT.map(([z]) => z)])].sort((a, b) => a - b);
    zs.forEach((z, i) => {
      for (let j = 0; j <= cols; j++) {
        const x = edgeAt(LEFT, z) + ((edgeAt(RIGHT, z) - edgeAt(LEFT, z)) * j) / cols;
        pos.push(x, ground(x, z) + 0.05, z);
        uv.push(x / 4, -z / 2.6);
        if (i && j) {
          const b = i * (cols + 1) + j;
          idx.push(b - cols - 2, b - 1, b - cols - 1, b - cols - 1, b - 1, b);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const deck = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.85 }));
    deck.receiveShadow = true;
    ctx.scene.add(deck);
    ctx.platforms.push({ poly: [...LEFT.map(([z, x]): Pt => [x, z]), ...RIGHT.map(([z, x]): Pt => [x, z]).reverse()], lift: 0.05 });
  }

  // 데크와 건물·마당 사이를 잇는 돌바닥
  put("#A9A7A0", sheet(-39.75, -28.6, 21.4, PIT.north, 0.02, 0.4));
  for (let z = PIT.north; z < 34.29; z += 0.2263) {
    const e = Math.min(34.3, z + 0.2263);
    const [a, b] = [(z + e) / 2, 0.02];
    put("#A9A7A0", sheet(-39.75, edgeAt(PIT.west, a), z, e, b, 0.4));
    put("#A9A7A0", sheet(edgeAt(PIT.east, a), -28.6, z, e, b, 0.4));
  }
  put("#A9A7A0", sheet(-18.8, -13.9, 14.6, 21.2, 0.02, 0.4));
  flush(null);

  // ===== 필로티: 짙은 천장, V자 기둥, 네모 기둥 =====
  {
    const under: Pt[] = [[gx0, 14.68], [gx1, 14.78], [gx1, 20.9], [-23.06, 20.77], [-25.87, 21.19], [gx0, 21.55]];
    const g = new THREE.ShapeGeometry(new THREE.Shape(under.map(([x, z]) => new THREE.Vector2(x, -z))));
    g.rotateX(-Math.PI / 2);
    g.translate(0, roofY - 0.03, 0);
    put("#33343A", g);
    for (let z = 15.4; z < 20.8; z += 0.7) cube("#26272C", (gx0 + gx1) / 2, roofY - 0.05, z, gx1 - gx0, 0.03, 0.04);
    const stone = "#D2CFC5";
    // 아래에서 만나 위로 벌어지는 기둥 두 갈래
    for (const [x, z] of [[-23.4, 17.4], [-25.3, 18.9], [-26.1, 16.3]] as Pt[]) {
      const y = ground(x, z);
      const h = roofY - y;
      for (const s of [-1, 1]) {
        const leg = new THREE.BoxGeometry(0.34, h, 0.36);
        const p = leg.attributes.position;
        for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + s * (0.2 + ((p.getY(i) + h / 2) / h) * 0.5));
        leg.translate(x, y + h / 2, z);
        put(stone, leg);
      }
      cube(stone, x, y, z, 0.5, 0.5, 0.36);
      block(x - 0.42, x + 0.42, z - 0.2, z + 0.2);
    }
    for (const [x, z] of [[-24.4, 14.9], [-27.3, 14.85], [-30.3, 14.45], [-32.6, 14.45], [-22, 20.55], [-24.5, 20.6], [-27, 20.95]] as Pt[]) {
      const y = ground(x, z);
      cube(stone, x, y - 0.1, z, 0.42, roofY - y + 0.1, 0.42);
      block(x - 0.21, x + 0.21, z - 0.21, z + 0.21);
    }
    const dark = ["#2E3A41", "#38464E", "#27323A"];
    // 길 쪽과 필로티 쪽 유리 로비
    const n = frame([-32.9, 14.6], [gx0, 14.68], [0, -1]);
    const base = Math.min(ground(-32.9, 14.6), ground(gx0, 14.6)) - 0.1;
    curtain(n, 0, n.len, base, roofY, 0.02, 7, 4, dark, "#1B1E21");
    const w = frame([gx0, 14.68], [gx0, 21.5], [1, 0]);
    const wy = ground(gx0 + 0.3, 18);
    curtain(w, 0, w.len, wy - 0.15, roofY, 0.02, 8, 4, dark, "#1B1E21");
    // 이 유리벽의 문과 간판은 카페 1847이에요 (cafes.ts, 사진 4332)
    // 동쪽 둥근 벽: 벽돌, 세로 유리, 유리 현관, 검은 글판
    const d = frame([gx1, 14.8], [gx1, 20.9], [-1, 0]);
    const dy = ground(gx1 - 0.3, 18);
    box(d, "#9A4B3A", d.len / 2, dy - 0.3, 0.02, d.len, roofY - dy + 0.3, 0.06);
    for (let k = 1; k < 16; k++) box(d, "#86402F", d.len / 2, dy + k * 0.17, 0.045, d.len, 0.02, 0.02);
    const [ga, gb] = [d.u(gx1, 16.9), d.u(gx1, 18.4)].sort((p, q) => p - q);
    curtain(d, ga, gb, dy, roofY - 0.05, 0.07, 3, 5, ["#6E8790", "#7F9AA3", "#5F7780"], "#3A3F42");
    const pu = d.u(gx1, 15.9);
    box(d, "#1E1F22", pu, dy + 0.7, 0.08, 0.95, 0.52, 0.04);
    const vu = d.u(gx1, 19.6);
    for (const s of [-1, 1]) box(d, "#8FAAB0", vu + s * 0.49, dy + 0.05, 0.35, 0.05, DOOR_H + 0.15, 0.62);
    door(d, vu, dy + 0.05, 0.62, 0.94, 2, "#4A4F55");
    box(d, "#25282B", vu, dy + DOOR_H + 0.12, 0.36, 1.1, 0.2, 0.74);
    solid(d, vu - 0.53, vu + 0.53, 0, 0.72);
    ctx.label("안드레아 마루광장 · 턱 없는 나무 바닥", new THREE.Vector3(-23.5, ground(-23.5, 23.5) + 1.9, 23.5));
    flush("andrea");
  }

  // ===== 길 쪽 동쪽 끝: 화단과 작은 문 =====
  {
    drape("#A98B5E", gx1 + 0.15, -17.9, 13.35, 14.75, 0.05);
    for (let x = gx1 + 0.15; x < -18; x += 0.6) if (Math.abs(x + 0.3 + 19.6) > 0.75) cube("#C9C8C2", x + 0.3, ground(x + 0.3, 13.3) - 0.1, 13.3, 0.6, 0.24, 0.12);
    const f = frame([gx1, 14.78], [-18.6, 14.85], [0, -1]);
    const u = f.u(-19.6, 14.83);
    const y = ground(-19.6, 14);
    box(f, "#E8DFC4", u, y + 0.1, 0.05, 0.49, DOOR_H, 0.06);
    box(f, "#23262A", u, y + DOOR_H + 0.16, 0.18, 0.78, 0.22, 0.36);
    cube("#5B5E61", -19.6, y - 0.05, 14.05, 0.8, 0.15, 1.4);
    for (const s of [-0.47, 0.47]) {
      cube("#9A4B3A", -19.6 + s, y - 0.1, 14, 0.14, 0.5, 1.4);
      cube("#B9B7AF", -19.6 + s, y + 0.4, 14, 0.18, 0.05, 1.44);
    }
    [[-21, 14], [-20.6, 13.75], [-18.5, 13.9], [-18.3, 14.3]].forEach(([x, z], k) => bush(x, z, 0.28 + rand(k) * 0.08, "#8A7A4E"));
    maple(-20.75, 14.15, 0.85);
    block(gx1 + 0.15, -17.9, 13.3, 14.7);
    flush("andrea");
  }

  // ===== 데크 둘레: 남쪽 솔밭, 마리아관 앞 화단, 검은 받침 위 흉상 =====
  {
    drape("#97AE6E", -29.5, -13, 33.55, 41.3, 0.03);
    for (let z = 24.4; z < 33.5; z += 0.8) {
      const x = edgeAt(RIGHT, z + 0.4);
      put("#97AE6E", sheet(x + 0.05, x + 1.5, z, z + 0.8, 0.04));
    }
    [[-28.6, 34.6, 0.95], [-26.4, 35.4, 1.1], [-24.6, 34.5, 0.9], [-22.9, 35.8, 1.15], [-19.2, 34.7, 1.05], [-16.9, 35.6, 1.1], [-14.8, 34.8, 0.95], [-27.4, 37.6, 1.05], [-20.8, 37.4, 1.1], [-24.4, 38.6, 1], [-17.8, 38.4, 0.95]].forEach(([x, z, s], k) => pine(x, z, s, k));
    [[-21.2, 34.9, 1.1], [-15.2, 37.5, 1.1], [-13.1, 23.6, 0.8], [-12.9, 27.8, 0.85], [-12.8, 31.6, 0.8]].forEach(([x, z, s]) => maple(x, z, s));
    for (let z = 24.8; z < 33; z += 0.95) bush(edgeAt(RIGHT, z) + 0.45, z, 0.27, "#6F8F4C");
    // 난간. 마리아관 벽까지 이어서 솔밭 비탈로 새는 틈이 없게 해요
    for (let x = -29.4; x < -12.5; x += 1.1) {
      const y = ground(x + 0.55, 33.45);
      for (const h of [0.3, 0.52]) cube("#6B6F70", x + 0.55, y + h, 33.45, 1.12, 0.03, 0.03);
      cube("#6B6F70", x, y, 33.45, 0.05, 0.56, 0.05);
    }
    block(-29.5, -12.2, 33.4, 33.5);
    const [sx, sz] = [-22.6, 32.6];
    const y = ground(sx, sz) + 0.05;
    bust(sx, y, sz);
    block(sx - 0.36, sx + 0.36, sz - 0.34, sz + 0.34);
    flush(null);
  }

  // ===== 마리아관의 마루광장 쪽 출입구 (4218·4219) =====
  {
    const { lift: L, north, south, split, ramp } = MARIA_WAY;
    const wallX = (z: number) => -15.7 + ((z - 14.8) * 3.28) / 11.94; // 마리아관 서쪽 벽
    // 마리아관 1층의 비어 있는 자리(underpass.ts) 안으로는 들어가지 않아요
    put("#B5B6B2", sheet(-18.7, -15.32, north, 16.7, L, 0.4));
    put("#B5B6B2", sheet(-18.7, -14.45, 16.7, 18.6, L, 0.4));
    put("#B5B6B2", sheet(-18.7, wallX(south) + 0.1, 18.6, south, L, 0.4));
    // 마루광장 바닥과 겹치는 자리에서는 이쪽 높이를 먼저 써요
    ctx.platforms.unshift({ poly: [[-18.8, north], [wallX(north) + 0.2, north], [wallX(south) + 0.2, south], [-18.8, south]], lift: L });
    // 데크 쪽 짙은 돌계단 두 단
    const w = (split + 18.6) / 15;
    for (let k = 0; k < 15; k++) {
      const x = -18.6 + (k + 0.5) * w;
      const y = ground(x, south);
      cube("#4E5256", x, y - 0.1, south + 0.04, w, L + 0.1, 0.1);
      cube("#5C6064", x, y - 0.1, south + 0.22, w, L / 2 + 0.12, 0.32);
      cube("#777B7E", x, y + L, south + 0.07, w, 0.006, 0.03);
    }
    ctx.platforms.unshift({ poly: t.rect(-18.7, split, south, south + 0.08), lift: L, step: true }, { poly: t.rect(-18.7, split, south + 0.08, south + 0.38), lift: L / 2 + 0.02, step: true });
    // 오른쪽 나무 경사로
    const n = 14;
    for (let k = 0; k < n; k++) {
      const z = south + ((ramp.end - south) * (k + 0.5)) / n;
      const y = ground(ramp.x, z) + L + ((0.05 - L) * (k + 0.5)) / n;
      cube(k % 2 ? "#8E4C3C" : "#96523F", ramp.x, y - 0.2, z, ramp.half * 2, 0.2, (ramp.end - south) / n - 0.012);
      for (const s of [-1, 1]) cube("#6F382C", ramp.x + s * (ramp.half + 0.03), y - 0.2, z, 0.06, 0.23, (ramp.end - south) / n);
    }
    ctx.walkways.push({ pts: [[ramp.x, ramp.end], [ramp.x, south]], half: ramp.half, lift: 0.05, liftTo: L });
    const m = frame([-15.7, 14.8], [-12.42, 26.74], [-1, 0]);
    const du = m.u(wallX(18.1), 18.1);
    const dy = ground(...m.world(du, 0.9)) + L;
    // 짙은 유리 현관: 앞은 자동문, 옆면도 유리, 위에 두꺼운 검은 처마
    const [hw, dp] = [0.67, 0.8];
    box(m, "#2A2320", du, dy + DOOR_H + 0.02, dp / 2, hw * 2 + 0.12, 0.42, dp + 0.12);
    box(m, "#1B1D1F", du, dy + 0.02, 0.03, hw * 2, DOOR_H, 0.05);
    for (const s of [-1, 1]) {
      box(m, "#6C8288", du + s * (hw - 0.03), dy, dp / 2, 0.04, DOOR_H + 0.04, dp - 0.06);
      box(m, "#2450B8", du + s * (hw - 0.03), dy + DOOR_H * 0.46, dp / 2, 0.055, 0.07, dp - 0.08);
      for (const o of [0.05, dp - 0.05]) box(m, "#3A2E28", du + s * (hw - 0.03), dy, o, 0.08, DOOR_H + 0.04, 0.08);
    }
    door(m, du, dy, dp, hw * 2 - 0.1, 4, "#3A2E28");
    solid(m, du - hw, du + hw, 0, dp + 0.05);
    sign(m, "6 마리아관", du, dy + DOOR_H + 0.24, dp + 0.08, 0.21, "#EDEBE4");
    // 벽을 따라 문까지 이어지는 콘크리트 턱과 가는 난간
    const [u0, u1] = [m.u(wallX(24.2), 24.2), du].sort((p, q) => p - q);
    const near = du < (u0 + u1) / 2 ? [du + hw, u1] : [u0, du - hw];
    const steps = Math.round((near[1] - near[0]) / 0.5);
    for (let k = 0; k < steps; k++) {
      const sl = (near[1] - near[0]) / steps;
      const u = near[0] + sl * (k + 0.5);
      const g = ground(...m.world(u, 0.4));
      box(m, "#A7A6A0", u, g - 0.1, 0.22, sl, L + 0.24, 0.44);
      for (const h of [0.2, 0.42, 0.64]) box(m, "#4A4D50", u, g + L + 0.12 + h, 0.42, sl, 0.02, 0.02);
      box(m, "#4A4D50", u - sl / 2, g + L + 0.1, 0.42, 0.035, 0.68, 0.035);
    }
    solid(m, near[0], near[1], 0, 0.46);
    // 북쪽(믿음의길 쪽)은 난간과 화단으로 막혀 있어요
    for (let x = -18; x < wallX(north) - 0.05; x += 0.4) {
      const y = ground(x + 0.2, north) + L;
      cube("#A7A6A0", x + 0.2, y - L - 0.1, north, 0.41, L + 0.2, 0.16);
      for (const h of [0.26, 0.44, 0.62]) cube("#4A4D50", x + 0.2, y + h, north, 0.41, 0.02, 0.02);
      cube("#4A4D50", x, y, north, 0.035, 0.66, 0.035);
    }
    block(-18.1, wallX(north) + 0.1, north - 0.08, north + 0.08);
    // 콘크리트 턱에 붙은 길쭉한 검은 등
    const [bx, bz] = [wallX(19.9) - 0.56, 19.9];
    const by = ground(bx, bz) + L;
    cube("#24272A", bx, by, bz, 0.11, 0.56, 0.11);
    cube("#D9D6C4", bx, by + 0.56, bz, 0.1, 0.07, 0.1);
    cube("#24272A", bx, by + 0.63, bz, 0.12, 0.05, 0.12);
    block(bx - 0.06, bx + 0.06, bz - 0.06, bz + 0.06);
    const [lx, lz] = m.world(du, dp + 0.2);
    ctx.label("마리아관 출입구 · 계단 옆 나무 경사로", new THREE.Vector3(lx, dy + 2.7, lz));
    flush("maria");
  }

  // ===== 김수환관 쪽: 문 옆 경사로, 노출 콘크리트 벽, 붉은 보도블록 마당 =====
  const { R, tread, lip, rampTop, rampEnd } = ARC;
  const at = arcAt;
  const face = (deg: number, w: number, r = R) => {
    const n: Pt = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const c = at(deg, r);
    return frame([c[0] - (n[1] * w) / 2, c[1] + (n[0] * w) / 2], [c[0] + (n[1] * w) / 2, c[1] - (n[0] * w) / 2], n);
  };
  // 고리 모양 바닥 조각
  const arc = (hex: string, d0: number, d1: number, r0: number, r1: number, lift: number) => {
    const n = Math.max(2, Math.ceil((d1 - d0) / 5));
    const g = new THREE.PlaneGeometry(1, 1, n, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, z] = at(d0 + (p.getX(i) + 0.5) * (d1 - d0), r0 + (p.getY(i) + 0.5) * (r1 - r0));
      p.setXYZ(i, x, ground(x, z) + lift, z);
    }
    put(hex, g);
  };
  {
    const brick = pattern(256, (c) => {
      c.fillStyle = "#6E3A31";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const gray = (i + j * 2) % 4 === 0;
          for (let k = 0; k < 2; k++) {
            c.fillStyle = gray ? "#6D605A" : ["#A85746", "#B0604D", "#9E4F40"][(i * 3 + j + k) % 3];
            if ((i + j) % 2) c.fillRect(i * 64 + 2, j * 64 + k * 32 + 2, 60, 28);
            else c.fillRect(i * 64 + k * 32 + 2, j * 64 + 2, 28, 60);
          }
        }
    });
    const paving = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.95 });
    // 마당은 컨벤션센터 뒷문 벽까지, 동쪽은 꺼진 틈 앞까지예요
    const YARD_ROWS = Array.from({ length: 27 }, (_, i) => {
      const [a, b] = [26.6 + (6.15 * i) / 27, 26.6 + (6.15 * (i + 1)) / 27];
      return sheet(-39.75, edgeAt(PIT.west, (a + b) / 2), a, b, 0.035, 0.5);
    });
    for (const yard of [...YARD_ROWS, sheet(-39.7, -33.3, 32.75, 33.45, 0.035, 0.5)]) {
      const p = yard.attributes.position;
      const uv = yard.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, -p.getZ(i) / 2);
      yard.computeVertexNormals();
      const mesh = new THREE.Mesh(yard, paving);
      mesh.receiveShadow = true;
      ctx.scene.add(mesh);
    }
    drape("#8F9193", -42.6, -38.6, 14, 26.6, 0.03); // 문 앞 아스팔트
    arc("#8F9193", 124, 240, lip, 9.4, 0.034);
    arc("#A9AAA6", 100, rampTop, R, 7.05, 0.036); // 경사로 위쪽 바닥

    // 문 앞 낮은 돌바닥. 길은 남쪽으로 낮아져서 계단이 왼쪽은 세 단으로 높고 경사로 쪽은 턱 하나만큼 낮아요 (4223)
    const Y = Math.min(ground(...at(rampEnd, lip)), ground(...at(rampEnd + 12, lip))) - 0.06;
    const slab = (hex: string, d0: number, d1: number, r0: number, r1: number, y: (deg: number, x: number, z: number) => number) => {
      const g = new THREE.PlaneGeometry(1, 1, Math.max(2, Math.ceil((d1 - d0) / 3)), 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const d = d0 + (p.getX(i) + 0.5) * (d1 - d0);
        const [x, z] = at(d, r0 + (p.getY(i) + 0.5) * (r1 - r0));
        p.setXYZ(i, x, y(d, x, z), z);
      }
      put(hex, g);
    };
    const sector = (d0: number, d1: number, r0: number, r1: number) => {
      const n = Math.ceil((d1 - d0) / 3);
      const side = (r: number) => Array.from({ length: n + 1 }, (_, i) => at(d0 + ((d1 - d0) * i) / n, r));
      return [...side(r0), ...side(r1).reverse()];
    };
    const curb = (deg: number) => ground(...at(deg, lip)) + 0.034; // 길 높이
    slab("#A3A5A3", rampEnd, ARC.end, R - 0.1, tread + 0.02, () => Y);
    for (let d = rampEnd + 5; d < ARC.end; d += 6) slab("#8D908F", d, d + 0.25, R, tread, () => Y + 0.004); // 판석 줄눈
    for (const r of [5.85, 6.3]) slab("#8D908F", rampEnd, ARC.end, r, r + 0.02, () => Y + 0.004);
    const w = (lip - tread) / 3;
    for (let d = rampEnd; d < ARC.end - 0.1; d += 3) {
      const h = curb(d + 1.5) - Y;
      for (let k = 0; k < 3; k++) {
        const r = tread + w * (k + 0.5);
        const f = face(d + 1.5, (r * 3.1 * Math.PI) / 180, r);
        box(f, ["#A79C92", "#B7ADA3", "#CBC4B9"][k], f.len / 2, Y - 0.15, 0, f.len, 0.15 + (h * (k + 1)) / 3, w);
        box(f, "#7F766D", f.len / 2, Y + (h * (k + 1)) / 3 - 0.008, -w / 2 - 0.003, f.len, 0.012, 0.012); // 디딤판 모서리
      }
      // 길가 배수 덮개와 검은 고무 매트 (4223)
      const g = face(d + 1.5, (lip + 0.16) * 0.0505, lip + 0.16);
      const mat = Math.floor(d / 6) % 3 === 0;
      box(g, mat ? "#2C2E30" : "#77706A", g.len / 2, curb(d + 1.5) - 0.02, 0, g.len, 0.035, 0.2);
    }
    // 낮은 바닥은 땅보다 아래라 높이를 함수로 돌려줘요(숫자로 주면 땅 높이보다 낮아지지 않아요)
    ctx.flats.push(
      { poly: sector(rampEnd, ARC.end, R - 0.3, tread), y: () => Y },
      { poly: sector(rampEnd, ARC.end, tread, lip + 0.02), step: true, y: (x, z) => {
        const deg = ((Math.atan2(z - ARC.o[1], x - ARC.o[0]) * 180) / Math.PI + 360) % 360;
        const k = Math.min(3, Math.max(1, Math.ceil((Math.hypot(x - ARC.o[0], z - ARC.o[1]) - tread) / w)));
        return Y + ((curb(deg) - Y) * k) / 3;
      } },
    );
    // 경사로: 붉은 마당 높이에서 돌바닥까지
    const slope = (deg: number, x: number, z: number) => {
      const k = Math.min(1, Math.max(0, (rampEnd - deg) / (rampEnd - rampTop)));
      return Y * (1 - k) + (ground(x, z) + 0.036) * k;
    };
    slab("#B4B6B3", rampTop, rampEnd, R - 0.1, 7.05, slope);
    ctx.flats.push({ poly: sector(rampTop, rampEnd, R - 0.3, 7), y: (x, z) => slope(((Math.atan2(z - ARC.o[1], x - ARC.o[0]) * 180) / Math.PI + 360) % 360, x, z) });
    // 계단 왼쪽 끝을 막는 벽돌 옆벽 (4223)
    {
      const [a, b] = [at(ARC.end + 0.6, R - 0.05), at(ARC.end + 0.6, lip + 0.05)];
      const t: Pt = [Math.sin((ARC.end * Math.PI) / 180), -Math.cos((ARC.end * Math.PI) / 180)];
      const f = frame(a, b, t);
      const top = ground(...b) + 0.5;
      box(f, "#A5523F", f.len / 2, Y - 0.15, 0, f.len, top - Y + 0.15, 0.16);
      for (let k = 1; k * 0.12 < top - Y; k++) box(f, "#8C4433", f.len / 2, Y + k * 0.12, 0, f.len + 0.004, 0.012, 0.168);
      box(f, "#C9C7BF", f.len / 2, top, 0, f.len + 0.06, 0.05, 0.22);
      solid(f, 0, f.len, -0.08, 0.08);
    }

    // 둥근 벽 아래 두 층 높이 유리와 콘크리트 기둥, 튀어나온 현관 (4141·4221): 왼쪽 유리 – 기둥 – 현관 – 기둥 – 유리 순서
    const [P1, P2, GATE] = [211, 173.5, 192.5];
    const gh = F * 2.1;
    for (let d = rampEnd; d < ARC.end - 0.1; d += 7.1) curtain(face(d + 3.55, 0.68), 0, 0.68, Y - 0.1, Y + gh, 0.06, 1, 4, ["#2E3A41", "#38464E", "#27323A"], "#17191B");
    for (let d = rampEnd; d < ARC.end - 0.1; d += 7.1) {
      const f = face(d + 3.55, 0.72);
      box(f, "#B4694E", 0.36, Y + gh, 0.05, 0.72, 0.14, 0.2);
      box(face(d + 3.55, 0.68), "#2450B8", 0.34, Y + 0.62, 0.13, 0.62, 0.07, 0.02);
    }
    for (const d of [P1, P2]) {
      const [x, z] = at(d, R + 0.34);
      const c = new THREE.CylinderGeometry(0.2, 0.2, gh + 0.2, 16);
      c.translate(x, Y + gh / 2 - 0.05, z);
      put("#CFCCC3", c);
      block(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
    }
    const q = face(GATE, 1.74);
    box(q, "#23272A", 0.87, Y - 0.05, 0.3, 1.74, DOOR_H + 0.5, 0.56);
    door(q, 0.49, Y, 0.59, 0.74, 2, "#8E959A");
    door(q, 1.25, Y, 0.59, 0.74, 2, "#8E959A");
    sign(q, "인재개발처", 0.87, Y + DOOR_H + 0.24, 0.6, 0.22, "#F1F1EC");
    sign(q, "OFFICE OF CAREER DEVELOPMENT", 0.87, Y + DOOR_H + 0.1, 0.6, 0.07, "#C9CCCB");
    solid(q, 0, 1.74, 0, 0.62);
    // 왼쪽 기둥 앞 파란 안내판
    const b = face(P1 - 3, 0.46);
    box(b, "#2458B4", 0.23, Y, 0.62, 0.42, 1, 0.09);
    box(b, "#23272A", 0.23, Y + 1, 0.62, 0.42, 0.06, 0.1);
    sign(b, "CUK", 0.17, Y + 0.76, 0.67, 0.13, "#F4F6F8");
    sign(b, "대학일자리", 0.21, Y + 0.62, 0.67, 0.1, "#F4F6F8");
    sign(b, "플러스센터", 0.21, Y + 0.51, 0.67, 0.1, "#F4F6F8");
    solid(b, 0, 0.46, 0.5, 0.68);
    // 둥근 벽을 따라 한 글자씩. 현관 위에서 시작해 오른쪽 기둥 위에서 끝나요
    [..."5 안드레아관 A"].forEach((ch, i) => {
      if (ch !== " ") sign(face(209 - i * 4.4, 1), ch, 0.5, Y + gh + 0.5, 0.07, i ? 0.44 : 0.62, "#F1ECE0");
    });
    const [ex, ez] = at(196, R + 1);
    ctx.label("안드레아관 출입구 · 앞은 계단, 오른쪽은 경사로", new THREE.Vector3(ex, Y + 2.7, ez));

    // 노출 콘크리트 벽: 줄눈 구멍, 둥근 환기구, 창
    const hy = Math.min(ground(...at(120, R + 0.4)), ground(...at(rampEnd, R + 0.4)));
    const top = hy + F * 2.05;
    for (let d = 104; d < rampEnd; d += 8) {
      const f = face(d + 4, 0.77);
      box(f, "#A9ACAC", 0.385, hy - 0.3, 0.09, 0.78, top - hy + 0.3, 0.16);
      box(f, "#8D9091", 0.385, top - 0.34, 0.175, 0.78, 0.03, 0.02);
      for (const h of [0.5, 1.05, 1.6]) for (const u of [0.2, 0.58]) box(f, "#6F7374", u, hy + h, 0.175, 0.03, 0.03, 0.01);
    }
    for (const d of [116, 152]) kit.disc(face(d, 0.6), "#C9CDCE", 0.3, hy + 1.5, 0.2, 0.09, 0.08);
    const win = face(134, 1.2);
    box(win, "#24282B", 0.6, hy + 0.5, 0.2, 1.2, 0.72, 0.06);
    box(win, "#55636A", 0.6, hy + 0.56, 0.235, 1.06, 0.6, 0.02);
    // 경사로 난간(두 줄 손잡이). 양 끝이 열려 있어요. 벽 쪽 난간은 벽에 붙어 있어 길을 막지 않아요
    for (let d = 108; d < rampEnd; d += 4)
      for (const r of [6.95, R + 0.24]) {
        const f = face(d + 2, r * 0.0725, r);
        const y = d + 2 > rampTop ? slope(d + 2, ...at(d + 2, r)) : ground(...at(d + 2, r)) + 0.036;
        if (r > 6) box(f, "#C5C3BB", f.len / 2, Y - 0.1, 0, f.len, y - Y + 0.18, 0.2);
        for (const h of [0.36, 0.6]) box(f, "#C3CACD", f.len / 2, y + h, 0, f.len, 0.04, 0.04);
        box(f, "#B4BBBF", 0.05, y, 0, 0.05, 0.62, 0.05);
        if (r > 6) solid(f, 0, f.len, -0.05, 0.05);
      }
    // 벽돌 테두리 화단: 계단 끝과 경사로 사이 (4222)
    for (let d = 127; d < rampEnd; d += 5.5) {
      const f = face(d + 2.75, 0.78, 7.9);
      const y = ground(...at(d + 2.75, 7.9));
      box(f, "#9A4B3A", 0.39, y - 0.1, 0, 0.78, 0.42, 0.14);
      box(f, "#C9C7BF", 0.39, y + 0.32, 0, 0.8, 0.05, 0.2);
      solid(f, 0, 0.78, -0.75, 0.07);
      const [bx, bz] = at(d + 2.75, 7.45);
      bush(bx, bz, 0.3, "#5F7F4A");
    }
    {
      const f = frame(at(rampEnd, 7), at(rampEnd, 7.97), [Math.sin((rampEnd * Math.PI) / 180) * -1, Math.cos((rampEnd * Math.PI) / 180)]);
      const y = ground(...at(rampEnd, 7.9));
      box(f, "#9A4B3A", f.len / 2, Y - 0.1, 0, f.len, y + 0.32 - Y + 0.1, 0.14);
      box(f, "#C9C7BF", f.len / 2, y + 0.32, 0, f.len + 0.06, 0.05, 0.2);
      solid(f, 0, f.len, -0.07, 0.07);
    }
    arc("#8A6E4C", 127, rampEnd, 7.03, 7.9, 0.16);
    pine(...at(146, 7.45), 0.8, 21);
    const [lx, lz] = at(134, 6.4);
    ctx.label("안드레아관 출입구 경사로", new THREE.Vector3(lx, ground(lx, lz) + 1.7, lz));
    flush("andrea");
  }

  // ===== 마당과 마루광장 사이의 꺼진 틈 (4217·4222·4224): 양쪽은 콘크리트 옹벽과 난간, 바닥에서 소나무·전나무가 올라와요 =====
  {
    const { west, east, north, slope: rise, south, depth } = PIT;
    // 바닥 높이. 남쪽 끝은 비탈로 솔밭 땅과 만나요
    const floorY = (x: number, z: number) => ground(x, z) - depth * Math.min(1, Math.max(0, (south - z) / (south - rise)));
    const soil = markSnow(new THREE.MeshStandardMaterial({ color: "#7D6446", roughness: 1 }), SNOW_SOIL);
    {
      const n = 26;
      const g = new THREE.PlaneGeometry(1, 1, 5, n);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = north + ((south - north) * Math.floor(i / 6)) / n;
        const [a, b] = [edgeAt(west, z) - 0.25, edgeAt(east, z) + 0.05];
        const x = a + ((b - a) * (i % 6)) / 5;
        p.setXYZ(i, x, floorY(x, z) + (i % 6 && i % 6 < 5 ? rand(i) * 0.09 : 0), z);
      }
      g.computeVertexNormals();
      const bed = new THREE.Mesh(g, soil);
      soil.side = THREE.DoubleSide;
      bed.receiveShadow = true;
      ctx.scene.add(bed);
    }
    for (let z = north; z < south - 0.05; z += 0.9) block(edgeAt(west, z + 0.45) - 0.05, edgeAt(east, z + 0.45), z, Math.min(south, z + 0.9));
    // 옹벽. rail이면 위에 난간을 세워요
    const edge = (e: Pt[], from: number, to: number, rail: boolean) => {
      for (let i = 1; i < e.length; i++) {
        const [z0, z1] = [Math.max(from, e[i - 1][0]), Math.min(to, e[i][0])];
        if (z1 <= z0) continue;
        const f = frame([edgeAt(e, z0), z0], [edgeAt(e, z1), z1], [1, 0]);
        const n = Math.max(1, Math.round(f.len / 0.75));
        const w = f.len / n;
        for (let k = 0; k < n; k++) {
          const at = f.world((k + 0.5) * w, 0);
          const y = ground(...at);
          const lo = Math.min(floorY(...f.world(k * w, 0)), floorY(...f.world((k + 1) * w, 0))) - 0.15;
          box(f, ["#9B9A92", "#A1A098", "#95948C"][k % 3], (k + 0.5) * w, lo, 0, w + 0.004, y - lo + 0.02, 0.18);
          for (let h = y - 0.62; h > lo + 0.2; h -= 0.62) box(f, "#85847C", (k + 0.5) * w, h, 0, w + 0.004, 0.02, 0.186); // 거푸집 줄눈
          box(f, "#C3C0B7", (k + 0.5) * w, y + 0.02, 0, w + 0.02, 0.15, 0.26);
          if (!rail) continue;
          for (const h of [0.32, 0.46, 0.6, 0.76]) box(f, "#AEB7BD", (k + 0.5) * w, y + h, 0, w + 0.02, 0.03, 0.03);
          for (const u of k ? [k * w] : [0.03, f.len - 0.03]) box(f, "#98A3AA", u, y + 0.15, 0, 0.045, 0.62, 0.045);
        }
      }
    };
    edge(west, north, 32.7, true);
    edge(east, north, 33.5, true);
    edge(east, 33.5, south, false);
    // 북쪽 끝: 안드레아관 둥근 벽 밑의 기초
    {
      const [a, b] = [edgeAt(west, north), edgeAt(east, north)];
      const lo = floorY(b, north) - 0.15;
      cube("#95948C", (a + b) / 2, lo, north - 0.03, b - a + 0.2, ground(b, north) - lo + 0.06, 0.12);
    }
    // 바닥에 뿌리내린 나무. 위쪽만 두 바닥보다 높이 올라와요
    const trunkTo = (x: number, z: number, hex: string, r: number) => {
      const y = floorY(x, z);
      const h = ground(x, z) - y + 0.4;
      const g = new THREE.CylinderGeometry(r, r * 1.35, h, 7);
      g.translate(x, y + h / 2 - 0.1, z);
      put(hex, g);
    };
    // 전나무: 위로 갈수록 좁아지는 잎. 바닥에서부터 자라요
    const fir = (x: number, z: number, s: number, k: number) => {
      const y = floorY(x, z);
      const h = (ground(x, z) - y + 2.3 * s) / 6;
      const trunk = new THREE.CylinderGeometry(0.05 * s, 0.1 * s, h * 5, 6);
      trunk.translate(x, y + h * 2.4, z);
      put("#6E5442", trunk);
      [0.66, 0.62, 0.54, 0.43, 0.3, 0.17].forEach((r, c) =>
        ctx.needles.push({ at: [x, y + h * (c + 0.75), z], r: r * s, ry: h * 0.82, yaw: k + c, hex: ["#355C42", "#3B6446"][(k + c) % 2], tree: 1360 + k }),
      );
    };
    trunkTo(-31.75, 28.3, "#8A5A40", 0.14);
    pine(-31.75, 28.3, 1.2, 31);
    fir(-31.55, 26.3, 1, 1);
    fir(-31.95, 30.3, 1, 2);
    fir(-31.2, 33.2, 1.05, 3);
    trunkTo(-31.5, 31.6, "#7A5238", 0.1);
    maple(-31.5, 31.6, 1.05);
    trunkTo(-31.6, 27.3, "#7A5238", 0.09);
    maple(-31.6, 27.3, 0.9);
    // 바닥의 떨기나무와 낙엽
    [[-31.8, 25.7], [-32, 27.7], [-31.4, 29.1], [-32.4, 29.5], [-32.5, 31.2], [-31.2, 30.7], [-32.3, 32.2], [-30.6, 32.6], [-30.3, 33.9], [-30, 35]].forEach(([x, z], k) => {
      const r = 0.27 + rand(k + 60) * 0.12;
      const g = new THREE.IcosahedronGeometry(r, 0);
      g.scale(1.2, 0.85, 1);
      g.translate(x, floorY(x, z) + r * 0.45, z);
      put(["#5F7F4A", "#7A7448", "#6A7F48"][k % 3], g);
    });
    // 마루광장 쪽 난간 앞 네모난 회색 상자 (4217)
    cube("#A9ABA9", -30.7, ground(-30.7, 32.9) - 0.1, 32.15, 0.5, 0.62, 0.4);
    flush(null);
  }

  // ===== 컨벤션센터 뒷문 (4225): 벽돌 벽, 철제 유리 차양, 문 앞 두 단 =====
  {
    const q = frame([-39.45, 33.47], [-33.3, 32.7], [0, -1]);
    const du = q.u(-36.95, 33.16);
    const y = ground(...q.world(du, 0.9));
    const top = Math.max(y + 2.3, Math.min(ctx.tops.convention, y + 3.2));
    box(q, "#9E4A39", q.len / 2, y - 0.3, 0.03, q.len, top - y + 0.3, 0.08);
    for (const h of [0.28, DOOR_H + 0.62]) box(q, "#C58A66", q.len / 2, y + h, 0.075, q.len, 0.16, 0.02);
    box(q, "#C9CBCB", q.len / 2, top, 0.05, q.len + 0.1, 0.1, 0.24);
    const wu = du + 1.35;
    // 뒷문 왼쪽은 벽이 앞으로 나와 있어요
    const jut = q.u(-35.95, 33.03);
    box(q, "#9E4A39", jut / 2, y - 0.3, 0.25, jut, top - y + 0.3, 0.5);
    for (const h of [0.28, DOOR_H + 0.62]) box(q, "#C58A66", jut / 2, y + h, 0.255, jut + 0.02, 0.16, 0.52);
    box(q, "#C9CBCB", jut / 2, top, 0.27, jut + 0.05, 0.1, 0.56);
    solid(q, 0, jut, 0, 0.5);
    door(q, du, y + 0.2, 0.08, 1.02, 2, "#C9CDCE");
    box(q, "#D5D8D8", wu, y + 0.72, 0.09, 1, 0.92, 0.05);
    box(q, "#8FA9B0", wu, y + 0.98, 0.12, 0.88, 0.6, 0.02);
    for (const s of [-0.22, 0.22]) box(q, "#8FA9B0", wu + s, y + 0.78, 0.12, 0.4, 0.15, 0.02);
    const mid = (jut + q.len) / 2;
    const half = (q.len - jut) / 2;
    box(q, "#6A6D6E", mid, y - 0.4, 0.4, half * 2, 0.5, 0.8);
    box(q, "#5B5E60", mid, y + 0.1, 0.28, half * 2 - 0.05, 0.1, 0.56);
    solid(q, mid - half, mid + half, 0, 0.8); // 두 단이라 바퀴로는 못 올라가요
    box(q, "#B9C6C8", mid, y + DOOR_H + 0.42, 0.45, half * 2 + 0.15, 0.04, 0.85);
    for (let k = 0; k < 10; k++) box(q, "#7E8688", mid - half + (k * half) / 4.5, y + DOOR_H + 0.33, 0.42, 0.05, 0.09, 0.8);
    ctx.label("컨벤션센터 뒷문 · 문 앞 계단 두 단", new THREE.Vector3(-37.6, y + 1.9, 31.9));
    // 회색 돌길(glass-bridge.ts) 옆 흰 난간
    for (let z = 27; z < 30.6; z += 0.9) {
      const g = ground(-41, z + 0.45);
      cube("#A6A49B", -41.2, g - 0.2, z + 0.45, 0.2, 0.32, 0.92);
      for (const h of [0.34, 0.5, 0.72]) cube("#E6E5DF", -41.2, g + h, z + 0.45, 0.04, 0.035, 0.92);
      cube("#E6E5DF", -41.2, g, z, 0.06, 0.74, 0.06);
    }
    block(-41.3, -41.1, 27, 34.6);
    flush("kimsuhwan");
  }
}
