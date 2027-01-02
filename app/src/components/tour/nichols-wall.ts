// 니콜스관 외벽: 벽 그림(facades.ts의 "frame") 위에 흰 기둥·층 띠·벽돌 판·창턱을 실제로 내밀어, 창이 안으로 들어가 보이게 해요.
// 건물 높이와 층수, 창 자리는 벽 그림과 똑같고, 출입구와 통로 자리는 비워 둬요. 벽에 닿는 범위는 그대로예요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bricks, DOOR_H, type FacadeKit } from "./facades";
import { COUNSEL } from "./photo-details";

type Pt = [number, number];
type Rect = [number, number, number, number]; // u0, u1, y0, y1
const BAY = 1.5; // 벽 그림 한 칸의 폭
const OUT = { pier: 0.16, band: 0.13, brick: 0.07, sill: 0.11 }; // 벽에서 나온 정도
const WHITE = { pier: "#F0EFEA", band: "#F5F4F0", sill: "#DEDDD6" };
const at = (px: number) => px / 256; // 벽 그림의 아래에서 잰 높이

// 네모에서 비울 자리를 뺀 나머지
function carve(list: Rect[], [a, b, c, d]: Rect): Rect[] {
  return list.flatMap(([u0, u1, y0, y1]) => {
    if (b <= u0 || a >= u1 || d <= y0 || c >= y1) return [[u0, u1, y0, y1] as Rect];
    const [l, r] = [Math.max(u0, a), Math.min(u1, b)];
    return ([[u0, l, y0, y1], [r, u1, y0, y1], [l, r, y0, c], [l, r, d, y1]] as Rect[]).filter(([p, q, s, t]) => q - p > 0.02 && t - s > 0.02);
  });
}

