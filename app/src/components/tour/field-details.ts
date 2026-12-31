// 대운동장 둘레: 북서쪽 스탠드 위 보행로와 파란 난간, 보도에서 내려오는 들머리, 타격 연습 그물, 골대, 스탠드 옆 등, 건너편 초록 그물담.
// 2026-12-30 사진 4292~4295. 있는 것과 놓인 차례는 사진대로이고, 자리와 크기는 사진 비율로 잡은 어림이에요.
import * as THREE from "three";
import type { FacadeKit } from "./facades";

type Pt = [number, number];
// 대운동장 좌표: 원점 NW(34.5, -5.0), s = 북동(긴 변), t = 남서(짧은 변)
export const FIELD = { x: 34.5, z: -5, ux: 0.8367, uz: -0.5476, vx: 0.5476, vz: 0.8367 };
export const fieldPt = (s: number, t: number): Pt => [FIELD.x + FIELD.ux * s + FIELD.vx * t, FIELD.z + FIELD.uz * s + FIELD.vz * t];
// 보행로: 진리의길 보도에서 갈라져 스탠드 맨 윗단 뒤로 이어져요
const WALK = { s0: -9, s1: 33.6, t0: -4.3, t1: -2.82 };
const BLUE = "#2C5878";
const NAVY = "#23384A";

// 보행로 자리는 언덕을 깎아 폭 방향으로 평평하게 해요 (4293, 사용자 요청 2026-12-31).
// 언덕 쪽은 낮은 콘크리트 턱이 받치고, 턱 뒤에서 t0까지 비탈로 원래 땅과 만나요. 양 끝은 천천히 원래 땅으로 돌아가요
export const WALK_CUT = { s0: -6.5, s1: 35.6, t0: -6, t1: WALK.t1, curb: WALK.t0 - 0.08 };
const CURB_H = 0.26;
const ease = (v: number) => Math.min(1, Math.max(0, v));
// 스탠드 맨 윗단과 같은 높이. 구령대 뒤(s 10.2~15.4)에서만 두 스탠드의 높이 차이를 길게 이어요
let crest: Pt | null = null;
export function fieldWalkY(x: number, z: number, base: (x: number, z: number) => number, bank?: boolean): number | null {
  const [dx, dz] = [x - FIELD.x, z - FIELD.z];
  const s = dx * FIELD.ux + dz * FIELD.uz;
  const t = dx * FIELD.vx + dz * FIELD.vz;
  const e = 1e-4;
  if (s < WALK_CUT.s0 - e || s > WALK_CUT.s1 + e || t < WALK_CUT.t0 - e || t > WALK_CUT.t1 + e) return null;
  crest ??= [base(...fieldPt(4.5, -1.5)) + 1.05, base(...fieldPt(24.5, -1.5)) + 1.05];
  const level = crest[0] + (crest[1] - crest[0]) * ease((s - 10.2) / 5.2);
  const keep = ease((s - WALK_CUT.s0) / 3) * ease((WALK_CUT.s1 - s) / (WALK_CUT.s1 - WALK.s1));
  const y = base(x, z);
  if (!(bank ?? t < WALK_CUT.curb)) return y + (level - y) * keep;
  const k = ease((WALK_CUT.curb - t) / (WALK_CUT.curb - WALK_CUT.t0));
  const foot = level + CURB_H * ease(s + 4);
  const top = base(...fieldPt(s, WALK_CUT.t0));
  return y + (foot + (top - foot) * k - y) * keep;
}

// 보행로와 들머리에는 나무를 심지 않아요
export function fieldWalkClear(x: number, z: number) {
  const [dx, dz] = [x - FIELD.x, z - FIELD.z];
  const s = dx * FIELD.ux + dz * FIELD.uz;
  const t = dx * FIELD.vx + dz * FIELD.vz;
  return s > WALK.s0 - 0.5 && s < WALK.s1 + 0.5 && t > WALK_CUT.t0 - 0.3 && t < WALK.t1 + 0.9;
}

