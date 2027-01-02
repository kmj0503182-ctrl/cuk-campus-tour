// 접근성 현장조사 사진(배리어프리 맵 폴더: 이동경로조사 2026-11, 학생 제공 사진 2024-05)에 나온 출입구 둘레 시설.
// 위치는 사진 속 배경을 위성지도와 맞춰 잡은 어림값이에요 (2026-12-24).
import * as THREE from "three";
import { DOOR_H, type FacadeKit } from "./facades";
import { bushShape, rockShape } from "./shrubs";
import { buildPinewood } from "./pinewood";
import { buildAndrea, forecourtDrop } from "./andrea";
import { buildUnderpassFront } from "./underpass";
import { buildCafes } from "./cafes";
import { buildRotcLot } from "./rotc-lot";
import { buildGlassBridge } from "./glass-bridge";
import { buildFieldDetails } from "./field-details";
import { buildMariaHill } from "./maria-hill";
import { buildVirtusStairs } from "./virtus-stairs";
import { buildPhotoDetails, COUNSEL } from "./photo-details";

type Pt = [number, number];
export type Walkway = { pts: Pt[]; half: number; lift: number; liftTo?: number; tread?: number };
export type Platform = { poly: Pt[]; lift: number; step?: boolean };

export const LIBRARY_DOOR = { x: 32.2, lift: 0.3 }; // 정문은 계단 여섯 단 위
export const MICHAEL_DOOR = { x: 12.3, lift: 0.1 }; // 정문 앞은 한 단 높은 돌바닥
export const CHURCH_SQUARE = { x: [-61.3, -39] as Pt, z: [8.2, 22.6] as Pt };

// 예수성심광장의 울퉁불퉁한 돌길. 기숙사 쪽 네모(DECK)는 L만큼 높고, 동쪽·남쪽 가장자리는 턱 없이 낮아져요
const COBBLE = { x: [-61.6, -45.4] as Pt, z: [8.5, 14.6] as Pt, deck: [-59, -47.8] as Pt, end: 20 };
export const onCobble = (x: number, z: number) =>
  (x > COBBLE.x[0] && x < COBBLE.x[1] && z > COBBLE.z[0] && z < COBBLE.z[1]) || (x > COBBLE.x[0] && x < COBBLE.deck[1] && z >= COBBLE.z[1] && z < COBBLE.end);