export function buildNicholsWall(kit: FacadeKit) {
  const { ctx, frame, box } = kit;
  const { ground, floor: F } = ctx;
  const p = kit.ring("nichols");
  const top = ctx.tops.nichols;
  const fh = (top - Math.min(...p.map(([x, z]) => ctx.land(x, z)))) / 5;

  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g2 = c.getContext("2d")!;
  g2.fillStyle = "#74332F";
  g2.fillRect(0, 0, 256, 256);
  bricks(g2, 0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const brickMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const panels: THREE.BufferGeometry[] = [];

  // a→b 벽 한 면. zero: 벽 그림이 시작하는 자리(가로 x 또는 세로 -z), cuts: 비워 둘 곳, low: 여기 아래는 벽이 없어요
  const face = (a: Pt, b: Pt, out: Pt, zero: number, cuts: (f: ReturnType<typeof frame>) => Rect[], low = -Infinity) => {
    const f = frame(a, b, out);
    const along = (u: number) => {
      const [x, z] = f.world(u, 0);
      return Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? x : -z;
    };
    const [s0, s1] = [along(0) - zero, along(f.len) - zero];
    const uOf = (s: number) => ((s - s0) / (s1 - s0)) * f.len;
    const gone = cuts(f);
    const land = Math.max(low, Math.min(...[0, 0.5, 1].map((t) => ground(...f.world(f.len * t, 0.2)))) - 0.15);
    const keep = (r: Rect) => gone.reduce(carve, [[r[0], r[1], Math.max(r[2], land), r[3]] as Rect].filter((v) => v[3] - v[2] > 0.02));
    const white = (hex: string, r: Rect, d: number) => keep(r).forEach(([u0, u1, y0, y1]) => box(f, hex, (u0 + u1) / 2, y0, d / 2, u1 - u0, y1 - y0, d));
    // 기둥 자리(벽 그림 왼쪽 34/256)와 그 사이 칸
    const piers: Pt[] = [];
    for (let k = Math.floor(Math.min(s0, s1) / BAY) - 1; k <= Math.ceil(Math.max(s0, s1) / BAY); k++) {
      const [u, v] = [uOf(k * BAY), uOf((k + at(34)) * BAY)].sort((m, n) => m - n);
      if (v > 0.02 && u < f.len - 0.02) piers.push([Math.max(0, u), Math.min(f.len, v)]);
    }
    piers.push([0, 0.16], [f.len - 0.16, f.len]); // 모서리
    piers.sort((m, n) => m[0] - n[0]);
    const bays: Pt[] = [];
    let end = 0;
    for (const [u, v] of piers) {
      if (u - end > 0.05) bays.push([end, u]);
      end = Math.max(end, v);
    }
    for (const [u, v] of piers) white(WHITE.pier, [u, v, land, top - 0.06], OUT.pier);
    for (let k = 0; k <= 5; k++) {
      const y = top - k * fh;
      white(WHITE.band, [-OUT.band, f.len + OUT.band, y - at(44) * fh, k ? y + at(24) * fh : y], OUT.band);
      if (k === 5) break;
      const y0 = y - fh;
      for (const [u, v] of bays) {
        white(WHITE.sill, [u, v, y0 + at(114) * fh, y0 + at(122) * fh], OUT.sill);
        // 옆과 위아래는 기둥·층 띠·창턱이 가려서 앞면만 그려요
        for (const [u0, u1, a0, a1] of keep([u, v, y0 + at(24) * fh, y0 + at(114) * fh])) {
          const g = new THREE.PlaneGeometry(u1 - u0, a1 - a0);
          const uv = g.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (u1 - u0)) / BAY, (uv.getY(i) * (a1 - a0)) / fh);
          g.translate((u0 + u1) / 2, (a0 + a1) / 2, OUT.brick);
          g.applyMatrix4(f.m);
          panels.push(g);
        }
      }
    }
    return f;
  };
  // 옥상 가장자리의 낮은 난간벽. 지붕 안쪽으로 세워요
  const parapet = (f: ReturnType<typeof frame>) => {
    box(f, WHITE.pier, f.len / 2, top - 0.05, -0.1, f.len + 0.02, 0.45, 0.14);
    box(f, WHITE.sill, f.len / 2, top + 0.4, -0.1, f.len + 0.08, 0.05, 0.2);
  };

  const wall = (i: number, out: Pt, cuts: (f: ReturnType<typeof frame>) => Rect[] = () => []) => face(p[i], p[(i + 1) % p.length], out, 0, cuts);
  const door = (x: number, z: number, half: number, y: number) => (f: ReturnType<typeof frame>): Rect[] => [[f.u(x, z) - half, f.u(x, z) + half, -Infinity, y]];

  // 남쪽: 학생생활상담소 쪽 출입구(photo-details.ts)의 흰 벽 둘레를 비워요
  const sy = ground(COUNSEL.x, 10.2) + 0.165 + DOOR_H + 1.45;
  const list = [
    wall(17, [0, 1], door(COUNSEL.x, 9.4, 1.72, sy)),
    wall(0, [-1, 0]),
    wall(1, [0, -1]),
    wall(2, [0, -1]),
    wall(3, [0, -1]),
    wall(4, [-1, 0]),
    wall(5, [0, -1]),
    wall(6, [-1, 0]),
    wall(7, [0, -1], door(-12.7, -10.6, 1.5, ground(-12.7, -11) + DOOR_H + 0.55)), // 4층 차양 출입구(access-details.ts)
    wall(8, [1, 0], door(-9.6, -2.5, 1.65, ground(-9.25, -2.5) + 2.5)), // 벽 아래 통로(maria-hill.ts)
    wall(9, [0, 1]),
    wall(10, [1, 0]),
    wall(11, [0, -1]),
  ];
  // 믿음의길 뒤편 마당 쪽 문(photo-details.ts)과 이름이 붙은 흰 옥상 벽(facades.ts)
  wall(12, [1, 0], door(-5.35, 6.7, 0.78, ground(-5.05, 6.7) - 0.1 + F * 2));
  wall(13, [0, 1]);
  // 1층 출입구 위로 나온 층(campus-scene.ts)은 벽 그림이 제 왼쪽 끝에서 시작해요
  list.push(face([-15.6, 9.55], [-9.85, 9.55], [0, 1], -15.6, () => [], ctx.entryTop));
  list.forEach(parapet);

  const brick = new THREE.Mesh(mergeGeometries(panels, false), brickMat);
  for (const g of panels) g.dispose();
  brick.receiveShadow = true;
  brick.userData.buildingId = "nichols";
  ctx.scene.add(brick);
  ctx.pickables.push(brick);
  kit.flush("nichols");
}