export function buildFieldDetails(kit: FacadeKit) {
  const { ctx, put, flush } = kit;
  const { ground } = ctx;
  const up = new THREE.Vector3(0, 1, 0);
  const rod = (hex: string, a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6) => {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    put(hex, g);
  };
  const on = (s: number, t: number, h = 0) => {
    const [x, z] = fieldPt(s, t);
    return new THREE.Vector3(x, ground(x, z) + h, z);
  };
  const onDeck = (s: number, t: number, h = 0) => {
    const [x, z] = fieldPt(s, t);
    return new THREE.Vector3(x, ground(x, z) + h, z); // 땅 높이(fieldWalkY)가 이미 평평해요
  };
  const wall = (s0: number, t0: number, s1: number, t1: number, w = 0.05) => {
    const len = Math.hypot(s1 - s0, t1 - t0);
    const [ns, nt] = [(-(t1 - t0) / len) * w, ((s1 - s0) / len) * w];
    ctx.props.push([fieldPt(s0 - ns, t0 - nt), fieldPt(s1 - ns, t1 - nt), fieldPt(s1 + ns, t1 + nt), fieldPt(s0 + ns, t0 + nt)]);
  };
  // 굵은 손잡이 아래로 가는 살이 촘촘한 파란 난간
  const rail = (hex: string, s0: number, t0: number, s1: number, t1: number, h = 0.62) => {
    const n = Math.max(1, Math.round(Math.hypot(s1 - s0, t1 - t0) / 1.2));
    const at = (k: number, y: number) => (hex === BLUE ? onDeck : on)(s0 + ((s1 - s0) * k) / n, t0 + ((t1 - t0) * k) / n, y);
    for (let k = 0; k <= n; k++) rod(hex, at(k, -0.1), at(k, h), 0.035);
    for (let k = 0; k < n; k++) {
      rod(hex, at(k, h), at(k + 1, h), 0.045);
      for (const q of [0.25, 0.5, 0.75]) rod(hex, at(k + q, -0.05), at(k + q, h), 0.013, 4);
    }
    wall(s0, t0, s1, t1);
  };

  // ===== 보행로와 들머리 (4292·4293) =====
  {
    const strip = (hex: string, s0: number, s1: number, t0: (s: number) => number, t1: (s: number) => number, lift: number) => {
      const n = Math.ceil((s1 - s0) / 0.5);
      const v: number[] = [];
      const m = 4;
      const p = (i: number, j: number) => {
        const s = s0 + ((s1 - s0) * i) / n;
        const q = onDeck(s, t0(s) + ((t1(s) - t0(s)) * j) / m, lift);
        return [q.x, q.y, q.z];
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) v.push(...p(i, j), ...p(i, j + 1), ...p(i + 1, j + 1), ...p(i, j), ...p(i + 1, j + 1), ...p(i + 1, j));
      const g = new THREE.BufferGeometry();
      // 위를 보게 감는 차례를 뒤집어요
      for (let i = 0; i < v.length; i += 9) for (let c = 0; c < 3; c++) [v[i + 3 + c], v[i + 6 + c]] = [v[i + 6 + c], v[i + 3 + c]];
      g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) {
        for (let i = 0; i < v.length; i += 9) for (let c = 0; c < 3; c++) [v[i + 3 + c], v[i + 6 + c]] = [v[i + 6 + c], v[i + 3 + c]];
        g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
        g.computeVertexNormals();
      }
      put(hex, g);
    };
    const outer = (s: number) => (s < -4 ? WALK.t0 - 0.75 * Math.min(1, (-4 - s) / 3) : WALK.t0);
    strip("#CDBF98", WALK.s0, -3, outer, () => WALK.t1 - 0.1, 0.07);
    strip("#B7B3A8", -3, WALK.s1, () => WALK.t0, () => WALK.t1, 0.07);
    // 언덕을 받치는 낮은 콘크리트 턱
    const quad = (hex: string, p: THREE.Vector3[]) => {
      const [a, b, c, d] = p;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d, a, c, b, a, d, c].flatMap((q) => [q.x, q.y, q.z]), 3));
      g.computeVertexNormals();
      put(hex, g);
    };
    const [c0, c1] = [WALK.t0 - 0.16, WALK.t0];
    const curbY = (s: number) => on(s, c0).y + 0.05;
    const lay = (s: number, t: number, y: number) => on(s, t).setY(y);
    for (let s = -4; s < WALK.s1 - 0.01; s += 0.94) {
      const e = Math.min(WALK.s1, s + 0.94);
      quad("#B4B1A7", [lay(s, c0, curbY(s)), lay(e, c0, curbY(e)), lay(e, c1, curbY(e)), lay(s, c1, curbY(s))]);
      quad("#A7A49A", [on(s, c1, -0.1), on(e, c1, -0.1), lay(e, c1, curbY(e)), lay(s, c1, curbY(s))]);
    }
    // 걷는 높이와 땅보다 솟은 옆면
    for (let s = -4; s < WALK.s1 - 0.01; s += 0.94) {
      const e = Math.min(WALK.s1, s + 0.94);
      ctx.flats.push({ poly: [fieldPt(s, WALK.t0), fieldPt(e, WALK.t0), fieldPt(e, WALK.t1), fieldPt(s, WALK.t1)], y: (x, z) => ground(x, z) + 0.05 });
    }
    // 운동장 쪽 옆면: 깎은 자리 바로 밖의 땅까지 내려요
    for (let s = WALK_CUT.s0; s < WALK_CUT.s1 - 0.01; s += 0.94) {
      const e = Math.min(WALK_CUT.s1, s + 0.94);
      quad("#A7A49A", [on(s, WALK.t1 + 0.03, -0.3), on(e, WALK.t1 + 0.03, -0.3), on(e, WALK.t1, 0.065), on(s, WALK.t1, 0.065)]);
    }
    wall(-2, WALK.t0 - 0.4, WALK.s1, WALK.t0 - 0.4); // 비탈로는 올라가지 않아요
    // 스탠드로 내려서는 쪽(-1.2~0.4)만 비워 두고 스탠드 맨 윗단을 따라 끝까지
    rail(BLUE, 0.4, -2.92, 33.4, -2.92);
    rail(BLUE, -6.6, -2.95, -2.6, -2.95);
    ctx.label("대운동장 스탠드 들머리", on(-4.6, -3.6, 1.7));
    // 보행로 바깥쪽 낮은 등
    for (let s = -2; s < 33; s += 5) {
      const p = on(s, WALK.t0 - 0.4);
      rod("#24272A", p, p.clone().setY(p.y + 0.42), 0.06, 8);
      rod("#EDEBE2", p.clone().setY(p.y + 0.42), p.clone().setY(p.y + 0.52), 0.06, 8);
      ctx.post(p.x, p.z, 0.3);
    }
    // 스탠드 맨 아랫단의 짧은 난간들. 사이로 운동장에 내려가요 (4294)
    for (const s of [2.6, 4.9, 7.2]) rail(NAVY, s, -0.12, s + 1.5, -0.12, 0.72);
  }

  // ===== 운동장 안: 타격 연습 그물, 작은 골대, 족구 그물, 축구 골대 (4294·4295) =====
  const net = (hex: string, pts: THREE.Vector3[], opacity: number) => {
    const g = new THREE.BufferGeometry();
    const [a, b, c, d] = pts;
    g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((p) => [p.x, p.y, p.z]), 3));
    g.computeVertexNormals();
    ctx.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: hex, transparent: true, opacity, side: THREE.DoubleSide, roughness: 1, depthWrite: false })));
  };
  {
    const [s0, s1, t0, t1, h] = [2.2, 3.9, 2.4, 4.2, 1.95];
    const c = [on(s0, t0), on(s1, t0), on(s1, t1), on(s0, t1)];
    const base = Math.min(...c.map((p) => p.y));
    const lift = (p: THREE.Vector3, y: number) => p.clone().setY(base + y);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [c[k], c[(k + 1) % 4]];
      rod("#34403D", lift(a, -0.05), lift(a, h), 0.035);
      rod("#34403D", lift(a, h), lift(b, h), 0.03);
      if (k === 2) continue; // 남쪽은 트여 있어요
      rod("#34403D", lift(a, h / 2), lift(b, h / 2), 0.02);
      net("#2F6B52", [lift(a, 0), lift(b, 0), lift(b, h), lift(a, h)], 0.42);
    }
    net("#2F6B52", c.map((p) => lift(p, h)), 0.3);
    ctx.props.push([fieldPt(s0, t0), fieldPt(s1, t0), fieldPt(s1, t1), fieldPt(s0, t1)]);
    ctx.label("타격 연습 그물", lift(on((s0 + s1) / 2, (t0 + t1) / 2), h + 0.5));
  }
  // 골대: 가운데 (s,t), 골문이 놓인 방향 along, 너비 w, 높이 h, 뒤로 깊이 d
  const goal = (hex: string, s: number, t: number, along: "s" | "t", w: number, h: number, d: number, r = 0.035, mesh = true) => {
    const q = (u: number, v: number, y: number) => (along === "s" ? on(s + u, t + v, y) : on(s + v, t + u, y));
    const [a, b] = [q(-w / 2, 0, 0), q(w / 2, 0, 0)];
    const [a1, b1] = [q(-w / 2, 0, h), q(w / 2, 0, h)];
    const [c, e] = [q(-w / 2, d, 0), q(w / 2, d, 0)];
    for (const [p, o] of [[a, a1], [b, b1], [a1, b1], [a, c], [b, e], [c, e], [a1, c], [b1, e]]) rod(hex, p, o, r);
    if (mesh) net("#EEF1F2", [a1, b1, e, c], 0.3);
    if (along === "s") wall(s - w / 2, t + d / 2, s + w / 2, t + d / 2, Math.abs(d) / 2 + 0.04);
    else wall(s + d / 2, t - w / 2, s + d / 2, t + w / 2, Math.abs(d) / 2 + 0.04);
  };
  goal(NAVY, 8.6, 2.4, "t", 1.1, 0.8, -0.5, 0.035, false);
  goal(NAVY, 1.4, 7, "s", 1.1, 0.8, 0.5, 0.035, false);
  goal("#F4F5F3", 31.6, 9.4, "t", 2.6, 1.15, 0.8);
  goal("#F4F5F3", 14.5, 18.2, "s", 1.5, 0.9, 0.5);
  goal("#F4F5F3", 18, 18.2, "s", 1.5, 0.9, 0.5);
  goal("#F4F5F3", 24, 18.2, "s", 2.6, 1.15, 0.7);
  {
    const [a, b] = [on(11.5, 11), on(11.5, 13.6)];
    for (const p of [a, b]) {
      rod("#2D5FA8", p, p.clone().setY(p.y + 0.95), 0.05, 8);
      ctx.post(p.x, p.z, 0.33);
    }
    const y = (p: THREE.Vector3, h: number) => p.clone().setY(p.y + h);
    net("#F4F5F3", [y(a, 0.35), y(b, 0.35), y(b, 0.85), y(a, 0.85)], 0.45);
    rod("#F4F5F3", y(a, 0.85), y(b, 0.85), 0.015, 4);
    wall(11.5, 11, 11.5, 13.6);
  }
  // 남서쪽 스탠드 앞줄의 검은 등
  for (const t of [3.4, 7.6]) {
    const p = on(0.05, t);
    rod("#1F2426", p, p.clone().setY(p.y + 2.3), 0.045, 8);
    rod("#1F2426", p, p.clone().setY(p.y + 0.3), 0.08, 8);
    const g = new THREE.CylinderGeometry(0.13, 0.08, 0.3, 8);
    g.translate(p.x, p.y + 2.45, p.z);
    put("#F2EFD8", g);
    const cap = new THREE.ConeGeometry(0.17, 0.14, 8);
    cap.translate(p.x, p.y + 2.67, p.z);
    put("#1F2426", cap);
    ctx.post(p.x, p.z, 0.33);
  }
  // 운동장 남동쪽 끝의 초록 그물담
  {
    const n = 14;
    const t = 19.6;
    const at = (k: number) => 3 + (30 * k) / n;
    for (let k = 0; k <= n; k++) {
      rod("#2F6B52", on(at(k), t, -0.2), on(at(k), t, 2.4), 0.04);
      if (k === n) break;
      net("#2F7A58", [on(at(k), t), on(at(k + 1), t), on(at(k + 1), t, 2.35), on(at(k), t, 2.35)], 0.4);
      rod("#2F6B52", on(at(k), t, 2.35), on(at(k + 1), t, 2.35), 0.025, 5);
    }
    wall(3, t, 33, t);
  }
  flush(null);
}
