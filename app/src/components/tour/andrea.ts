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
const RIGHT: Pt[] = [[14.75, -21.6], [20.95, -21.6], [21.05, -18.4], [21.1, -15.6], [26.7, -14.2], [33.5, -13.8]];
const edgeAt = (e: Pt[], z: number) => {
  let i = 1;
  while (i < e.length - 1 && z > e[i][0]) i++;
  const [[a, p], [b, q]] = [e[i - 1], e[i]];
  return p + (q - p) * Math.min(1, Math.max(0, (z - a) / (b - a)));
};
// 데크와 둘레 화단: 자동으로 심는 나무가 들어오지 않아요
export const andreaClear = (x: number, z: number) =>
  (z > 14 && z < 34.6 && x > edgeAt(LEFT, z) - 1 && x < edgeAt(RIGHT, z) + 2.6) || (z >= 34.6 && z < 42 && x > -30 && x < -12.4) || (x > -42 && x < -31 && z > 22 && z < 34);
// 데크 남쪽 가장자리의 긴 의자 [x, z, 방향]
export const DECK_BENCHES: [number, number, number][] = [[-28.2, 32.7, Math.PI], [-25.4, 32.7, Math.PI], [-20, 32.7, Math.PI], [-17.2, 32.7, Math.PI], [-15.9, 24.3, -Math.PI / 2], [-19.2, 21.9, 0]];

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
  put("#A9A7A0", sheet(-39.75, -28.6, 21.4, 34.3, 0.02, 0.4));
  put("#A9A7A0", sheet(-18.8, -13.9, 14.6, 22.2, 0.02, 0.4));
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
    door(w, w.u(gx0, 18), wy + 0.05, 0.05, 1.7, 4, "#8E959A");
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
    for (const s of [-1, 1]) box(d, "#8FAAB0", vu + s * 0.62, dy + 0.05, 0.35, 0.05, DOOR_H + 0.15, 0.62);
    door(d, vu, dy + 0.05, 0.62, 1.2, 2, "#4A4F55");
    box(d, "#25282B", vu, dy + DOOR_H + 0.12, 0.36, 1.36, 0.2, 0.74);
    solid(d, vu - 0.66, vu + 0.66, 0, 0.72);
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
    box(f, "#E8DFC4", u, y + 0.1, 0.05, 0.62, DOOR_H, 0.06);
    box(f, "#23262A", u, y + DOOR_H + 0.16, 0.18, 0.95, 0.22, 0.36);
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
    for (let z = 21.6; z < 33.5; z += 0.8) {
      const x = edgeAt(RIGHT, z + 0.4);
      put("#97AE6E", sheet(x + 0.05, x + 1.5, z, z + 0.8, 0.04));
    }
    [[-28.6, 34.6, 0.95], [-26.4, 35.4, 1.1], [-24.6, 34.5, 0.9], [-22.9, 35.8, 1.15], [-19.2, 34.7, 1.05], [-16.9, 35.6, 1.1], [-14.8, 34.8, 0.95], [-27.4, 37.6, 1.05], [-20.8, 37.4, 1.1], [-24.4, 38.6, 1], [-17.8, 38.4, 0.95]].forEach(([x, z, s], k) => pine(x, z, s, k));
    [[-21.2, 34.9, 1.1], [-15.2, 37.5, 1.1], [-13.1, 23.6, 0.8], [-12.9, 27.8, 0.85], [-12.8, 31.6, 0.8]].forEach(([x, z, s]) => maple(x, z, s));
    for (let z = 22.4; z < 33; z += 0.95) bush(edgeAt(RIGHT, z) + 0.45, z, 0.27, "#6F8F4C");
    // 난간
    for (let x = -29.4; x < -14; x += 1.1) {
      const y = ground(x + 0.55, 33.45);
      for (const h of [0.3, 0.52]) cube("#6B6F70", x + 0.55, y + h, 33.45, 1.12, 0.03, 0.03);
      cube("#6B6F70", x, y, 33.45, 0.05, 0.56, 0.05);
    }
    block(-29.5, -13.9, 33.4, 33.5);
    const [sx, sz] = [-22.6, 32.6];
    const y = ground(sx, sz) + 0.05;
    cube("#1F2123", sx, y, sz, 0.62, 0.95, 0.56);
    const chest = new THREE.SphereGeometry(0.24, 10, 8);
    chest.scale(1.1, 0.85, 0.7);
    chest.translate(sx, y + 1.08, sz);
    put("#4F5A50", chest);
    const head = new THREE.SphereGeometry(0.14, 10, 8);
    head.scale(0.9, 1.15, 1);
    head.translate(sx, y + 1.4, sz);
    put("#4F5A50", head);
    block(sx - 0.31, sx + 0.31, sz - 0.28, sz + 0.28);
    flush(null);
  }

  // ===== 김수환관 쪽: 문 옆 경사로, 노출 콘크리트 벽, 붉은 보도블록 마당 =====
  const [ox, oz, R] = [-32.9, 19.9, 5.36];
  const at = (deg: number, r: number): Pt => [ox + Math.cos((deg * Math.PI) / 180) * r, oz + Math.sin((deg * Math.PI) / 180) * r];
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
    const yard = sheet(-39.75, -31.05, 26.6, 32.75, 0.035, 0.5);
    const p = yard.attributes.position;
    const uv = yard.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, -p.getZ(i) / 2);
    yard.computeVertexNormals();
    const mesh = new THREE.Mesh(yard, new THREE.MeshStandardMaterial({ map: brick, roughness: 0.95 }));
    mesh.receiveShadow = true;
    ctx.scene.add(mesh);
    drape("#8F9193", -42.6, -38.6, 14, 26.6, 0.03); // 문 앞 아스팔트
    arc("#8F9193", 128, 232, 7.1, 9.2, 0.031);
    arc("#A9AAA6", 100, 232, R, 7.05, 0.036); // 문 앞 돌바닥과 경사로
    arc("#D2D0C8", 172, 232, 6.95, 7.1, 0.045);

    // 노출 콘크리트 벽: 줄눈 구멍, 둥근 환기구, 창
    const hy = Math.min(ground(...at(120, R + 0.4)), ground(...at(172, R + 0.4)));
    const top = hy + F * 2.05;
    for (let d = 104; d < 172; d += 8) {
      const f = face(d + 4, 0.77);
      box(f, "#A9ACAC", 0.385, hy - 0.3, 0.09, 0.78, top - hy + 0.3, 0.16);
      box(f, "#8D9091", 0.385, top - 0.34, 0.175, 0.78, 0.03, 0.02);
      for (const h of [0.5, 1.05, 1.6]) for (const u of [0.2, 0.58]) box(f, "#6F7374", u, hy + h, 0.175, 0.03, 0.03, 0.01);
    }
    for (const d of [120, 160]) kit.disc(face(d, 0.6), "#C9CDCE", 0.3, hy + 1.5, 0.2, 0.09, 0.08);
    const win = face(140, 1.2);
    box(win, "#24282B", 0.6, hy + 0.5, 0.2, 1.2, 0.72, 0.06);
    box(win, "#55636A", 0.6, hy + 0.56, 0.235, 1.06, 0.6, 0.02);
    // 경사로 바깥쪽 난간(두 줄 손잡이). 양 끝이 열려 있어요
    for (let d = 112; d < 184; d += 4) {
      const f = face(d + 2, 0.5, 6.95);
      const y = ground(...at(d + 2, 6.95));
      box(f, "#C5C3BB", 0.25, y - 0.1, 0, 0.5, 0.18, 0.2);
      for (const h of [0.36, 0.6]) box(f, "#C3CACD", 0.25, y + h, 0, 0.5, 0.04, 0.04);
      box(f, "#B4BBBF", 0.05, y, 0, 0.05, 0.62, 0.05);
      solid(f, 0, 0.5, -0.05, 0.05);
    }
    // 벽돌 테두리 화단
    for (let d = 152; d < 178; d += 5) {
      const f = face(d + 2.5, 0.7, 7.9);
      const y = ground(...at(d + 2.5, 7.9));
      box(f, "#9A4B3A", 0.35, y - 0.1, 0, 0.7, 0.42, 0.14);
      box(f, "#C9C7BF", 0.35, y + 0.32, 0, 0.72, 0.05, 0.2);
      solid(f, 0, 0.7, -0.75, 0.07);
      const [bx, bz] = at(d + 2.5, 7.4);
      bush(bx, bz, 0.3, "#5F7F4A");
    }
    arc("#8A6E4C", 152, 177, 7.1, 7.9, 0.12);
    pine(...at(160, 7.45), 0.8, 21);
    const [lx, lz] = at(150, 6.4);
    ctx.label("안드레아관 김수환관 쪽 경사로", new THREE.Vector3(lx, ground(lx, lz) + 1.7, lz));
    flush("andrea");
  }

  // ===== 마당과 마루광장 사이 화단 (4222·4141·4217): 낮은 턱과 회색 난간 안에 소나무·전나무·덤불 =====
  {
    const west: Pt[] = [[25.1, -32.1], [27.2, -32.3], [28.4, -32.85], [34.3, -32.85]]; // [z, x]
    const east: Pt[] = [[25.1, -31.05], [30.5, -31.05], [33.5, -29.7], [34.3, -29.7]];
    const step = 0.92;
    const soil = markSnow(new THREE.MeshStandardMaterial({ color: "#8A6E4C", roughness: 1 }), SNOW_SOIL);
    for (let z = 25.1; z < 34.2; z += step) {
      const c = z + step / 2;
      const [a, b] = [edgeAt(west, c), edgeAt(east, c)];
      const bed = new THREE.Mesh(sheet(a, b, z, z + step + 0.01, 0.1, 0.5), soil);
      bed.receiveShadow = true;
      ctx.scene.add(bed);
      block(a - 0.05, b, z, z + step);
    }
    const edge = (e: Pt[], from: number, to: number) => {
      for (let i = 1; i < e.length; i++) {
        const [z0, z1] = [Math.max(from, e[i - 1][0]), Math.min(to, e[i][0])];
        if (z1 <= z0) continue;
        const f = frame([edgeAt(e, z0), z0], [edgeAt(e, z1), z1], [1, 0]);
        const n = Math.max(1, Math.round(f.len / 0.75));
        const w = f.len / n;
        for (let k = 0; k < n; k++) {
          const y = ground(...f.world((k + 0.5) * w, 0));
          box(f, "#B7B4AB", (k + 0.5) * w, y - 0.15, 0, w + 0.02, 0.32, 0.18);
          for (const h of [0.32, 0.46, 0.6, 0.76]) box(f, "#AEB7BD", (k + 0.5) * w, y + h, 0, w + 0.02, 0.03, 0.03);
          for (const u of k ? [k * w] : [0.03, f.len - 0.03]) box(f, "#98A3AA", u, y + 0.15, 0, 0.045, 0.62, 0.045);
        }
      }
    };
    edge(west, 25.6, 32.7);
    edge(east, 25.1, 33.45);
    // 전나무: 위로 갈수록 좁아지는 잎 네 층
    const fir = (x: number, z: number, s: number, k: number) => {
      const y = ground(x, z);
      const trunk = new THREE.CylinderGeometry(0.05 * s, 0.09 * s, 1.2 * s, 6);
      trunk.translate(x, y + 0.5 * s, z);
      put("#6E5442", trunk);
      [[0.75, 0.62], [1.25, 0.5], [1.72, 0.36], [2.12, 0.21]].forEach(([h, r], c) =>
        ctx.needles.push({ at: [x, y + h * s, z], r: r * s, ry: 0.42 * s, yaw: k + c, hex: ["#355C42", "#3B6446"][(k + c) % 2], tree: 1360 + k }),
      );
      ctx.post(x, z, ctx.tree(0.1 * s, 2.3 * s, 0.6 * s, 0.9 * s));
    };
    pine(-31.75, 28.1, 1.15, 31);
    fir(-31.6, 26.5, 1.15, 1);
    fir(-32.2, 29.9, 1, 2);
    fir(-31.1, 32.7, 1.05, 3);
    maple(-31.6, 31.2, 1.05);
    maple(-31.45, 27.2, 1);
    [[-31.75, 25.8], [-32, 27.5], [-31.4, 28.9], [-32.4, 28.9], [-31.5, 30.3], [-32.45, 30.8], [-32.4, 31.7], [-31.9, 32.3], [-30.4, 32.9], [-30.8, 31.9]].forEach(([x, z], k) => bush(x, z, 0.27 + rand(k + 60) * 0.1, ["#5F7F4A", "#7A7448", "#6A7F48"][k % 3]));
    // 마루광장 쪽 난간 앞 네모난 회색 상자 (4217)
    cube("#A9ABA9", -30.7, ground(-30.7, 32.9) - 0.1, 32.15, 0.5, 0.62, 0.4);
    flush(null);
  }

  // ===== 컨벤션센터 뒷문 (4225): 벽돌 벽, 철제 유리 차양, 문 앞 두 단 =====
  {
    const q = frame([-37.3, 33.2], [-33.3, 32.7], [0, -1]);
    const y = Math.min(ground(...q.world(0.3, 0.8)), ground(...q.world(q.len - 0.3, 0.8)));
    const top = Math.max(y + 2.3, Math.min(ctx.tops.convention, y + 3.2));
    box(q, "#9E4A39", q.len / 2, y - 0.3, 0.03, q.len, top - y + 0.3, 0.08);
    for (const h of [0.28, top - y - 0.55]) box(q, "#C58A66", q.len / 2, y + h, 0.075, q.len, 0.16, 0.02);
    box(q, "#C9CBCB", q.len / 2, top, 0.05, q.len + 0.1, 0.1, 0.24);
    const du = q.u(-35.5, 32.97);
    const wu = du + 1.35 < q.len - 0.45 ? du + 1.35 : du - 1.35;
    door(q, du, y + 0.2, 0.08, 1.3, 2, "#C9CDCE");
    box(q, "#D5D8D8", wu, y + 0.72, 0.09, 1, 0.92, 0.05);
    box(q, "#8FA9B0", wu, y + 0.98, 0.12, 0.88, 0.6, 0.02);
    for (const s of [-0.22, 0.22]) box(q, "#8FA9B0", wu + s, y + 0.78, 0.12, 0.4, 0.15, 0.02);
    const mid = (du + wu) / 2;
    const half = 1.45;
    box(q, "#6A6D6E", mid, y - 0.1, 0.4, half * 2, 0.2, 0.8);
    box(q, "#5B5E60", mid, y + 0.1, 0.28, half * 2 - 0.05, 0.1, 0.56);
    solid(q, mid - half, mid + half, 0, 0.8); // 두 단이라 바퀴로는 못 올라가요
    box(q, "#B9C6C8", mid, y + DOOR_H + 0.42, 0.45, half * 2 + 0.3, 0.04, 0.85);
    for (let k = 0; k < 7; k++) box(q, "#7E8688", mid - half + (k * half) / 3, y + DOOR_H + 0.33, 0.42, 0.05, 0.09, 0.8);
    ctx.label("컨벤션센터 뒷문 · 문 앞 계단 두 단", new THREE.Vector3(-34.4, y + 1.9, 31.6));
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
