// 컨벤션센터 뒤쪽과 김수환관을 잇는 유리 다리 (사진 4225·4226·4141, 김수환관 층별 안내도).
// 다리 지붕이 곧 길이에요: 붉은 마당 옆 회색 돌길이 조금씩 올라 지붕 위로 이어지고, 끝에 김수환관 4층 문이 있어요.
// 다리 밑으로는 신데렐라 계단이 지나가서, 같은 자리에 아래위 두 바닥이 있어요.
import * as THREE from "three";
import { DOOR_H, type FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";

type Pt = [number, number];

export const BRIDGE = {
  y: 4.75, // 지붕 바닥 높이. 밑으로 지나는 사람 머리가 닿지 않아요
  path: { x: -40.47, z0: 26.6, z1: 34.62, half: 0.66 }, // 지붕으로 오르는 돌길
  // 지붕 위에서 캐릭터 가운데가 다닐 수 있는 자리
  walk: [[-44.6, 35.35], [-44.6, 36.65], [-42.15, 36.65], [-40.25, 34.9], [-40.25, 34.4], [-40.8, 34.4], [-41.4, 35.35]] as Pt[],
  gate: [-40.5, 34.1] as Pt, // 돌길 쪽 끝
  turn: [-41.35, 35.75] as Pt, // 담 끝을 돌아 나가는 곳
  nook: [[-39.9, 34.5], [-37.7, 34.5], [-37.7, 35.8], [-39.9, 35.8]] as Pt[], // 건물 모서리 뒤 옆문 앞
  corner: [-40.3, 35.1] as Pt, // 돌길에서 옆문 쪽으로 꺾는 곳
};

const RISE = 31.4; // 돌길이 오르기 시작하는 곳. 난간도 여기서 시작해서 그 앞에서는 휠체어가 턱 없이 넘어와요
const RAIL: Pt = [31.4, 33.45]; // 뒷문 계단 옆 손잡이
const NOOK = { x1: -37.7, z0: 34.5, z1: 35.8 }; // 건물 모서리 뒤 옆문 앞

export function buildGlassBridge(kit: FacadeKit, t: DetailTools) {
  const { ctx, put, flush, frame, box, cube, plate, post, curtain, door, solid, ring } = kit;
  const { ground, floor: F } = ctx;
  const { block, sheet } = t;
  const { y, path } = BRIDGE;
  const red = "#9E4A39";
  const dark = "#6A342C";
  const band = "#C58A66";
  const rail = "#B9BEC0";

  // ===== 돌길: 왼쪽 벽돌 담, 오른쪽 손잡이 =====
  {
    // 붉은 마당 옆에서는 마당과 높이가 같고, 뒷문 계단 앞부터 다리 지붕 높이까지 천천히 올라요 (4225)
    const rise = path.z1 - 0.12 - RISE;
    const at = (x: number, z: number) => {
      // 마당 쪽 가장자리 높이에 맞춰 옆 기울기를 없애요
      const flat = Math.min(1, Math.max(0, (z - path.z0) / 2));
      const base = ground(x, z) + (ground(-39.8, z) - ground(x, z)) * flat + 0.035;
      return base + (y - base) * Math.min(1, Math.max(0, (z - RISE) / rise));
    };
    const [x0, x1] = [path.x - path.half, path.x + path.half];
    put("#7E8285", sheet(path.x - 0.72, path.x + 0.72, path.z0, path.z1, (x, z) => at(x, z) - ground(x, z), 0.25));
    put("#7E8285", sheet(-39.8, -39.4, 33.3, NOOK.z0, (x, z) => at(x, z) - ground(x, z), 0.25)); // 벽까지 남은 틈
    // 양옆 받침
    for (let z = path.z0; z < path.z1; z += 0.3)
      for (const x of [path.x - 0.7, path.x + 0.7]) {
        const top = at(x, z + 0.15);
        cube("#A6A49B", x, top - 1.3, z + 0.15, 0.06, 1.285, 0.31);
      }
    ctx.flats.push({ poly: [[x0, path.z0], [x1, path.z0], [x1, path.z1], [x0, path.z1]], y: at });
    // 돌길 끝과 옆문 앞은 같은 높이의 회색 바닥이에요
    ctx.flats.push({ poly: [[x0, path.z1 - 0.01], [x1, path.z1 - 0.01], [x1, NOOK.z0], [NOOK.x1, NOOK.z0], [NOOK.x1, NOOK.z1], [x0, NOOK.z1]], y });
    plate("#7E8285", [[-39.76, NOOK.z0 - 0.06], [NOOK.x1 + 0.05, NOOK.z0 - 0.06], [NOOK.x1 + 0.05, NOOK.z1 + 0.05], [-39.76, NOOK.z1 + 0.05]], Math.min(ground(-39.7, 34.5), ground(-37.8, 35.7)) - 0.3, y);
    block(-39.78, -39.7, RAIL[0], RAIL[1]);
    // 뒷문 계단 옆에서 벽 모서리까지만 있는 세로 살 손잡이 (4225)
    for (let z = RAIL[0]; z < RAIL[1]; z += 0.22) {
      const h = at(-39.76, z);
      cube(rail, -39.74, h - 0.1, z, 0.025, 0.62, 0.025);
      cube(rail, -39.74, h + 0.5, z + 0.11, 0.05, 0.05, 0.24);
    }
    // 세로 홈이 난 짙은 벽돌 담. 윗면은 평평해서 길이 오를수록 낮아 보여요
    const w = frame([-41.2, 30.7], [-41.2, 34.35], [1, 0]);
    const lo = Math.min(ground(-41.4, 31), ground(-41.4, 34)) - 0.3;
    box(w, dark, w.len / 2, lo, 0, w.len, y + 1.12 - lo, 0.3);
    box(w, "#5B2C25", w.len / 2, y + 1.12, 0, w.len + 0.04, 0.07, 0.36);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) box(w, "#33201D", 0.55 + k * 0.5, y - 0.05, s * 0.146, 0.07, 0.72, 0.02);
    for (let h = y - 0.4; h < y + 1.05; h += 0.17) box(w, "#5B2C25", w.len / 2, h, 0.151, w.len, 0.02, 0.01);
  }

  // ===== 다리: 짙은 틀의 유리 복도, 회색 판 띠, 지붕 바닥 =====
  {
    const lo = y - 0.44;
    const deck: Pt[] = [[-45.15, 35], [-41.35, 35], [-41.35, 34.5], [-39.7, 34.5], [-39.7, 36.7], [-41.75, 36.85], [-41.75, 37], [-45.15, 37]];
    plate("#3C4145", [[-45.15, 35.04], [-41.3, 35.04], [-41.3, 36.96], [-45.15, 36.96]], lo, y - 0.1);
    for (const [z, o] of [[37, 1], [35, -1]] as Pt[]) {
      const g = frame([-45.15, z], [-41.35, z], [0, o]);
      curtain(g, 0, g.len, lo + 0.04, y - 0.14, -0.02, 9, 1, ["#5E7076", "#53656C", "#6B7D82"], "#8B9092");
      box(g, "#6D7478", g.len / 2, y - 0.16, 0.02, g.len, 0.14, 0.08);
    }
    // 돌길 끝을 받치는 옹벽
    const base = Math.min(ground(-41.6, 35), ground(-41.6, 36.4)) - 0.3;
    plate("#8A8780", [[-41.4, 34.3], [-39.7, 34.3], [-39.7, 36.6], [-41.4, 36.6]], base, y - 0.1);
    block(-41.4, -41.1, 34.3, 36.6);
    // 지붕 바닥은 눌러서 걸어갈 수 있어요
    const shape = new THREE.ExtrudeGeometry(new THREE.Shape(deck.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 0.12, bevelEnabled: false });
    shape.rotateX(-Math.PI / 2);
    shape.translate(0, y - 0.12, 0);
    const floor = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: "#8B8F92", roughness: 0.9 }));
    floor.castShadow = floor.receiveShadow = true;
    floor.userData.bridge = true;
    ctx.scene.add(floor);
    ctx.pickables.push(floor);
    // 지붕 양옆 난간
    const fence = (a: Pt, b: Pt) => {
      const f = frame(a, b, [0, 1]);
      for (const h of [0.08, 0.62]) box(f, "#5B6063", f.len / 2, y + h, 0, f.len, 0.04, 0.04);
      for (let u = 0; u <= f.len + 0.01; u += 0.16) box(f, "#5B6063", Math.min(u, f.len), y, 0, 0.022, 0.64, 0.022);
    };
    fence([-44.95, 35.06], [-41.3, 35.06]);
    fence([-44.95, 36.94], [-41.85, 36.94]);
  }

  // ===== 김수환관 4층 문: 튀어나온 주황 벽 아래, 둥근 흰 기둥 옆 =====
  {
    const k = frame([-45.05, 34.2], [-45.1, 37.2], [1, 0]);
    box(k, "#B85A3A", k.len / 2, y + DOOR_H + 0.16, 0.32, k.len, F * 0.75, 0.7);
    box(k, "#2F3336", k.len / 2, y + DOOR_H + 0.1, 0.32, k.len, 0.06, 0.7);
    const u = k.u(-45.08, 36);
    curtain(k, 0.1, k.len - 0.1, y, y + DOOR_H + 0.1, 0.03, 6, 2, ["#33444C", "#3D5058", "#2C3B42"], "#6E777A");
    door(k, u, y, 0.08, 0.86, 2, "#A7AEB0");
    const low = ground(-44.95, 34.6) - 0.2;
    post(k, "#E4E2DB", 0.38, low, 0.4, 0.2, y + DOOR_H + 0.12 - low, 16);
    solid(k, 0.18, 0.58, 0.2, 0.6);
    // 계단 옆 안쪽으로 기운 어두운 유리벽
    const g = frame([-44.98, 28.4], [-45.05, 34.2], [1, 0]);
    const gy = Math.min(ground(-44.7, 29), ground(-44.7, 34)) - 0.2;
    curtain(g, 0, g.len, gy, y + 0.75, 0.04, 9, 5, ["#2F3C43", "#3A4A52", "#27333A"], "#5B6164");
  }

  // ===== 컨벤션센터 뒤쪽: 붉은 벽돌에 밝은 띠, 작은 창, 금속 덮개 =====
  {
    const c = ring("convention");
    const top = ctx.tops.convention;
    const mid: Pt = [-37, 40];
    c.forEach((a, i) => {
      const b = c[(i + 1) % c.length];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (mz > 42 || (mx < -42.3 && mz > 38)) return; // 정문 쪽과 계단 옆 앞부분은 그대로
      const f = frame(a, b, [mx - mid[0], mz - mid[1]]);
      const lo = Math.min(ground(...f.world(0, 0.3)), ground(...f.world(f.len, 0.3))) - 0.4;
      const floor = ground(mx, mz);
      box(f, red, f.len / 2, lo, 0.02, f.len + 0.06, top - lo, 0.1);
      box(f, "#A9AEB0", f.len / 2, top + 0.28, 0, f.len + 0.2, 0.1, 0.3);
      if (mz < 33.4) return; // 뒷문 벽의 띠와 창은 andrea.ts에서 그려요
      for (const h of [floor + 0.3, floor + F * 1.35, top - 0.5]) box(f, band, f.len / 2, h, 0.07, f.len + 0.08, 0.15, 0.03);
      if (f.len > 6)
        for (const u of [f.len * 0.28, f.len * 0.72])
          for (const h of [floor + 0.55, floor + F * 1.35 + 0.35]) {
            box(f, "#D8D9D5", u, h, 0.075, 0.62, 0.82, 0.03);
            box(f, "#6F868D", u, h + 0.06, 0.095, 0.5, 0.7, 0.03);
          }
    });
    // 둥근 금속 지붕 아래 옆문: 뒷문과 같은 공간이고 컨벤션센터 엘리베이터와 이어져요.
    // 건물 모서리 뒤로 깊이 물러나 있어서 회색 경사로로 올라가 들어가요. 계단은 없어요 (사용자 확인, 4225)
    const [x0, x1, z0, z1] = [-40.3, NOOK.x1, NOOK.z1, 36.65];
    const lo = ground(-38.6, 36) - 0.4;
    const eave = y + 1.72; // 컨벤션센터 지붕보다 낮게
    plate(dark, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo, eave);
    block(x0, x1, z0, z1);
    // 붉은 마당 쪽을 바라보지만 모서리에 가려 문틀 끝만 보이는 유리 여닫이문 (사용자 표시). 턱 없이 컨벤션센터 안으로 이어져요
    const s = frame([x0, z0], [x1, z0], [0, -1]);
    const du = s.u(-39.1, z0);
    const dy = y;
    box(s, "#D5D8D8", du, dy, 0.02, 1.36, DOOR_H + 0.08, 0.05);
    for (const k of [-1, 1]) {
      box(s, "#8FA9B0", du + k * 0.32, dy + 0.05, 0.05, 0.58, DOOR_H - 0.05, 0.02);
      box(s, "#1F4E9E", du + k * 0.32, dy + 0.78, 0.065, 0.58, 0.07, 0.01);
      box(s, "#5B6063", du + k * 0.07, dy + 0.55, 0.08, 0.03, 0.55, 0.04);
    }
    for (const h of [0.02, 1.3]) for (const k of [-1, 1]) box(s, band, du + k * 0.79, dy + h, 0.02, 0.16, 0.15, 0.03);
    const r = 1.85;
    const half = (x1 - x0) / 2 + 0.3;
    const cut = Math.sqrt(r * r - half * half);
    const arch = new THREE.Shape();
    for (let i = 0; i <= 12; i++) {
      const u = -half + (2 * half * i) / 12;
      const h = Math.sqrt(r * r - u * u) - cut;
      if (i) arch.lineTo(u, h);
      else arch.moveTo(u, h);
    }
    const roof = new THREE.ExtrudeGeometry(arch, { depth: z1 - z0 + 0.5, bevelEnabled: false });
    roof.translate((x0 + x1) / 2, eave + 0.12, z0 - 0.25);
    put("#8FA0AC", roof);
    cube("#4B5257", (x0 + x1) / 2, eave, (z0 + z1) / 2, half * 2, 0.14, z1 - z0 + 0.5);
  }
  flush("kimsuhwan");
}
