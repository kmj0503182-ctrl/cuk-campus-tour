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
export const BAMBINO = { deck: 9.62, path: [-18.95, -17.2] as Pt };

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
    drape("#7E8385", -39.9, -36.4, 10.35, 10.6, 0.055); // 배수로 덮개
    for (let x = -39.8; x < -36.5; x += 0.14) drape("#4E5254", x, x + 0.05, 10.39, 10.56, 0.06);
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
      const g = new THREE.IcosahedronGeometry(s, 0);
      g.scale(0.85, 1.35, 0.85);
      g.translate(bx, y + 2.9, z);
      put(z === -1.6 ? "#9AA067" : "#B0905C", g);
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
    // 믿음의길에서 이어지는 낮은 크림색 옹벽과 난간. 그 위는 돌과 솔숲
    const [w0, w1] = [-44.7, x0 + 0.05];
    for (let x = w0; x < w1 - 0.01; x += 0.8) {
      const c = Math.min(x + 0.4, w1 - 0.4);
      const y = ground(c, 8.15);
      cube("#DDD5BF", c, y - 0.2, 8.15, 0.81, 0.62, 0.26);
      for (const h of [0.58, 0.72]) cube("#B9C0C4", c, y + h, 8.15, 0.81, 0.03, 0.03);
      cube("#B9C0C4", c, y + 0.4, 8.15, 0.035, 0.34, 0.035);
    }
    // 옹벽 위로 두 단 쌓인 바위. 성당 쪽으로 갈수록 낮아져요 (파노라마 4139)
    for (let x = -58.4; x < w1 - 0.3; x += 0.78) {
      const s = x < -54 ? 0.75 : 1;
      rock(x, 7.5, (0.38 + rand(x) * 0.12) * s, Math.round(x * 3), 0.1);
      rock(x + 0.4, 6.95, (0.4 + rand(x * 5) * 0.14) * s, Math.round(x * 3) + 1, 0.42 * s);
    }
    block(-58.9, w1, 6.6, 7.95);
    block(w0, w1, 7.9, 8.3);
    drape("#7F9A62", -46, x0 - 0.65, -8.6, 7.4, 0.03);
    const pine = (x: number, z: number, s: number) => {
      const y = ground(x, z);
      const trunk = new THREE.CylinderGeometry(0.07 * s, 0.12 * s, 2.3 * s, 6);
      trunk.translate(x, y + 1.15 * s, z);
      put("#8A5A40", trunk);
      cube("#C9A766", x, y + 0.5 * s, z, 0.24 * s, 0.22 * s, 0.24 * s); // 겨울 짚 싸개
      [[0, 2.5, 0, 0.8], [0.45, 2.15, 0.2, 0.55], [-0.4, 2.0, -0.25, 0.5]].forEach(([ox, oy, oz, r], k) => {
        const g = new THREE.IcosahedronGeometry(r * s, 0);
        g.scale(1.15, 0.55, 1.15);
        g.translate(x + ox * s, y + oy * s, z + oz * s);
        put(k ? "#4F7A4E" : "#446E48", g);
      });
      ctx.post(x, z, ctx.tree(0.12 * s, 2.4 * s, 0.9 * s, 0.6 * s));
    };
    for (const [x, z, s] of [[-41.4, 6.1, 1], [-43.2, 5.2, 1.15], [-41, 3.4, 1.1], [-44.6, 2.9, 1], [-42.6, 1.4, 1.2], [-41.1, -0.6, 1], [-44, -1.4, 1.1], [-42.3, -3.3, 1.05], [-41.2, -5.6, 1.1], [-44.2, -5.2, 1]]) pine(x, z, s);
    // 광장 뒤 솔숲은 성당 쪽까지 이어져요 (파노라마 4139)
    drape("#7F9A62", -59, -46, -1.6, 7.4, 0.03);
    for (const [x, z, s] of [[-46.6, 5.4, 1.15], [-48.4, 3.6, 1.2], [-49.8, 5.3, 1.05], [-50.6, 1.6, 1.2], [-53.6, 4.6, 1.1], [-54.6, 1.8, 1.15], [-56.2, 5, 0.95], [-47.4, 0.6, 1.1], [-57.6, 2.6, 0.95]]) pine(x, z, s);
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
      const [g0, g1] = [-38, -33.2];
      drape("#A08A58", g0, g1, 13.5, 14.4, 0.05);
      for (let x = g0; x < g1 - 0.01; x += 0.6) {
        cube("#DADBD8", x + 0.3, ground(x + 0.3, 13.45) - 0.1, 13.45, 0.61, 0.22, 0.1);
        rock(x + 0.3, 13.8, 0.27 + rand(x) * 0.09, Math.round(x * 5));
      }
      cube("#DADBD8", g0, ground(g0, 13.95) - 0.1, 13.95, 0.1, 0.22, 1);
      for (const [x, s] of [[-37, 0.62], [-35.6, 0.75], [-34.2, 0.66]] as Pt[]) {
        const y = ground(x, 14.15);
        const trunk = new THREE.CylinderGeometry(0.05, 0.09, 1.1 * s, 6);
        trunk.rotateZ(0.18);
        trunk.translate(x, y + 0.5 * s, 14.15);
        put("#A9764F", trunk);
        for (const [ox, oy, r] of [[-0.1, 1.2, 0.62], [0.4, 1, 0.4], [-0.5, 0.95, 0.38]]) {
          const g = new THREE.IcosahedronGeometry(r * s, 0);
          g.scale(1.2, 0.55, 1);
          g.translate(x + ox * s, y + oy * s + 0.1, 14.15);
          put(ox > 0 ? "#6E8A45" : "#5D7D42", g);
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
    door(e, eu, ey, 0.1, 1.1, 2, "#8E959A");
    box(e, "#E9E8E2", eu, ey + 1.95, 0.35, 1.7, 0.07, 0.7);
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
    for (const x of [-32.6, -28.4, -24.2, -20.6]) bollard(x, z1 + 0.22);
    flush(null);
  }

  // ===== 밤비노관 3층 출입구: 남색 벽과 이름, 바깥 계단, 난간 있는 진입로 (4154) =====
  if (polys.bambino) {
    const D = BAMBINO.deck;
    const f = frame([-17, -7.3], [-19.6, -9.5], [0.65, -0.76]);
    const top = Math.max(tops.bambino, D + 2.35);
    const y0 = ground(-18, -8.6) - 0.3;
    // 언덕 쪽으로 난 출입구 덩어리
    box(f, "#EFEEE8", f.len / 2, y0, -0.6, f.len, D - y0, 1.2);
    box(f, "#EFEEE8", f.len / 2, D, -0.75, f.len, top - D, 0.9);
    box(f, "#C9C6BC", f.len / 2, top, -0.72, f.len + 0.1, 0.09, 1);
    // 남색 벽(바깥에서 볼 때 오른쪽)과 이름. frame의 u는 바깥에서 볼 때 왼쪽에서 오른쪽
    const nu = f.len - 1.05;
    box(f, "#22377A", nu, D, -0.27, 1.9, top - D + 0.55, 0.14);
    sign(f, "8 밤비노관", nu, top + 0.22, -0.17, 0.42, "#E3E5EA");
    // 문과 그 위 노출 콘크리트 처마, 왼쪽 기둥벽
    door(f, 0.95, D, -0.28, 1.2, 2, "#7F9A95");
    box(f, "#D8D5CB", 0.95, D + 1.95, 0.1, 1.75, 0.14, 1);
    box(f, "#B9B5AA", 0.08, D - 0.4, 0.1, 0.22, top - D + 0.5, 1);
    solid(f, 0, 0.2, -0.3, 0.6);
    // 벽을 따라 옥상으로 오르는 계단
    for (let k = 0; k < 8; k++) box(f, "#E9E7DF", f.len - 0.15 - k * 0.22, D + 0.55 + k * 0.2, 0.02, 0.24, 0.16, 0.42);
    box(f, "#E9E7DF", f.len - 0.05, D + 0.46, 0.02, 0.5, 0.1, 0.5);
    for (let k = 0; k <= 4; k++) box(f, "#26292C", f.len - 0.15 - k * 0.42, D + 0.72 + k * 0.38, 0.24, 0.03, 0.5, 0.03);
    // 문 앞 바닥과 길에서 들어오는 3층 통로. 위로 걸어 들어갈 수 있어요 (2026-12-29 사용자 확인)
    const [px0, px1] = BAMBINO.path;
    const porch: Pt[] = [f.world(0.2, -0.28), f.world(f.len, -0.28), f.world(f.len, 0.95), f.world(0.2, 0.95)];
    const way = rect(px0, px1, -12.6, -9.2);
    ctx.flats.push({ poly: porch, y: D }, { poly: way, y: D });
    for (const poly of [porch, way]) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 0.22, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      g.translate(0, D - 0.2, 0);
      put("#BDB9AE", g);
    }
    // 길을 받치는 콘크리트 옹벽: 뒷마당 쪽 두 면
    const yard = ground(-21, -11) - 0.3;
    cube("#B4B0A5", px0 - 0.12, yard, -11, 0.26, D - 0.02 - yard, 3.1);
    cube("#B4B0A5", -16, yard, -7.72, 1.7, D + 0.22 - yard, 0.3);
    const rail = (a: Pt, b: Pt) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const r = frame(a, b, [1, 0]);
      for (const h of [0.2, 0.36, 0.55]) box(r, "#26292C", len / 2, D + h, 0, len, 0.03, 0.03);
      for (let k = 0; k <= Math.round(len / 0.6); k++) box(r, "#26292C", (len * k) / Math.round(len / 0.6), D, 0, 0.035, 0.57, 0.035);
    };
    const corner = f.world(f.len, 0.95);
    const inner = f.world(0.2, 0.95);
    rail([px0, -12.5], [px0, corner[1]]);
    rail([px1, -12.5], [px1, -9.4]);
    rail([px1, -9.4], inner);
    rail([-16.8, -7.9], [-15.3, -7.9]);
    ctx.props.push(rect(px0 - 0.06, px0, -12.5, corner[1]), rect(px1, px1 + 0.06, -12.5, -9.4), [[px1, -9.4], inner, [inner[0] + 0.05, inner[1] + 0.05], [px1 + 0.06, -9.4]]);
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

  // ===== 안드레아관 김수환관 쪽 출입구 (4141): 둥근 벽 아래 짙은 유리, 콘크리트 기둥, 이름 =====
  if (polys.andrea) {
    const [ox, oz, R] = [-32.9, 19.9, 5.36];
    const at = (deg: number, r: number): Pt => [ox + Math.cos((deg * Math.PI) / 180) * r, oz + Math.sin((deg * Math.PI) / 180) * r];
    // 각도 deg 자리에서 벽에 닿는 면(가운데가 u = w/2)
    const face = (deg: number, w: number) => {
      const n = at(deg, 1).map((v, i) => v - [ox, oz][i]) as Pt;
      const c = at(deg, R);
      return frame([c[0] - (n[1] * w) / 2, c[1] + (n[0] * w) / 2], [c[0] + (n[1] * w) / 2, c[1] - (n[0] * w) / 2], n);
    };
    const gy = Math.min(...[190, 215, 240].map((d) => ground(...at(d, R + 0.4))));
    const h = F * 2.1;
    for (let d = 190; d < 246; d += 7) curtain(face(d + 3.5, 0.68), 0, 0.68, gy - 0.1, gy + h, 0.06, 1, 4, ["#2E3A41", "#38464E", "#27323A"], "#17191B");
    for (let d = 188; d < 250; d += 7) box(face(d + 3.5, 0.72), "#B4694E", 0.36, gy + h, 0.05, 0.72, 0.14, 0.2);
    for (const d of [197, 219, 241]) {
      const [x, z] = at(d, R + 0.34);
      const c = new THREE.CylinderGeometry(0.2, 0.2, h + 0.2, 14);
      c.translate(x, gy + h / 2 - 0.05, z);
      put("#CFCCC3", c);
      block(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
    }
    const q = face(208, 1.9);
    const qy = ground(...q.world(0.95, 0.6));
    box(q, "#23272A", 0.95, qy - 0.05, 0.3, 1.9, DOOR_H + 0.35, 0.5);
    door(q, 0.95, qy, 0.56, 1.6, 4, "#8E959A");
    sign(q, "인재개발처", 0.95, qy + DOOR_H + 0.13, 0.57, 0.2, "#F1F1EC");
    solid(q, 0, 1.9, 0, 0.6);
    const s = face(229, 0.5);
    box(s, "#1F3F8F", 0.25, ground(...s.world(0.25, 0.5)), 0.42, 0.42, 0.95, 0.1);
    // 둥근 벽을 따라 한 글자씩
    [..."5 안드레아관 A"].forEach((ch, i) => {
      if (ch !== " ") sign(face(236 - i * 4.4, 1), ch, 0.5, gy + h + 0.5, 0.07, i ? 0.44 : 0.62, "#F1ECE0");
    });
    ctx.label("안드레아관 출입구 · 김수환관 방향", new THREE.Vector3(...([at(222, R + 1)[0], gy + 2.6, at(222, R + 1)[1]] as [number, number, number])));
    flush("andrea");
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

  // ===== 마리아관 동쪽: 긴 경사로, 유리 계단실, 학생군사교육단 출입구 (4177~4179) =====
  if (polys.maria) {
    const top = tops.maria;
    const w = frame([-9.6, 14.8], [-9.1, 21.1], [1, 0]);
    const L = 0.24;
    // 문 앞 참과 경사로
    const [z0, z1, z2] = [15.75, 17, 20.7];
    const [x0, x1] = [-9.35, -8.15];
    const cx = -8.62;
    put("#A9A7A0", sheet(x0, x1, z0, z1, L));
    platforms.push({ poly: rect(x0, x1, z0 + 0.12, z1), lift: L });
    for (const r of [rect(x0, x1, z0 - 0.02, z0 + 0.12), rect(x1 - 0.1, x1 + 0.05, z0, z1)]) platforms.push({ poly: r, lift: L, step: true });
    cube("#8E9094", (x0 + x1) / 2, ground(-8.7, z0) - 0.2, z0 + 0.03, x1 - x0, L + 0.19, 0.08);
    walkways.push({ pts: [[cx, z2], [cx, z1]], half: 0.42, lift: 0.03, liftTo: L });
    const n = 10;
    for (let k = 0; k < n; k++) {
      const z = z2 - ((z2 - z1) * (k + 0.5)) / n;
      const y = ground(cx, z) + 0.03 + (L - 0.03) * ((k + 0.5) / n);
      const len = (z2 - z1) / n + 0.02;
      cube("#B9B9B5", cx, y - 0.3, z, 0.84, 0.3, len);
      for (const s of [-1, 1]) {
        const x = cx + s * 0.47;
        cube("#7D8088", x, y - 0.35, z, 0.1, 0.45, len);
        for (const h of [0.34, 0.56]) cube("#C4CACD", x, y + h, z, 0.035, 0.035, len);
        if (k % 2 === 0) cube("#C4CACD", x, y, z, 0.035, 0.58, 0.035);
      }
    }
    drape("#9A4A41", -8, -7.3, 15.2, 20.9, 0.035); // 붉은 보행 띠
    drape("#E9E9E4", -7.3, -7.22, 15.2, 20.9, 0.037);
    const du = w.u(-9.5, 16.35);
    const dy = ground(-9.2, 16.35) + L;
    door(w, du, dy, 0.03, 1.15, 2, "#A9AFB3");
    box(w, "#EDEBE4", du, dy + 1.88, 0.3, 1.6, 0.14, 0.6);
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
    door(r, 0.55, ry + 0.24, 0.05, 0.9, 2, "#8E959A");
    box(r, "#EDEBE4", 1.2, ry, 0.12, 0.16, 2.05, 0.16);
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
