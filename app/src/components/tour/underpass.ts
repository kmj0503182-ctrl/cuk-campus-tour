// 믿음의길 · 마리아관 아래 통로 둘레: 안으로 물러난 마리아관 1층 출입구, 벽돌 기둥, 앞마당 아스팔트와 벽돌 단, 통행 막음 (2026-12-31 사진 4296·4297·4176·4177·4027)
import * as THREE from "three";
import type { FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";
import { UNDERPASS } from "@/lib/campus-data";
import { DOOR_H } from "./facades";

type Pt = [number, number];

// 마리아관 북동쪽 모서리의 1층은 비어 있어요. 문은 안쪽(door)에 있고, 그 앞에 참(edge부터)과 길 쪽 계단이 있어요
const HALL = { west: -14.4, rail: -15.3, edge: 16.65, foot: 15.95, door: 18.6 };
export const HALL_LIFT = 0.24; // 참 높이(동쪽 끝 땅에서)
export const HALL_CEIL = 2.23; // 1층 천장 높이(동쪽 끝 땅에서)
export const HALL_AT: Pt = [-9.6, 16.9]; // 높이를 재는 자리
const eastWall = (z: number) => -9.6 + ((z - 14.8) * 0.52) / 6.35;

// 동쪽 경사로: x 가운데와 반폭, 참 북쪽 끝, 경사 시작(위), 아랫자락. 아랫자락과 꺾인 건물 벽 사이로 드나들어요
const RAMP = { x: -8.62, half: 0.42, head: 16.85, top: 17.95, foot: 19.95 };
// 길찾기 길목: 출입구 안 → 참 → 경사로 아랫자락 → 앞마당. 칸 간격보다 좁은 길이라 따로 알려 줘요
export const RAMP_WAY: Pt[] = [[-9.95, 17.6], [RAMP.x, 17.6], [RAMP.x, 20.32], [-7.5, 20.32]];
// 길목 가운데 어디쯤인지: 0 출입구 안, 1 참, 2 경사로. 바깥이면 -1
export const rampStage = (x: number, z: number) =>
  x > HALL.rail && x <= -9.4 && z >= HALL.edge && z <= HALL.door ? 0 : Math.abs(x + 8.78) > 0.62 || z < RAMP.head || z > 20.1 ? -1 : z <= RAMP.top ? 1 : 2;

// 1층 벽 윤곽: 비어 있는 자리를 파낸 모양
export const mariaBase = (poly: Pt[]): Pt[] => [[-15.2, 16.7], ...poly.slice(1, -1), [eastWall(HALL.door), HALL.door], [HALL.west, HALL.door], [HALL.west, 16.7]];

// 앞마당과 출입구 앞에는 나무를 심지 않아요
export const underpassClear = (x: number, z: number) => x > -16.5 && x < -2.2 && z > 9.4 && z < 23.5;

// 다리 밑 천장: 차가 다니는 쪽은 높고(road), 니콜스관 쪽 보행로는 한 층 높이로 낮아요(walk). 다리 바닥(두 층 높이)에서 잰 값
export const SOFFIT = { road: 0.57, walk: -0.1, split: 11.64 };

// 니콜스관 앞 벽돌 단은 길과 통로보다 붉은 벽돌 계단 두 칸만큼 높아요 (사진 4027·4296, 사용자 확인 2026-12-31)
const TERRACE = 0.2;
const WALK = 0.034; // 통로 보도블록 두께

// 마리아관 앞 보도: 차도 쪽에 낮은 돌 턱이 있고, 벽돌 기둥 옆에 놓인 나무 경사판으로 오르내려요 (4176, 사용자 확인)
const CURB = { z: 14.72, board: [-12.78, -11.32] as Pt, reach: 0.38 };
// 보도 높이. 동쪽은 붉은 보행로와 같은 높이로 이어져요
const paveLift = (x: number) => 0.07 - 0.036 * Math.min(1, Math.max(0, (x + 10.3) / 0.7));

// 주차 차단기 가로막대: at에서 z 방향으로 to까지. 휠체어를 이용하는 학생은 리모컨으로 열고 지나가요 (사용자 확인)
const BARRIER = { x: -8.68, z: 14.6, from: 14.72, to: 16.72 };
export const BARRIER_LINE: Pt[] = [[BARRIER.x - 0.03, BARRIER.from], [BARRIER.x + 0.03, BARRIER.from], [BARRIER.x + 0.03, 16.85], [BARRIER.x - 0.03, 16.85]];
export const BARRIER_AT: Pt = [BARRIER.x, 15.8];
export const barrierArmY = (ground: (x: number, z: number) => number) => ground(BARRIER.x, BARRIER.z) + 0.815;
// 여닫히는 가로막대. rotation.x가 음수면 올라가요
// to가 from보다 작으면(북쪽으로 뻗으면) 양수일 때 올라가요
export function buildBarrierArm(y: number, { x, from, to }: { x: number; from: number; to: number } = BARRIER) {
  const arm = new THREE.Group();
  const len = to - from;
  const bar = (hex: string, w: number, h: number) => {
    const g = new THREE.BoxGeometry(w, h, Math.abs(len));
    g.translate(0, 0, len / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 }));
    m.castShadow = true;
    arm.add(m);
  };
  bar("#F4F5F5", 0.05, 0.07);
  bar("#C8443C", 0.056, 0.022);
  arm.position.set(x, y, from);
  return arm;
}