export function buildAccessDetails(kit: FacadeKit) {
  const { ctx, frame, box, post, disc, solid, door, curtain, sign, cube, ring, put, flush } = kit;
  const { polys, ground, platforms, walkways } = ctx;

  const rect = (x0: number, x1: number, z0: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const block = (x0: number, x1: number, z0: number, z1: number) => ctx.props.push(rect(x0, x1, z0, z1));
  const step = (x0: number, x1: number, z0: number, z1: number, lift: number, wall = true) => platforms.push({ poly: rect(x0, x1, z0, z1), lift, step: wall });
  // 땅을 따라 깔리는 바닥
  const sheet = (x0: number, x1: number, z0: number, z1: number, lift: number | ((x: number, z: number) => number), cell = 0.6) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.ceil((x1 - x0) / cell)), Math.max(1, Math.ceil((z1 - z0) / cell)));
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      pos.setY(i, ground(x, z) + (typeof lift === "number" ? lift : lift(x, z)) - forecourtDrop(x, z, 0.85));
    }
    return g;
  };
  const drape = (hex: string, x0: number, x1: number, z0: number, z1: number, lift = 0.035) => put(hex, sheet(x0, x1, z0, z1, lift));
  // 돌·벽돌 무늬가 있는 바닥(무늬 한 장 = span칸)
  const paved = (tex: THREE.CanvasTexture, span: number, list: { r: [number, number, number, number]; lift: number | ((x: number, z: number) => number) }[]) => {
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    for (const { r, lift } of list) {
      const g = sheet(...r, lift);
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / span, -pos.getZ(i) / span);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      ctx.scene.add(mesh);
    }
  };
  const pattern = (size: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const rand = (n: number) => {
    const v = Math.sin(n * 91.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const bush = (x: number, z: number, r: number, hex = "#5F8A4C") => {
    const g = bushShape(r, x + z);
    g.scale(1.2, 0.8, 1);
    g.translate(x, ground(x, z) + r * 0.45, z);
    put(hex, g);
    ctx.post(x, z, r + 0.15);
  };
  const board = (hex: string, text: string, x: number, z: number, yaw: number, h: number, w: number, color: string, y = 0.3) => {
    const out: Pt = [Math.sin(yaw), Math.cos(yaw)];
    const f = frame([x - out[1] * (w / 2), z + out[0] * (w / 2)], [x + out[1] * (w / 2), z - out[0] * (w / 2)], out);
    const gy = ground(x, z);
    box(f, "#8B9299", w / 2, gy, 0, 0.06, y + 0.1, 0.06);
    box(f, hex, w / 2, gy + y, 0, w, h, 0.07);
    if (text) sign(f, text, w / 2, gy + y + h * 0.62, 0.05, Math.min(h * 0.5, (w / text.length) * 1.05), color);
  };
  // 검정·노랑 띠를 두른 콘크리트 블록
  const stopper = (x: number, z: number, stripe: string | null, s = 0.3) => {
    const y = ground(x, z);
    cube("#C6C4BC", x, y, z, s, s * 0.95, s);
    if (stripe) {
      cube("#2A2C2E", x, y + s * 0.6, z, s + 0.02, s * 0.24, s + 0.02);
      for (const k of [-0.3, 0, 0.3]) {
        cube(stripe, x + k * s, y + s * 0.6, z, s * 0.16, s * 0.25, s + 0.03);
        cube(stripe, x, y + s * 0.6, z + k * s, s + 0.03, s * 0.25, s * 0.16);
      }
    }
    block(x - s / 2, x + s / 2, z - s / 2, z + s / 2);
  };

  // ===== 중앙도서관 정문: 계단 여섯 단과 오른쪽 경사로, 광장 바닥 =====
  if (polys.library) {
    const { x: dx, lift: L } = LIBRARY_DOOR;
    const z0 = -40.35;
    const z1 = -38.55;
    const n = 6;
    const run = 0.22;
    const [a0, a1] = [dx - 2.35, dx + 2.35];
    const rx = a1 + 0.72; // 경사로 가운데
    const h = 0.5;
    const top = ground(dx, z1) + L;
    put("#C9C6BE", sheet(a0, a1, z0, z1, L, 0.9));
    put("#C9C6BE", sheet(a1, rx + h, z0, z1 - 0.35, L, 0.9));
    platforms.push({ poly: rect(a0, a1, z0, z1), lift: L }, { poly: rect(a1, rx + h, z0, z1 - 0.35), lift: L });
    for (let k = 0; k < n; k++) {
      const s0 = z1 + k * run;
      const lift = (L * (n - k)) / (n + 1);
      // 좌우로 기운 땅에 낮은 단이 묻히지 않게 디딤판도 땅을 따라가요
      const tread = (hex: string, z: number, y0: number, y1: number, d: number) => {
        const g = new THREE.BoxGeometry(a1 - a0, y1 - y0, d, 12);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setXYZ(i, dx + pos.getX(i), ground(dx + pos.getX(i), s0) + (pos.getY(i) > 0 ? y1 : y0), z + pos.getZ(i));
        put(hex, g);
      };
      if (!k) tread("#C9C6BE", z1 - 0.045, -0.2, L + 0.003, 0.1); // 맨 윗단 앞면. 없으면 바닥판 밑으로 풀밭이 비쳐요
      tread(k % 2 ? "#BDB9B0" : "#C9C6BE", s0 + run / 2, -0.2, lift, run + 0.01);
      tread("#8E8B84", s0 + run + 0.005, lift - 0.02, lift + 0.005, 0.02);
      step(a0, a1, s0, s0 + run, lift);
    }
    const end = z1 + n * run;
    // 계단 옆 낮은 돌벽
    for (const s of [a0 - 0.13, a1 + 0.13]) {
      for (let k = 0; k < 8; k++) {
        const z = z1 - 0.3 + ((end - z1 + 0.3) * (k + 0.5)) / 8;
        cube("#D5D2CA", s, ground(s, z) - 0.2, z, 0.2, 0.2 + (L * (8 - k)) / 8 + 0.2, (end - z1 + 0.3) / 8 + 0.01);
      }
      block(s - 0.1, s + 0.1, s < dx ? z0 : z1 - 0.3, end);
    }
    // 경사로와 양쪽 난간
    const from = -35.2;
    block(rx + h, rx + h + 0.16, z0, from);
    block(rx - h - 0.17, rx - h - 0.15, end, from + 0.1); // 광장 쪽 옆벽. 얇아서 길찾기 격자가 건너뛰지 않게 따로 막아요
    const to = z1 - 0.35;
    walkways.push({ pts: [[rx, from], [rx, to]], half: h, lift: 0.03, liftTo: L });
    const m = 12;
    for (let k = 0; k < m; k++) {
      const z = from + ((to - from) * (k + 0.5)) / m;
      const d = Math.abs(to - from) / m;
      const y = ground(rx, z) + 0.03 + (L - 0.03) * ((k + 0.5) / m);
      cube(k % 2 ? "#BEBBB3" : "#C6C3BB", rx, y - 0.3, z, h * 2, 0.3, d + 0.01);
      for (const o of [-1, 1]) {
        const x = rx + o * (h + 0.08);
        cube("#D5D2CA", x, y - 0.35, z, 0.16, 0.6, d + 0.01);
        cube("#AEB4B8", x - o * 0.1, y + 0.34, z, 0.045, 0.045, d + 0.02);
      }
    }
    bush(rx + 1.1, -38.2, 0.55, "#8E3F35");
    bush(rx + 1.3, -37, 0.5);
    bush(a0 - 0.9, -38.3, 0.6, "#8E3F35");
    bush(a0 - 1.9, -38.6, 0.5);
    ctx.label("도서관 정문 경사로 · 다소 가팔라요", new THREE.Vector3(rx, top + 1.5, -36.6));
    // 광장: 가운데 회색 돌길, 양옆 갈색 벽돌, 낮은 바닥분수 판과 둥근 볼라드
    drape("#CFCBC2", 30.5, 34, -35.2, -28.75);
    drape("#CFCBC2", 28.6, 37.4, end, -33.2, 0.03);
    drape("#B9A592", 27.4, 30.5, -33.2, -28.75);
    drape("#B9A592", 34, 37.2, -33.2, -28.75);
    drape("#DAD6CC", 30.8, 33.7, -33, -30.9, 0.07);
    for (const [bx0, bx1, bz0, bz1] of [[30.7, 33.8, -33.1, -32.98], [30.7, 33.8, -30.92, -30.8], [30.7, 30.82, -33.1, -30.8], [33.68, 33.8, -33.1, -30.8]]) cube("#AFA99D", (bx0 + bx1) / 2, ground((bx0 + bx1) / 2, bz0) - 0.05, (bz0 + bz1) / 2, bx1 - bx0, 0.15, bz1 - bz0);
    platforms.push({ poly: rect(30.7, 33.8, -33.1, -30.8), lift: 0.06 });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) cube("#8E8A80", 31.1 + i * 0.46, ground(31.1 + i * 0.46, -32.6 + j * 0.46) + 0.06, -32.6 + j * 0.46, 0.09, 0.02, 0.09);
    for (const [x, z] of [[30.4, -33.3], [32.2, -33.4], [34.1, -33.3], [30.4, -30.6], [32.2, -30.5], [34.1, -30.6]] as Pt[]) {
      const f = frame([x - 1, z], [x + 1, z], [0, 1]);
      post(f, "#A5A49C", 1, ground(x, z), 0, 0.14, 0.32, 12);
      post(f, "#E3B02C", 1, ground(x, z) + 0.25, 0, 0.145, 0.03, 12);
      block(x - 0.14, x + 0.14, z - 0.14, z + 0.14);
    }
    // 지혜의길 차도, 노란 길가 선, 횡단보도
    drape("#8F9193", 4.5, 41, -28.5, -26.95, 0.03);
    for (const [a, b] of [[4.5, 10.9], [13.7, 41]]) drape("#E3B02C", a, b, -28.36, -28.28, 0.045);
    for (let k = 0; k < 5; k++) drape("#F4F4F1", 23, 24.7, -28.2 + k * 0.26, -28.06 + k * 0.26, 0.047);
    // 지혜의길과 만나는 연석. 서쪽 끝에만 낮춘 턱이 있어요
    const [c0, c1] = [26.9, 38.4];
    for (let x = c0; x < c1; x += 0.8) cube("#C9CCCB", x + 0.4, ground(x + 0.4, -28.65) - 0.1, -28.65, 0.78, 0.17, 0.16);
    step(c0, c1, -28.74, -28.56, 0.07);
    drape("#D9D6CC", 25.2, 26.8, -29.1, -28.3, 0.045);
    for (let k = 0; k < 4; k++) cube("#E9B32C", 25.45 + k * 0.36, ground(25.45 + k * 0.36, -29) + 0.045, -29, 0.32, 0.015, 0.2);
    ctx.label("도서관 앞 광장 · 턱을 낮춘 진입로", new THREE.Vector3(26, ground(26, -28.7) + 1.5, -28.7));
    flush("library");
  }

  // ===== 미카엘관 앞: 한 단 높은 돌바닥, 양쪽 경사로, 이름돌, 진입로 =====
  if (polys.michael) {
    const p = ring("michael");
    const f = frame(p[2], p[3], [0, 1]);
    const { x: dx, lift: L } = MICHAEL_DOOR;
    const du = f.u(dx, -42.3);
    const [u0, u1, O] = [-4.2, f.len, 2];
    const poly = (a: number, b: number, c: number, d: number): Pt[] => [f.world(a, c), f.world(b, c), f.world(b, d), f.world(a, d)];
    const floor = (hex: string, a: number, b: number, c: number, d: number, lift: (o: number) => number) => {
      const g = new THREE.PlaneGeometry(b - a, d - c, Math.max(1, Math.ceil((b - a) / 0.7)), Math.max(1, Math.ceil((d - c) / 0.4)));
      g.rotateX(-Math.PI / 2);
      g.translate((a + b) / 2, 0, (c + d) / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const [u, o] = [pos.getX(i), pos.getZ(i)];
        const [x, z] = f.world(u, o);
        pos.setXYZ(i, x, ground(x, z) + lift(o), z);
      }
      put(hex, g);
    };
    floor("#CDC4BB", u0, u1, 0, O, () => L);
    floor("#A9A8A5", du - 2, du + 2, O - 0.6, O - 0.1, () => L + 0.012);
    platforms.push({ poly: poly(u0, u1, 0, O - 0.14), lift: L });
    for (const [a, b] of [[u0 - 0.02, u0 + 0.12], [u1 - 0.12, u1 + 0.02]]) platforms.push({ poly: poly(a, b, 0, O), lift: L, step: true });
    const ramps: [number, number, "wood" | "stone"][] = [[-2.9, -1.2, "wood"], [u1 - 1.6, u1 - 0.4, "stone"]];
    // 앞턱은 경사로 자리만 비워요
    const cuts = [u0, ramps[0][0], ramps[0][1], ramps[1][0], ramps[1][1], u1];
    for (let k = 0; k < cuts.length; k += 2) {
      const [a, b] = [cuts[k], cuts[k + 1]];
      platforms.push({ poly: poly(a, b, O - 0.14, O + 0.02), lift: L, step: true });
      for (let u = a; u < b - 0.01; u += 0.8) {
        const w = Math.min(0.8, b - u);
        const [x, z] = f.world(u + w / 2, O);
        box(f, "#B9A698", u + w / 2, ground(x, z) - 0.15, O - 0.05, w, L + 0.17, 0.12);
      }
    }
    for (const [a, b, kind] of ramps) {
      const c = (a + b) / 2;
      const far = kind === "wood" ? 1.5 : 1.1;
      platforms.push({ poly: poly(a, b, O - 0.14, O), lift: L });
      walkways.push({ pts: [f.world(c, O + far), f.world(c, O)], half: (b - a) / 2, lift: 0.02, liftTo: L });
      const n = kind === "wood" ? 9 : 4;
      for (let k = 0; k < n; k++) {
        const o = O + far - (far * (k + 0.5)) / n;
        const y = ground(...f.world(c, o)) + 0.02 + (L - 0.02) * ((k + 0.5) / n);
        box(f, kind === "wood" ? (k % 2 ? "#8F8A82" : "#9B958C") : "#C4BBB2", c, y - 0.05, o, b - a, 0.06, far / n - (kind === "wood" ? 0.015 : 0));
      }
      if (kind === "stone")
        for (const u of [a - 0.12, b + 0.12]) {
          const y = ground(...f.world(u, O + 0.4));
          box(f, "#C9B4A6", u, y - 0.1, O + far / 2 - 0.1, 0.22, L + 0.2, far + 0.2);
          solid(f, u - 0.1, u + 0.1, O - 0.1, O + far);
        }
      const [lx, lz] = f.world(c, O + 0.6);
      ctx.label(kind === "wood" ? "미카엘관 나무 경사로 · 끝에 낮은 턱" : "미카엘관 돌 경사로", new THREE.Vector3(lx, ground(lx, lz) + 1.4, lz));
    }
    // 이름돌
    const stone = (u: number, text: string) => {
      const y = ground(...f.world(u, 1.25)) + L;
      box(f, "#3A3D40", u, y, 0.4, 0.85, 0.1, 0.3);
      box(f, "#4A4D51", u, y + 0.1, 0.4, 0.78, 0.6, 0.12);
      box(f, "#4A56A6", u, y + 0.12, 0.47, 0.6, 0.16, 0.02);
      sign(f, text, u, y + 0.46, 0.48, 0.17 * Math.min(1, 5 / text.length), "#D9DADC");
      solid(f, u - 0.4, u + 0.4, 0.2, 0.56);
    };
    stone(du - 2.35, "미카엘관 본관");
    stone(-0.5, "교수연구동");
    // 앞마당: 살구색 벽돌과 회색 돌길, 숲 사이 진입로
    drape("#D9B795", 4, 19.6, -40, -36.3);
    drape("#A7ABAB", dx - 1, dx + 1, -40, -28.6, 0.05);
    for (const s of [-1, 1]) for (let z = -36; z < -28.6; z += 0.8) cube("#C9CCCB", dx + s * 1.07, ground(dx + s, z + 0.4) - 0.08, z + 0.4, 0.12, 0.17, 0.79);
    for (const [x, z, s] of [[9.6, -34.6, 1.1], [8.2, -32.2, 1.2], [10, -30.6, 0.95], [6.6, -34.8, 1.15], [6.2, -31.2, 1], [14.9, -34.8, 1], [15.3, -31.6, 1.15], [14.4, -29.9, 0.9]]) ctx.plant(s > 1.1 ? "cherry" : "maple", x, z, s);
    for (let z = -35.6; z < -29.4; z += 0.9) for (const s of [-1, 1]) bush(dx + s * 1.65, z, 0.36, z > -31.5 && s > 0 ? "#C04F8C" : "#4F7F3B");
    for (const s of [-0.95, 0.95]) stopper(dx + s, -28.4, "#F1F1EC", 0.34);
    for (const s of [-0.74, 0.5]) {
      board("#2A4FA8", "", dx + s, -28.5, 0, 0.5, 0.17, "#FFFFFF", 0.2);
      block(dx + s - 0.08, dx + s + 0.08, -28.58, -28.42);
    }
    board("#4B5056", "← 미카엘홀", dx - 2, -28.8, 0, 1.25, 0.6, "#FFFFFF", 0.05);
    block(dx - 2.3, dx - 1.7, -28.9, -28.7);
    ctx.label("미카엘관 진입로 · 완만한 경사", new THREE.Vector3(dx, ground(dx, -30) + 1.6, -30));
    flush("michael");
  }

  // ===== 예수성심성당과 광장 =====
  if (polys.church) {
    const p = ring("church");
    const f = frame([-63.4, 13.3], [-63.5, 8.9], [1, 0]);
    const u = f.len / 2;
    const y = ground(-62.8, 11.1);
    const brick = "#B7A995";
    box(f, brick, u, y - 0.3, 0.3, 2.9, 2.35, 0.6);
    box(f, "#4E9A86", u, y + 1.62, 0.63, 2.1, 0.12, 0.08);
    box(f, "#23282B", u, y, 0.61, 1.9, 1.62, 0.02);
    for (const s of [-0.75, 0.75]) box(f, "#7FA3AE", u + s, y + 0.05, 0.63, 0.32, 1.5, 0.02);
    for (const s of [-0.29, 0.29]) {
      box(f, "#6B3426", u + s, y, 0.64, 0.55, 1.58, 0.04);
      for (let r = 0; r < 5; r++) for (const q of [-0.12, 0.12]) box(f, "#C79A5B", u + s + q, y + 0.16 + r * 0.29, 0.67, 0.15, 0.17, 0.02);
    }
    solid(f, u - 1.45, u + 1.45, 0, 0.6);
    // 나머지 면: 좁은 아치창 세 개씩
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const w = frame(a, b, [(a[0] + b[0]) / 2 + 67.2, (a[1] + b[1]) / 2 - 11]);
      if (w.len > 4.2 && a[0] > -64 && b[0] > -64) return;
      const gy = ground(...w.world(w.len / 2, 0.3));
      for (const k of [-1, 0, 1]) {
        const c = w.len / 2 + k * 0.68;
        box(w, "#3B3F42", c, gy + 0.55, 0.02, 0.26, 0.8, 0.03);
        disc(w, "#3B3F42", c, gy + 1.35, 0.02, 0.13, 0.03);
        box(w, "#8E7F6B", c, gy + 0.5, 0.04, 0.36, 0.05, 0.06);
      }
    });
    flush("church");

    // 광장 바닥: 회색 사고석에 검은 돌·붉은 돌이 섞인 무늬
    const cobble = pattern(512, (c) => {
      c.fillStyle = "#C6B79C";
      c.fillRect(0, 0, 512, 512);
      const n = 16;
      const s = 512 / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const r = rand(i * 17 + j * 31);
          c.fillStyle = r < 0.09 ? "#6E7271" : r < 0.2 ? "#A07A74" : ["#C7CACB", "#BFC4C8", "#D2D2CD"][Math.floor(r * 30) % 3];
          c.beginPath();
          c.roundRect(i * s + 2, j * s + 2.5, s - 4, s - 5, 6);
          c.fill();
        }
    });
    const [L, z0] = [0.15, COBBLE.z[1]];
    const [x0, x1] = COBBLE.deck;
    // 동쪽(안드레아관 쪽) 가장자리에는 턱이 없어요 (사용자 확인, 2026-12-30). 남쪽 끝도 한 칸에 걸쳐 완만하게 내려가요
    const east = (x: number) => Math.min(1, Math.max(0, (x1 - x) / 1.4));
    const deckLift = (x: number, z: number) => 0.035 + (L - 0.035) * Math.min(east(x), Math.max(0, Math.min(1, 21 - z)));
    paved(cobble, 4, [
      { r: [-61.6, -45.4, 8.5, z0], lift: 0.035 },
      { r: [-61.6, x0, z0, 20.2], lift: 0.035 },
      { r: [x0, x1, z0 + 0.5, 20], lift: deckLift },
    ]);
    // 스테파노기숙사 쪽으로 세 단 높은 자리와 노란 점형블록
    for (const [k, hex] of [[0, "#B9BBBA"], [1, "#C6C8C6"]] as [number, string][]) {
      const z = z0 + k * 0.25;
      const lift = (L * (k + 1)) / 3;
      for (let x = x0; x < x1 - 0.01; x += 0.7) {
        const h = 0.035 + (lift - 0.035) * east(x + 0.35);
        // 동쪽 끝 한 칸 반은 높이 차이가 거의 없어 휠체어도 지나가요
        step(x, x + 0.7, z, z + 0.25, h, x < x1 - 1.5);
        cube(hex, x + 0.35, ground(x + 0.35, z) - 0.1, z + 0.125, 0.7, h + 0.1, 0.25);
      }
    }
    for (let x = x0; x < x1 - 0.01; x += 0.7) {
      const h = 0.035 + (L - 0.035) * east(x + 0.35);
      cube("#D2D3D0", x + 0.35, ground(x + 0.35, z0 + 0.5) - 0.1, z0 + 0.56, 0.7, h + 0.11, 0.12);
      cube("#E5AE35", x + 0.35, ground(x + 0.35, z0) + 0.035, z0 - 0.14, 0.7, 0.02, 0.16);
      cube("#E5AE35", x + 0.35, ground(x + 0.35, z0 + 0.75) + h, z0 + 0.74, 0.7, 0.02, 0.16);
    }
    step(x0, x0 + 0.15, z0 + 0.5, 20.5, L);
    for (let z = z0 + 0.5; z < 19.95; z += 0.7) cube("#C6C8C6", x0 + 0.075, ground(x0, z + 0.35) - 0.1, z + 0.35, 0.16, L + 0.11, 0.7);
    platforms.push({ poly: rect(x1, COBBLE.x[1], z0, 21), lift: 0.03 });
    ctx.flats.push({ poly: rect(x0 + 0.15, x1, z0 + 0.5, 21), y: (x, z) => ground(x, z) + deckLift(x, z) });
    put("#C2C4C4", sheet(x0, x1, 20, 21, deckLift, 0.5));
    drape("#B9BCBD", -61.6, -45.4, 21, 22.7);
    drape("#B9BCBD", x1, -45.4, 14.6, 21, 0.03);
    drape("#8F9193", -45.4, -38.6, 8.2, 22, 0.03);
    // 북쪽 옹벽·난간·보행로는 pinewood.ts
    // 나무 탁자와 고리 등
    for (const x of [-56.4, -53.6, -50.8]) ctx.table(x, 18.2, 0, L, "#5B4A3E");
    for (const x of [-57.8, -52.2, -48.4]) {
      const g = ground(x, 20.4) + 0.05;
      cube("#33383C", x, g, 20.4, 0.12, 2.5, 0.12);
      cube("#33383C", x, g, 20.4, 0.26, 0.08, 0.26);
      const ringG = new THREE.TorusGeometry(0.34, 0.035, 5, 16);
      ringG.rotateX(Math.PI / 2);
      ringG.translate(x + 0.4, g + 2.3, 20.4);
      put("#33383C", ringG);
      block(x - 0.1, x + 0.1, 20.3, 20.5);
    }
    // 유리 부스: 네 면이 모두 유리로 막혀 있어요
    {
      const [bx, bz] = [-46.45, 15.8]; // 길쭉한 유리 상자, 안에 아래로 내려가는 계단이 있어요 (사진 4137)
      const g = ground(bx, bz);
      cube("#8A7A66", bx, g - 0.05, bz, 2.6, 0.12, 1.3);
      for (let k = 0; k < 4; k++) cube("#8D8F8B", bx + 0.7 - k * 0.3, g + 0.07, bz, 0.3, 0.3 - k * 0.07, 0.7);
      for (const [ox, oz, w, d] of [[0, -0.5, 2.3, 0.03], [0, 0.5, 2.3, 0.03], [-1.15, 0, 0.03, 1], [1.15, 0, 0.03, 1]]) cube("#BFE0D6", bx + ox, g + 0.07, bz + oz, w, 1.35, d);
      for (const ox of [-1.15, -0.4, 0.4, 1.15]) for (const oz of [-0.5, 0.5]) cube("#7FA99B", bx + ox, g + 0.07, bz + oz, 0.05, 1.4, 0.05);
      cube("#CFE6DE", bx, g + 1.45, bz, 2.4, 0.05, 1.1);
      cube("#7FA99B", bx, g + 0.07, bz + 0.5, 0.04, 1.38, 0.05);
      block(bx - 1.2, bx + 1.2, bz - 0.55, bz + 0.55);
    }
    // 기숙사 벽 앞 나무 격자
    for (let x = -57; x < -48.6; x += 1.2) {
      const g = ground(x + 0.6, 22.75);
      cube("#C9C6BE", x + 0.6, g - 0.1, 22.75, 1.21, 0.4, 0.2);
      cube("#A98253", x + 0.6, g + 0.3, 22.75, 1.12, 0.5, 0.05);
      for (const s of [-0.3, 0, 0.3]) cube("#7E5D38", x + 0.6 + s, g + 0.3, 22.71, 0.04, 0.5, 0.04);
      for (const h of [0.45, 0.62]) cube("#7E5D38", x + 0.6, g + h, 22.71, 1.12, 0.04, 0.04);
      cube("#7E5D38", x, g + 0.3, 22.75, 0.09, 0.62, 0.09);
    }
    block(-57, -48.6, 22.6, 22.85);
    ctx.label("성당 광장 계단 · 옆길로 돌아가요", new THREE.Vector3(-53.4, ground(-53.4, 15) + 1.5, 15));
    // 4층 출입구 옆 벽돌 가벽과 난간
    {
      const w = frame([-44.72, 26.3], [-44.72, 23.6], [1, 0]);
      const g = Math.max(ground(-44.7, 26.3), ground(-44.7, 23.6));
      box(w, "#8E3F33", w.len / 2, g - 0.3, 0, w.len, 1.25, 0.16);
      box(w, "#7A342A", w.len / 2, g + 0.95, 0, w.len + 0.04, 0.06, 0.2);
      for (let k = 0; k < 4; k++) box(w, "#2B1B18", 0.45 + k * 0.6, g + 0.3, 0.02, 0.06, 0.4, 0.14);
      for (const h of [0.35, 0.5]) box(w, "#C4CACD", w.len / 2, g + h, 0.16, w.len, 0.03, 0.03);
      solid(w, 0, w.len, -0.08, 0.1);
    }
    flush(null);
  }

  // ===== 믿음의길: 안드레아관 나무 데크와 니콜스관 앞 화단 =====
  if (polys.andrea) {
    const [x0, x1, z0, z1] = [-32.6, -21.6, 13.35, 14.75];
    drape("#8E4B3B", x0, x1, z0, z1, 0.05);
    for (let k = 1; k < 7; k++) drape("#6F382C", x0, x1, z0 + k * 0.2, z0 + k * 0.2 + 0.025, 0.056);
    drape("#D3D0C8", x0, x1, z0 - 0.1, z0, 0.052);
    platforms.push({ poly: rect(x0, x1, z0, z1), lift: 0.05 });
    drape("#8F9193", -38.6, -16.2, 10.85, z0 - 0.1, 0.03);
    const f = frame([-33, 14.6], [-18.7, 14.8], [0, -1]);
    const u = f.u(-28.7, 14.6);
    const y = ground(-28.7, 14.2) + 0.05;
    door(f, u, y - 0.12, 0.24, 1.33, 4);
    sign(f, "안드레아관", u, ground(x1, 14) + 1.59, 1.17, 0.17, "#F0D9A0");
    // 길 쪽 난간과 줄무늬 콘크리트 블록
    for (const [a, b] of [[-32.4, -31.1]] as Pt[]) {
      for (const h of [0.28, 0.42]) cube("#B7BDC1", (a + b) / 2, ground(b, 13.2) + h, 13.22, b - a, 0.04, 0.04);
      for (let k = 0; k <= 4; k++) cube("#B7BDC1", a + ((b - a) * k) / 4, ground(a + ((b - a) * k) / 4, 13.2), 13.22, 0.04, 0.46, 0.04);
      block(a, b, 13.16, 13.28);
    }
    // 블록은 데크 끝(z 13.32)에 붙여 둬요. 길 쪽으로 나오면 길찾기 격자(x -30.58, z 12.82)를 막아 휠체어가 성당 앞에 갇혀요
    for (const x of [-30.5, -27.2, -25.4, -23.6]) stopper(x, 13.32, "#EFC12D", 0.27);
    ctx.label("안드레아관 1층 출입구 · 턱 없는 나무 데크", new THREE.Vector3(-28.7, y + 2.2, 13.4));
    // 니콜스관 벽 앞 단풍나무 화단
    const gap: Pt = [COUNSEL.x - COUNSEL.half, COUNSEL.x + COUNSEL.half]; // 학생생활상담소 쪽 출입구 앞마당 (photo-details.ts)
    drape("#86A36B", -35, gap[0], 9.65, 10.75);
    drape("#86A36B", gap[1], -17.2, 9.65, 10.75);
    for (let k = 0; k < 11; k++) {
      const x = -34.2 + k * 1.6;
      if (x > gap[0] - 0.9 && x < gap[1] + 0.3) continue;
      ctx.plant("maple", x, 10.15 + (k % 2) * 0.15, 0.72 + rand(k) * 0.14);
      for (const o of [0, 0.7]) {
        const r = rockShape(0.2 + rand(k + o * 9) * 0.08, k + o * 9);
        r.scale(1.5, 0.75, 0.9);
        r.translate(x + o, ground(x + o, 10.75) + 0.07, 10.74);
        put(k % 2 ? "#A9A79E" : "#96958D", r);
      }
    }
    block(-35, gap[0], 9.6, 10.85);
    block(gap[1], -17.2, 9.6, 10.85);
    flush(null);
  }

  // ===== 니콜스관 4층 출입구: 짙은 평지붕 차양 =====
  if (polys.nichols) {
    // 별관 북쪽 벽에 붙은 출입구. 다솔관 정문과의 사이는 지도 폭(약 6칸)대로 비워 둬요 (2026-12-29)
    const [cx, zf, zb] = [-12.7, -10.6, -9.8];
    const hw = 1;
    const top = ground(cx, -11);
    const f = frame([cx - hw, zf], [cx + hw, zf], [0, -1]);
    cube("#9A4B3C", cx, top - 0.3, (zf + zb) / 2, hw * 2, DOOR_H + 0.55, zb - zf);
    put("#C4C1B8", sheet(cx - hw, cx + hw, zf - 0.7, zf, 0.04)); // 문 앞 바닥
    cube("#E9E8E2", cx, top + DOOR_H + 0.25, (zf + zb) / 2, hw * 2 + 0.15, 0.14, zb - zf + 0.1);
    door(f, hw, top, 0.03, 1.1, 2, "#8E959A");
    // 짙은 평지붕 차양과 이름, 검은 기둥 둘 (사진 4153)
    box(f, "#2E3338", hw, top + DOOR_H + 0.13, 0.42, hw * 2 + 0.9, 0.34, 1.1);
    box(f, "#1F2326", hw, top + DOOR_H + 0.1, 0.42, hw * 2 + 0.8, 0.04, 1);
    sign(f, "니콜스관", hw, top + DOOR_H + 0.3, 0.98, 0.3, "#F4F4F0");
    for (const s of [-1.05, 1.05]) {
      box(f, "#24282C", hw + s, top - 0.3, 0.58, 0.14, DOOR_H + 0.45, 0.14);
      block(cx + s - 0.07, cx + s + 0.07, zf - 0.65, zf - 0.51);
    }
    block(cx - hw, cx + hw, zf, zb);
    flush("nichols");
    // 다솔관 쪽 내리막 가장자리의 구리색 등과 검은 낮은 등
    for (const z of [-19.5, -24]) {
      const x = -13.35;
      const g = ground(x, z);
      cube("#8A4F34", x, g, z, 0.1, 2.2, 0.1);
      cube("#A9623F", x, g + 1.5, z, 0.2, 0.18, 0.2);
      cube("#8A4F34", x + 0.2, g + 2.1, z, 0.6, 0.05, 0.05);
      const ball = new THREE.IcosahedronGeometry(0.17, 1);
      ball.translate(x + 0.45, g + 1.88, z);
      put("#F2F1EA", ball);
      cube("#24272A", x + 0.15, g, z + 1.2, 0.12, 0.6, 0.12);
      block(x - 0.08, x + 0.08, z - 0.08, z + 0.08);
      ctx.post(x + 0.15, z + 1.2, 0.3);
    }
    flush(null);
  }

  // ===== 비르투스관 남쪽 출입구: 안에서 나오면 바로 돌계단 =====
  if (polys.virtus) {
    const [x0, x1] = [-27.5, -25.3];
    const L = 0.45;
    const zw = 0.15;
    const f = frame([x0, zw], [x1, zw], [0, 1]);
    const y = ground(-26.4, 0.5) + L;
    door(f, 1.1, y, 0.03, 1.49, 4, "#6B5648");
    box(f, "#8A6A45", 1.1, y + DOOR_H + 0.1, 0.45, 2.5, 0.12, 1);
    put("#B7B5AE", sheet(x0, x1, zw, 0.95, L));
    step(x0, x1, zw, 0.95, L);
    for (let k = 0; k < 7; k++) {
      const z = 0.95 + k * 0.18;
      const lift = (L * (7 - k)) / 8;
      cube(k % 2 ? "#A9A79F" : "#B7B5AE", -26.4, ground(-26.4, z) - 0.1, z + 0.09, x1 - x0, lift + 0.1, 0.185);
      step(x0, x1, z, z + 0.18, lift);
    }
    for (const x of [x0 - 0.12, x1 + 0.12]) {
      for (let k = 0; k < 6; k++) cube("#C6C2B8", x, ground(x, 0.3 + k * 0.33) - 0.1, 0.32 + k * 0.33, 0.24, 0.35 + L * (1 - k / 7), 0.34);
      block(x - 0.12, x + 0.12, zw, 2.15);
    }
    drape("#8D9395", x0, x1, 2.2, 3.85);
    const g = frame([-27.4, 3.93], [-24.6, 3.95], [0, -1]);
    door(g, 1.2, ground(-26.4, 3.7) + 0.02, 0.03, 1.72, 4, "#6B5648");
    for (const [x, z] of [[-24.4, 1.1], [-24.1, 2.1], [-24, 3.2]] as Pt[]) bush(x, z, 0.4);
    ctx.label("비르투스관 앞 돌계단 · 휠체어 진입 불가", new THREE.Vector3(-26.4, y + 2.6, 1.4));
    // 다솔길 쪽 주차 차단기 (서쪽 벽돌길은 photo-details.ts)
    const [bx, bz] = [-38.9, -10.9];
    const by = ground(bx, bz);
    cube("#EFEFEC", bx, by, bz, 0.26, 0.78, 0.26);
    cube("#26292C", bx, by + 0.78, bz, 0.28, 0.1, 0.28);
    block(bx - 0.15, bx + 0.15, bz - 0.15, bz + 0.15);
    // 여닫히는 가로막대는 campus-scene.ts의 bars
    for (const [px, pz] of [[-38.3, -10.6], [-38.9, -13.7]] as Pt[]) {
      const q = ground(px, pz);
      for (let k = 0; k < 6; k++) cube(k % 2 ? "#E9B32C" : "#26292C", px, q + k * 0.13, pz, 0.1, 0.13, 0.1);
      block(px - 0.06, px + 0.06, pz - 0.06, pz + 0.06);
    }
    for (const [x, z] of [[-39.6, -10.2], [-40.5, -10], [-41.4, -9.9]] as Pt[]) bush(x, z, 0.45, x > -40 ? "#C93F7E" : "#6E9A4F");
    ctx.label("다솔길 차단기 · 닫혀 있을 수도 있어요", new THREE.Vector3(bx, by + 1.6, bz - 1));
    flush(null);
  }

  // ===== 정문에서 김수환관으로: 벽돌 광장, 유도블록, 철제 경사판, 차량 막이 블록 =====
  {
    const brick = pattern(256, (c) => {
      c.fillStyle = "#8E6A5A";
      c.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 16; j++)
        for (let i = -1; i < 8; i++) {
          c.fillStyle = j === 0 ? "#93463A" : ["#A97C69", "#9C705F", "#B38873"][Math.floor(rand(i * 5 + j * 13) * 3)];
          c.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14);
        }
    });
    paved(brick, 2.4, [
      { r: [-42.2, -30.8, 46.5, 51.4], lift: 0.035 },
      { r: [-40.6, -36.6, 51.4, 60.2], lift: 0.035 },
    ]);
    const dot = "#E8B02C";
    // 정문 유리문 가운데(x -37.5)에서 곧게 내려와, 철제 경사로 앞에서 경사로 쪽으로 꺾여요
    const guide = (x: number, z: number, w: number, d: number) => cube(dot, x, ground(x, z) + 0.035, z, w, 0.02, d);
    for (let k = 0; k < 28; k++) guide(-37.5, 48.4 + k * 0.4, 0.22, 0.38);
    for (let k = 0; k < 3; k++) guide(-37.58 - k * 0.4, 59.52, 0.38, 0.22);
    guide(-38.6, 59.82, 0.22, 0.34);
    for (let x = -42; x < -31.4; x += 0.4) cube(dot, x + 0.2, ground(x + 0.2, 48.1) + 0.035, 48.1, 0.38, 0.02, 0.22);
    const plateG = sheet(-39.4, -38, 60.15, 60.95, (_, z) => 0.09 - (z - 60.15) * 0.06, 0.4);
    put("#7D4A38", plateG);
    for (let k = 0; k < 4; k++) put("#6A3D2E", sheet(-39.35, -38.05, 60.25 + k * 0.18, 60.28 + k * 0.18, 0.1 - k * 0.011, 0.4));
    ctx.label("철제 경사로 · 최대 8°", new THREE.Vector3(-38.7, ground(-38.7, 60.5) + 1.5, 60.5));
    // 정문 왼쪽 인도 끝 콘크리트 블록과 현수막대
    for (const [x, z] of [[-44.4, 65.6], [-45.1, 66], [-45.8, 66.4], [-46.5, 66.8]] as Pt[]) stopper(x, z, null, 0.32);
    const [bx, bz] = [-48.3, 66.4];
    const by = ground(bx, bz);
    for (const s of [-1.1, 1.1]) cube("#9AA1A6", bx + s, by, bz, 0.07, 1.9, 0.07);
    ["#EDF1F2", "#E8E4DC", "#7FC0A9"].forEach((hex, k) => cube(hex, bx, by + 1.35 - k * 0.45, bz, 2.1, 0.4, 0.04));
    block(bx - 1.15, bx + 1.15, bz - 0.06, bz + 0.06);
    ctx.label("정문 앞 인도 · 경사 7~10°", new THREE.Vector3(-45.4, ground(-45.4, 66.2) + 1.5, 66.2));
    flush(null);
  }

  const tools = { rect, block, sheet, drape, pattern, rand, bush };
  buildPhotoDetails(kit, tools);
  buildMariaHill(kit, tools);
  buildVirtusStairs(kit, tools);
  buildFieldDetails(kit);
  if (polys.church) buildPinewood(kit, tools);
  if (polys.andrea) buildAndrea(kit, tools);
  if (polys.maria && polys.nichols) buildUnderpassFront(kit, tools);
  if (polys.kimsuhwan && polys.convention) buildGlassBridge(kit, tools);
  buildCafes(kit, tools);
  if (polys.maria) buildRotcLot(kit, tools);
}