// 벽돌 무늬: 상자 크기에 맞춰 줄눈이 이어지게 UV를 다시 매겨요
export function brickBox(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i) + x, p.getY(i) + y + h / 2, p.getZ(i) + z];
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, px / 0.9, pz / 0.9);
    else uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? pz : px) / 0.9, py / 0.9);
    p.setXYZ(i, px, py, pz);
  }
  return g;
}

export function brickMaterial() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#CDB7A8";
  g.fillRect(0, 0, 256, 256);
  const tone = ["#A5503B", "#AB5640", "#9E4A37", "#A9553F"];
  for (let r = 0; r < 16; r++)
    for (let k = -1; k < 5; k++) {
      g.fillStyle = tone[(r * 7 + ((k + 5) % 5) * 3) % 4];
      g.fillRect(k * 51.2 + (r % 2) * 25.6 + 1, r * 16 + 1, 49, 13.5);
    }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
}

export function buildUnderpassFront(kit: FacadeKit, t: DetailTools) {
  const { ctx, put, flush, frame, box, cube, curtain, disc, door, sign, solid } = kit;
  const { ground, tops, floor: F, platforms, walkways, flats } = ctx;
  const { rect, block, sheet, drape, pattern, rand } = t;
  const under = tops.maria - 2 * F; // 다리 바닥(두 층 높이)
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = cast;
    o.receiveShadow = true;
    ctx.scene.add(o);
  };
  const bricks = brickMaterial();
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number) => mesh(brickBox(w, h, d, x, y, z), bricks);
  const white = new THREE.MeshStandardMaterial({ color: "#EFEEE9", roughness: 0.9, emissive: "#EDE4DF", emissiveIntensity: 0.4 });
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    mesh(g, white);
  };
  const [Y, ceil] = [ground(...HALL_AT) + HALL_LIFT, ground(...HALL_AT) + HALL_CEIL];
  const { x: [x0, x1] } = UNDERPASS.bridge;

  // ===== 바닥: 앞마당과 통로의 아스팔트, 물결무늬 보도블록 =====
  {
    // 앞마당 동쪽 가장자리 [z, x]. z 15부터는 학군단 앞 주차장(rotc-lot.ts)과 맞닿아요
    const east: Pt[] = [[11.9, -2.75], [15, -2.75], [15.05, -7.12], [21.3, -7.12]];
    const west: Pt[] = [[11.9, -9.7], [21.3, -9.2]];
    const at = (e: Pt[], z: number) => {
      const i = Math.max(1, e.findIndex(([q]) => q >= z));
      const [[a, p], [b, q]] = [e[i - 1], e[i]];
      return p + ((q - p) * Math.min(1, Math.max(0, (z - a) / (b - a))));
    };
    for (let z = 11.9; z < 21.2; z += 0.31) {
      const g = sheet(0, 1, z, z + 0.311, 0.024, 0.08);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [u, pz] = [p.getX(i), Math.min(21.3, p.getZ(i))];
        const x = at(west, pz) + (at(east, pz) - at(west, pz)) * u;
        p.setXYZ(i, x, ground(x, pz) + 0.024, pz);
      }
      put("#7B7E82", g);
    }
    drape("#7B7E82", -16.2, -9.6, UNDERPASS.entrance.z[1], 14.8, 0.026);
    drape("#7B7E82", -10.1, -9.3, 14.4, 16.9, 0.022); // 기둥과 붉은 보행로 사이
    flush(null);
  }
  const zigzag = pattern(256, (c) => {
    c.fillStyle = "#7E6B5A";
    c.fillRect(0, 0, 256, 256);
    const tone = ["#A98F77", "#A0866F", "#B0977F", "#9C8670"];
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = tone[Math.floor(rand(i * 5 + j * 11 + 2) * tone.length)];
        c.beginPath();
        [[1, 7], [16, 1], [32, 7], [48, 1], [63, 7], [63, 30], [48, 24], [32, 30], [16, 24], [1, 30]].forEach(([a, b], k) => (k ? c.lineTo(i * 64 + a, j * 32 + b) : c.moveTo(i * 64 + a, j * 32 + b)));
        c.fill();
      }
  });
  const pavers = new THREE.MeshStandardMaterial({ map: zigzag, roughness: 0.95 });
  const pave = (r: [number, number, number, number], lift: number | ((x: number, z: number) => number)) => {
    const g = sheet(...r, lift, 0.4);
    for (let i = 0; i < g.attributes.position.count; i++) g.attributes.uv.setXY(i, g.attributes.position.getX(i) / 0.95, -g.attributes.position.getZ(i) / 0.95);
    g.computeVertexNormals();
    mesh(g, pavers, false);
  };

  // ===== 니콜스관 앞 벽돌 단 =====
  {
    const { x: [t0, t1], z: [u0, u1] } = UNDERPASS.terrace;
    pave([t0, t1, u0, u1], TERRACE);
    pave([-13.6, t0, 10.04, UNDERPASS.entrance.z[1]], 0.034); // 다리 밑 보행로까지 같은 보도블록
    platforms.push({ poly: rect(-13.6, t0, 10.04, UNDERPASS.entrance.z[1]), lift: 0.034 });
    // 길 쪽 두 단: 세워 쌓은 벽돌
    const w = 0.12;
    const n = Math.round((t1 - t0) / w);
    for (let k = 0; k < n; k++) {
      const x = t0 + (k + 0.5) * w;
      const L = TERRACE;
      const hex = ["#A84B38", "#B05440", "#9C4433", "#AD5D48"][Math.floor(rand(k * 3 + 1) * 4)];
      const y = ground(x, u1);
      cube(hex, x, y - 0.1, u1 + 0.02, w - 0.012, L + 0.106, 0.22);
      cube(["#A04634", "#AA503C", "#95402F"][k % 3], x, y - 0.1, u1 + 0.24, w - 0.012, 0.1 + L * 0.52, 0.2);
      cube("#CDB7A8", x, y - 0.1, u1 + 0.13, w, 0.092 + L * 0.52, 0.4); // 줄눈
    }
    flats.push(
      { poly: rect(t0, t1, u0, u1 + 0.13), y: (x, z) => ground(x, z) + TERRACE, step: true },
      { poly: rect(t0, t1, u1 + 0.13, u1 + 0.34), y: (x, z) => ground(x, z) + TERRACE * 0.52, step: true },
      { poly: rect(t0 - 0.13, t0, 10.27, u1), y: (x, z) => ground(x, z) + TERRACE, step: true },
      { poly: rect(t0 - 0.36, t0 - 0.13, 10.27, u1), y: (x, z) => ground(x, z) + (TERRACE + WALK) / 2, step: true },
    );
    // 통로로 내려가는 붉은 벽돌 계단 두 칸 (4296)
    for (let z = 10.33; z < 11.18; z += w) {
      const y = ground(t0, z) - 0.1;
      const k = Math.round(z / w);
      cube(["#A84B38", "#B05440", "#9C4433", "#AD5D48"][k % 4], t0 - 0.02, y, z, 0.22, TERRACE + 0.106, w - 0.012);
      cube(["#A04634", "#AA503C", "#95402F"][k % 3], t0 - 0.25, y, z, 0.22, 0.1 + (TERRACE + WALK) / 2, w - 0.012);
      cube("#CDB7A8", t0 - 0.15, y, z, 0.4, 0.092 + (TERRACE + WALK) / 2, w);
    }
    ctx.label("니콜스관 앞 벽돌 계단 두 칸 · 휠체어 진입 불가", new THREE.Vector3(t0 - 0.1, ground(t0, 10.8) + 1.7, 10.8));
    // 니콜스관 쪽 낮은 벽돌담
    for (let x = t0 + 0.45; x < t1 - 0.01; x += 0.6) {
      const m = Math.min(x + 0.3, t1 - 0.3);
      const y = ground(m, u0);
      wall(0.61, 0.57, 0.16, m, y - 0.05, u0 + 0.02);
      cube("#8E3F2D", m, y + 0.52, u0 + 0.02, 0.61, 0.05, 0.2);
    }
    block(t0 + 0.45, t1, u0 - 0.05, u0 + 0.1);
    cube("#A34B36", t1, ground(t1, u0) - 0.06, (u0 + u1) / 2, 0.08, 0.26, u1 - u0);
    // 보행로 들머리의 돌 화단: 이끼 낀 돌 몸통에 두꺼운 덮개
    const by = ground(-9.75, 10.05);
    cube("#8B908A", -9.75, by - 0.1, 10.02, 0.85, 0.6, 0.5);
    cube("#A3A79C", -9.75, by + 0.5, 10.02, 0.95, 0.09, 0.6);
    block(-10.2, -9.3, 9.75, 10.3);
    flush(null);
  }

  // ===== 다리: 벽돌 기둥, 기둥 사이 유리, 흰 보와 흰 기둥 =====
  {
    const [road, walk] = [under + SOFFIT.road, under + SOFFIT.walk];
    const pier = (x: number, z: number, s: number, h: number) => {
      const y = ground(x, z) - 0.2;
      wall(s, h - y + 0.02, s, x, y, z);
      block(x - s / 2, x + s / 2, z - s / 2, z + s / 2);
    };
    const [xa, xb] = [x1 - 0.22, x1 - 1.3];
    pier(xa, 14.5, 0.5, road);
    pier(xb, 14.5, 0.5, road);
    pier(x1 - 0.24, 11.4, 0.48, road);
    pier(x1 - 1.55, 11.4, 0.48, walk);
    const col = (x: number, z: number, s: number, h: number) => {
      const y = ground(x, z) - 0.2;
      slab(s, h - y, s, x, y, z);
      block(x - s / 2, x + s / 2, z - s / 2, z + s / 2);
    };
    col(x0 + 0.3, 14.5, 0.24, road);
    col(x1 - 0.25, 9.55, 0.26, walk);
    // 남쪽 두 기둥 사이: 위는 짙은 유리, 아래는 흰 보
    const f = frame([xb + 0.25, 14.5], [xa - 0.25, 14.5], [0, -1]);
    slab(f.len + 0.02, 0.24, 0.3, (xa + xb) / 2, ceil - 0.06, 14.52);
    box(f, "#23272B", f.len / 2, ceil + 0.18, 0, f.len, 0.07, 0.42);
    curtain(f, 0, f.len, ceil + 0.25, road, 0.02, 2, 2, ["#3E4A52", "#48555D", "#35414A"], "#1E2226");
    // 한 층 높이에서 이어지는 흰 보: 길 남쪽과 통로 서쪽 끝
    slab(xb - x0 - 0.5, 0.26, 0.24, (x0 + xb) / 2 - 0.05, ceil - 0.06, 14.6);
    slab(0.22, 0.26, 14.5 - SOFFIT.split, x0 + 0.3, ceil - 0.06, (14.5 + SOFFIT.split) / 2);
    // 벽돌 기둥 옆 갈색 홈통
    for (const [x, z] of [[x1 + 0.07, 14.31], [x1 + 0.07, 11.56]] as Pt[]) cube("#4A3630", x, ground(x, z), z, 0.1, tops.maria - ground(x, z) - 0.2, 0.1);
    flush("maria");
  }

  // ===== 마리아관 1층 출입구 =====
  {
    const { west, rail, edge, foot, door: dz } = HALL;
    const ex = eastWall(dz);
    // 천장: 판과 보
    slab(ex - rail + 0.05, 0.06, dz - 14.85, (ex + rail) / 2, ceil - 0.06, (dz + 14.85) / 2);
    for (const z of [edge + 0.02]) slab(ex - rail, 0.16, 0.2, (ex + rail) / 2, ceil - 0.2, z);
    for (const x of [-12]) slab(0.2, 0.16, dz - 14.9, x, ceil - 0.2, (dz + 14.9) / 2);
    // 길 높이의 보도블록, 세 단 오르는 돌계단, 참
    pave([rail, eastWall(15.4), CURB.z, foot], paveLift);
    {
      // 차도 쪽 낮은 돌 턱과 나무 경사판
      const [b0, b1] = CURB.board;
      for (let x = rail; x < b0 - 0.05; x += 0.5) {
        const w = Math.min(0.5, b0 - x);
        const m = x + w / 2;
        cube(["#9D9A91", "#A6A39A"][Math.round(x * 2) & 1], m, ground(m, CURB.z) - 0.1, CURB.z, w - 0.012, 0.104 + paveLift(m), 0.12);
      }
      const plank = (a: number, b: number) => {
        const n = 4;
        const d = CURB.reach / n;
        for (let k = 0; k < n; k++) {
          const g = new THREE.BoxGeometry(b - a, 0.03, d - 0.008);
          const p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const z = p.getZ(i) + CURB.z - CURB.reach + d * (k + 0.5);
            const x = p.getX(i) + (a + b) / 2;
            const u = (z - CURB.z + CURB.reach) / CURB.reach;
            p.setXYZ(i, x, ground(x, z) + 0.03 + (paveLift(x) - 0.026) * u + p.getY(i) - 0.011, z);
          }
          put(["#B59A73", "#BFA47C", "#AC916B", "#B99E77"][k], g);
        }
      };
      plank(b0, b1);
      plank(-10.77, -10.25);
      flats.push(
        { poly: rect(b0, b1, CURB.z - CURB.reach, CURB.z), y: (x, z) => ground(x, z) + 0.03 + ((paveLift(x) - 0.03) * (z - CURB.z + CURB.reach)) / CURB.reach },
        { poly: rect(rail - 0.1, b0, CURB.z - 0.13, CURB.z + 0.13), y: (x, z) => ground(x, z) + (z < CURB.z ? 0.026 : paveLift(x)), step: true },
        { poly: rect(rail, eastWall(15.4) + 0.1, CURB.z, foot), y: (x, z) => ground(x, z) + paveLift(x) },
      );
    }
    const lx = -9.72; // 계단 동쪽 끝
    const run = (edge - foot) / 3;
    const rise = (x: number, z: number, k: number) => {
      const g = ground(x, z) + paveLift(x);
      return g + ((Y - g) * k) / 4;
    };
    const n = 10;
    for (let i = 0; i < n; i++) {
      const w = (lx - rail) / n;
      const x = rail + w * (i + 0.5);
      for (let k = 0; k < 3; k++) {
        const y = rise(x, foot, k + 1);
        const z = foot + run * (k + 0.5);
        cube(["#A29F96", "#A9A69D", "#9C9990"][(i + k) % 3], x, y - 0.4, z, w, 0.4, run);
        cube("#7C7A72", x, y - 0.012, z - run / 2 - 0.003, w, 0.012, 0.012);
      }
      cube("#8E8C84", x, Y - 0.4, edge + 0.02, w, 0.4, 0.04);
    }
    const deck = new THREE.PlaneGeometry(ex - rail, dz - edge);
    deck.rotateX(-Math.PI / 2);
    deck.translate((ex + rail) / 2, Y, (dz + edge) / 2);
    put("#A9A9A5", deck);
    for (let z = edge + 0.6; z < dz; z += 0.6) cube("#96968F", (ex + rail) / 2, Y - 0.01, z, ex - rail, 0.012, 0.015);
    for (let x = rail + 0.6; x < ex; x += 0.6) cube("#96968F", x, Y - 0.01, (dz + edge) / 2, 0.015, 0.012, dz - edge);
    // 노란 점형블록: 계단 위와 아래
    cube("#E0A93A", (lx + rail) / 2 + 0.6, Y, edge + 0.22, lx - rail - 1.6, 0.014, 0.18);
    for (let x = -14.4; x < -10.2; x += 0.6) cube("#E0A93A", x + 0.3, ground(x + 0.3, 15.72) + paveLift(x + 0.3), 15.72, 0.61, 0.014, 0.18);
    flats.push(
      { poly: rect(rail, ex + 0.05, edge, dz), y: () => Y },
      ...[0, 1, 2].map((k) => ({ poly: rect(rail, lx, foot + run * k, foot + run * (k + 1)), y: (x: number) => rise(x, foot, k + 1), step: true })),
    );
    // 동쪽 모서리 기둥(계단과 경사로 사이), 흰 기둥 둘과 건물 이름판
    const pz = edge - 0.04;
    wall(0.46, ceil - ground(-9.68, pz) + 0.2, 0.46, -9.68, ground(-9.68, pz) - 0.2, pz);
    block(-9.91, -9.45, pz - 0.23, pz + 0.23);
    for (const [x, z] of [[-12, edge + 0.32], [-12.4, dz - 0.16]] as Pt[]) {
      slab(0.32, ceil - Y, 0.32, x, Y, z);
      block(x - 0.16, x + 0.16, z - 0.16, z + 0.16);
    }
    const plate = frame([-12.3, edge + 0.16], [-11.7, edge + 0.16], [0, -1]);
    box(plate, "#8A7A66", 0.3, Y + 0.62, 0.01, 0.22, 0.2, 0.02);
    sign(plate, "마리아관", 0.3, Y + 0.72, 0.025, 0.06, "#F2E6C9");
    // 안쪽 벽의 자동문 세 곳. 동쪽 문에 휠체어 표시가 있어요 (4177)
    const f = frame([west, dz], [ex, dz], [0, -1]);
    slab(ex - west, ceil - Y, 0.05, (ex + west) / 2, Y, dz - 0.01);
    const steel = "#A9AFB3";
    const d1 = f.u(-10.42, dz);
    // 문 위 고정창: 천장까지 짙은 유리
    for (const [u, w] of [[d1, 1.02], [f.u(-13.4, dz), 1.25]]) curtain(f, u - w / 2, u + w / 2, Y + DOOR_H + 0.05, ceil - 0.22, 0.04, 2, 1, ["#48555D", "#3E4A52"], steel);
    door(f, d1, Y, 0.04, 1.02, 2, steel);
    box(f, "#2450B8", d1 + 0.27, Y + 0.85, 0.1, 0.2, 0.2, 0.02);
    disc(f, "#F4F6F8", d1 + 0.27, Y + 0.92, 0.112, 0.055, 0.006);
    box(f, "#F4F6F8", d1 + 0.26, Y + 0.96, 0.113, 0.02, 0.06, 0.006);
    const d2 = f.u(-11.62, dz); // 짙은 방풍실
    box(f, "#23272A", d2, Y, 0.2, 0.72, DOOR_H + 0.12, 0.4);
    curtain(f, d2 - 0.33, d2 + 0.33, Y + 0.03, Y + DOOR_H - 0.02, 0.41, 2, 2, ["#4C5A62", "#56656D"], "#1B1E21");
    box(f, "#2450B8", d2, Y + DOOR_H * 0.46, 0.46, 0.66, 0.07, 0.02);
    solid(f, d2 - 0.36, d2 + 0.36, 0, 0.45);
    door(f, f.u(-13.4, dz), Y, 0.04, 1.25, 2, steel);
    // 서쪽 끝: 흰 턱과 난간
    for (let z = 14.95; z < 16.7; z += 0.35) {
      const y = ground(rail, z);
      cube("#E9E8E2", rail, y - 0.1, z + 0.175, 0.14, Y - y + 0.2, 0.36);
      for (const h of [0.3, 0.52]) cube("#3A3D40", rail, Y + h, z + 0.175, 0.03, 0.03, 0.36);
      cube("#3A3D40", rail, Y + 0.08, z, 0.03, 0.46, 0.03);
    }
    block(rail - 0.08, rail + 0.08, 14.8, 16.8);
    flush("maria");
    ctx.label("마리아관 1층 출입구 · 앞은 계단, 동쪽은 경사로", new THREE.Vector3(-11.2, Y + 1.5, 15.6));
  }

  // ===== 동쪽 경사로: 회색 콘크리트 턱과 스테인리스 난간, 붉은 보행로 (4297·4178) =====
  {
    const { x: cx, half, head: z0, top: z1, foot: z2 } = RAMP;
    const lift = Y - ground(cx, z1);
    walkways.push({ pts: [[cx, z2], [cx, z1]], half, lift: 0.03, liftTo: lift });
    const out = cx + half + 0.05;
    const inner = -9.45;
    cube("#B4B5B1", (inner + out) / 2, Y - 0.3, (z0 + z1) / 2, out - inner, 0.3, z1 - z0);
    flats.push({ poly: rect(inner, out, z0, z1), y: () => Y });
    const bar = "#C4CACD";
    // 경사면과 나란한 긴 상자. dy는 경사면에서 잰 바닥 높이
    const [hi, lo] = [Y, ground(cx, z2) + 0.03];
    const slope = (z: number) => hi + ((lo - hi) * (z - z1)) / (z2 - z1);
    const slant = (hex: string, x: number, w: number, dy: number, h: number) => {
      const g = new THREE.BoxGeometry(w, h, z2 - z1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i) + (z1 + z2) / 2;
        p.setXYZ(i, p.getX(i) + x, p.getY(i) + h / 2 + dy + slope(z), z);
      }
      put(hex, g);
    };
    slant("#B9B9B5", cx, half * 2, -0.4, 0.4);
    for (const s of [-1, 1]) {
      const x = cx + s * (half + 0.05);
      slant("#8A8E96", x, 0.1, -0.4, 0.46);
      for (const h of [0.4, 0.62]) slant(bar, x, 0.035, h, 0.035);
      for (let k = 0; k <= 8; k++) {
        const z = z1 + ((z2 - z1) * k) / 8;
        cube(bar, x, slope(z), z, 0.03, 0.64, 0.03);
      }
    }
    // 참의 동쪽·북쪽은 턱과 난간으로 막혀 있어요
    const e = frame([out, z0], [out, z1], [1, 0]);
    const nth = frame([inner, z0], [out, z0], [0, -1]);
    for (const g of [e, nth]) {
      const y = ground(out, z0);
      box(g, "#8A8E96", g.len / 2, y - 0.2, 0, g.len + 0.1, Y - y + 0.26, 0.1);
      for (const h of [0.4, 0.62]) box(g, bar, g.len / 2, Y + h, 0, g.len + 0.03, 0.035, 0.035);
      for (let k = 0; k <= 4; k++) box(g, bar, (g.len * k) / 4, Y, 0, 0.03, 0.62, 0.03);
      solid(g, 0, g.len, -0.05, 0.05);
    }
    // 붉은 보행로: 경사로를 따라오다 계단 앞에서 넓어져요. 흰 테두리
    const red: [number, number, number, number][] = [[-8.05, -7.35, 16.75, 20.24], [-8.05, -7.28, 20.24, 20.95], [-9.45, -7.35, 15.05, 16.75]];
    for (const r of red) drape("#94403A", ...r, 0.034);
    const line = (a0: number, a1: number, b0: number, b1: number) => drape("#E9E9E4", a0, a1, b0, b1, 0.038);
    line(-7.35, -7.27, 14.97, 20.3); // 여기서 주차장 쪽 보행로와 이어져요
    line(-9.45, -7.27, 14.97, 15.05);
    flush("maria");
  }

  // ===== 통행 막음: 고깔과 줄무늬 막대, 쇠사슬, '오토바이 통행금지' 판, 주차 차단기 (4296·4297) =====
  {
    const cx = x1 + 0.55;
    const cones = [13.95, 13.35, 12.75, 12.21];
    const cone = (x: number, z: number, lift = 0.024) => {
      const y = ground(x, z) + lift;
      cube("#C9472A", x, y, z, 0.32, 0.035, 0.32);
      const g = new THREE.CylinderGeometry(0.03, 0.12, 0.62, 12);
      g.translate(x, y + 0.33, z);
      put("#E8552F", g);
      for (const [h, r] of [[0.3, 0.088], [0.46, 0.066]]) {
        const w = new THREE.CylinderGeometry(r - 0.012, r, 0.09, 12);
        w.translate(x, y + h, z);
        put("#FAFAF7", w);
      }
    };
    for (const z of cones) cone(cx, z);
    cone(x1 + 0.17, 11.08, TERRACE);
    block(x1 + 0.1, x1 + 0.25, 11.15, 11.25);
    for (const [a, b] of [[cones[0], cones[1]], [cones[2], cones[3]]]) {
      const n = 8;
      for (let k = 0; k < n; k++) {
        const z = a + ((b - a) * (k + 0.5)) / n;
        cube(k % 2 ? "#F2C230" : "#26292C", cx, ground(cx, z) + 0.5, z, 0.04, 0.04, Math.abs(b - a) / n + 0.002);
      }
    }
    // 두 벽돌 기둥 사이에 늘어진 쇠사슬
    const [from, to] = [new THREE.Vector3(x1 + 0.04, ground(x1, 14.3) + 0.62, 14.3), new THREE.Vector3(x1 + 0.04, ground(x1, 11.6) + 0.45, 11.6)];
    const pts = Array.from({ length: 15 }, (_, i) => {
      const u = i / 14;
      const p = from.clone().lerp(to, u);
      p.x += 0.35 * Math.sin(u * Math.PI);
      p.y = Math.max(ground(p.x, p.z) + 0.05, p.y - 1.9 * u * (1 - u));
      return p;
    });
    put("#8E9499", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.013, 5));
    block(cx - 0.15, cx + 0.15, 12.1, 14.3);

    // 세로 글씨 파란 판: 하나는 벽돌 기둥에 기대 있고, 하나는 고깔 사이에 서 있어요
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 320;
    const g = c.getContext("2d")!;
    g.fillStyle = "#1F5FC0";
    g.fillRect(0, 0, 128, 320);
    g.fillStyle = "#FFFFFF";
    g.font = "bold 50px 'KoddiUD OnGothic', 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    [..."오토바이"].forEach((ch, i) => g.fillText(ch, 38, 50 + i * 58));
    [..."통행금지"].forEach((ch, i) => g.fillText(ch, 92, 96 + i * 58));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
    const side = new THREE.MeshStandardMaterial({ color: "#1B4F9F", roughness: 0.6 });
    const board = (x: number, y: number, z: number, lean: number, tilt: number) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, 0.27), [face, face, side, side, side, side]);
      o.position.set(x, y + 0.33, z);
      o.rotation.set(tilt, 0, lean);
      o.castShadow = true;
      ctx.scene.add(o);
    };
    board(x1 + 0.2, ground(x1, 14.45) + 0.02, 14.5, 0.16, 0.12);
    board(cx + 0.02, ground(cx, 13.05) + 0.12, 13.05, 0, 0);
    cube("#8B9299", cx, ground(cx, 13.05), 13.05, 0.04, 0.2, 0.04);

    // 주차 차단기: 흰 몸통, 검은 띠, 가로막대 받침대. 여닫히는 막대는 buildBarrierArm
    const [gx, gz] = [BARRIER.x - 0.02, BARRIER.z];
    const gy = ground(gx, gz) + 0.02;
    cube("#A5A29A", gx, gy - 0.05, gz, 0.36, 0.14, 0.36);
    cube("#22262A", gx, gy + 0.09, gz, 0.29, 0.06, 0.29);
    cube("#F4F5F5", gx, gy + 0.15, gz, 0.3, 0.7, 0.3);
    cube("#22262A", gx, gy + 0.85, gz, 0.31, 0.11, 0.31);
    const gf = frame([gx + 0.15, gz - 0.15], [gx + 0.15, gz + 0.15], [1, 0]);
    [..."GATE PARKING"].forEach((ch, i) => ch !== " " && sign(gf, ch, 0.15, gy + 0.8 - i * 0.052, 0.005, 0.07, "#23272C"));
    cube("#1F2224", gx + 0.02, gy, gz + 0.78, 0.045, 0.74, 0.045);
    cube("#1F2224", gx + 0.02, gy + 0.68, gz + 0.78, 0.1, 0.07, 0.1);
    for (const s of [-1, 1]) cube("#1F2224", gx + 0.02 + s * 0.045, gy + 0.72, gz + 0.78, 0.015, 0.13, 0.1);
    ctx.label("주차 차단기 · 휠체어 이용 학생은 리모컨으로 열고 통과", new THREE.Vector3(gx, gy + 1.75, gz + 0.6));
    cube("#1F2224", gx + 0.02, gy, gz + 0.78, 0.16, 0.02, 0.16);
    block(gx - 0.17, gx + 0.17, gz - 0.17, gz + 0.8);
    flush(null);
  }
}
