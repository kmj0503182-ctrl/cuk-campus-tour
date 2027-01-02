// 캠퍼스 나무 세 그루: 큰 벚나무, 가운데 소나무, 작은 단풍나무. 단위는 장면의 칸(학생 키 약 1.14).
// 계절마다 갈아 끼울 수 있게 줄기(wood)·잎(leaf)·쌓인 눈(snow)을 따로 만들어요.
// 잎은 흰 바탕에 명암만 넣어서, 인스턴스 색(seasons.ts의 LOOKS)을 곱하면 그 계절 색이 돼요.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type TreeKind = "cherry" | "pine" | "maple";
export type TreeParts = {
  wood: THREE.BufferGeometry;
  twig: THREE.BufferGeometry | null; // 잎이 지면 드러나는 잔가지
  leaf: THREE.BufferGeometry;
  snow: THREE.BufferGeometry; // 겨울에만 보여요
  bark: string;
  evergreen: boolean; // 겨울에도 잎이 남는지
};

type V3 = [number, number, number];
type Ball = [number, number, number, number]; // 가운데와 반지름
type Clump = { at: V3; size: V3; flat: number; puffs: number }; // size: 가로·위·앞뒤 반지름, flat: 아래쪽을 누르는 정도(1이면 그대로), puffs: 몽글몽글한 덩이 수

const smooth = THREE.MathUtils.smoothstep;
const vec = (p: V3) => new THREE.Vector3(...p);

function paint(g: THREE.BufferGeometry, shade: (p: THREE.Vector3, n: THREE.Vector3) => number) {
  const { position, normal } = g.attributes;
  const out = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) out.fill(shade(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i)), i * 3, i * 3 + 3);
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
}

// 끝으로 갈수록 가늘어지는 가지. flare: 밑동이 뿌리 쪽으로 벌어지는 정도
function limb(path: V3[], r0: number, r1: number, steps: number, sides: number, lift = 0, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps);
    const r = THREE.MathUtils.lerp(r0, r1, Math.pow(i / steps, 0.8)) * (1 + flare * Math.pow(1 - i / steps, 6));
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y + lift * r, p.z);
    }
  }
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

// 몽글몽글한 덩이를 둘러 하나로 뭉친 잎. 이음새가 없어요
export function clump({ at, size, flat, puffs }: Clump, seed: number, detail: number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  // 공 표면에 고르게 덩이를 놓고, 크기와 자리를 조금씩 흩트려요
  const balls: Ball[] = [[0, 0, 0, 0.72]];
  for (let k = 0; k < puffs; k++) {
    const y = 1 - (2 * (k + 0.5)) / puffs;
    const a = k * 2.39996 + seed * 1.3;
    const w = Math.sqrt(1 - y * y);
    const jig = Math.sin(seed * 12.9 + k * 78.2) * 0.5;
    const out = 0.56 + jig * 0.08;
    balls.push([Math.cos(a) * w * out, y * out, Math.sin(a) * w * out, 0.43 + jig * 0.1]);
  }
  const pos = g.attributes.position;
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    let sum = 0;
    for (const [x, y, z, r] of balls) {
      const along = d.x * x + d.y * y + d.z * z;
      const h = r * r - (x * x + y * y + z * z) + along * along;
      if (h > 0) sum += Math.exp((along + Math.sqrt(h)) * 34);
    }
    d.multiplyScalar(Math.log(sum) / 34);
    pos.setXYZ(i, at[0] + d.x * size[0], at[1] + d.y * size[1] * (d.y < 0 ? flat : 1), at[2] + d.z * size[2]);
  }
  g.computeVertexNormals();
  return g;
}

// 가지 끝이 잎 밖으로 나오지 않게 가까운 잎 덩어리 안으로 당겨요
function tuck(p: V3, clumps: Clump[]): V3 {
  let best: V3 = p;
  let least = Infinity;
  for (const { at, size, flat } of clumps) {
    const q = p.map((v, i) => (v - at[i]) / (size[i] * (i === 1 && v < at[1] ? flat : 1)));
    const far = Math.hypot(...q);
    if (far >= least) continue;
    least = far;
    const k = far > 0.68 ? 0.68 / far : 1;
    best = p.map((v, i) => at[i] + (v - at[i]) * k) as V3;
  }
  return best;
}

// 잎 덩어리 위에 도톰하게 얹힌 눈. 가장자리는 잎 속으로 스며들어요
function snowOn(src: THREE.BufferGeometry, thick: number) {
  const g = src.clone();
  const { position, normal } = g.attributes;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    const wave = Math.sin(p.x * 7 + p.z * 3) * 0.1 + Math.sin(p.z * 9 - p.x * 4) * 0.08;
    const on = smooth(n.y + wave, 0.12, 0.5);
    p.addScaledVector(n, on * thick - (1 - on) * 0.05);
    p.y += on * thick * 0.5;
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

// 줄기에서 갈라져 나가는 잔가지. 잎이 지는 겨울에 드러나요
type Branch = { path: V3[]; r: number };
function twigs({ path, r }: Branch, seed: number, count: number, reach: number): Branch[] {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  return Array.from({ length: count }, (_, k) => {
    const t = 0.42 + (0.5 * (k + 0.5)) / count;
    const a = curve.getPointAt(t);
    const dir = curve.getTangentAt(t);
    const turn = seed * 1.7 + k * 2.4;
    const side = new THREE.Vector3(Math.cos(turn), 0.55, Math.sin(turn)).normalize();
    const len = reach * (1 - t * 0.45);
    const b = a.clone().addScaledVector(dir, len * 0.45).addScaledVector(side, len * 0.35);
    const c = b.clone().addScaledVector(dir, len * 0.25).addScaledVector(side, len * 0.45);
    return { path: [a.toArray(), b.toArray(), c.toArray()] as V3[], r: r * 0.42 };
  });
}

// 잎이 있을 때 가지가 잎 사이나 위로 삐져나오지 않는지. 잎 아래로 보이는 것은 괜찮아요
function hidden({ path }: Branch, clumps: Clump[]) {
  const curve = new THREE.CatmullRomCurve3(path.map(vec));
  return curve.getPoints(8).every((p) => {
    const under = Math.min(...clumps.filter(({ at, size }) => Math.hypot((p.x - at[0]) / size[0], (p.z - at[2]) / size[2]) < 1).map(({ at }) => at[1]));
    if (Number.isFinite(under) && p.y < under) return true;
    return clumps.some(({ at, size, flat }) => Math.hypot((p.x - at[0]) / size[0], (p.y - at[1]) / (size[1] * (p.y < at[1] ? flat : 1)), (p.z - at[2]) / size[2]) < 0.74);
  });
}

const tidy = (list: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(list, false)!;
  list.forEach((x) => x.dispose());
  return g;
};

type Grain = { detail: number; lite: boolean };
function assemble(trunk: Branch[], boughs: Branch[], small: Branch[], clumps: Clump[], { detail, lite }: Grain, bark: string, evergreen: boolean, foot: number, forks = 0): TreeParts {
  const fit = (list: Branch[]) =>
    list
      .map(({ path: [a, b, c], r }) => {
        const end = tuck(c, clumps);
        return { path: [a, b.map((v, i) => v + (end[i] - c[i]) * 0.6) as V3, end], r };
      })
      .filter((b) => hidden(b, clumps));
  small = fit(small);
  if (forks) small = [...small, ...fit(small.flatMap((b, i) => twigs(b, i + 3, forks, 0.5)))];
  // 멀리서 보는 나무(lite)는 마디와 모서리를 줄여요
  const stick = (b: Branch, end: number, steps: number, sides: number, flare = 0) => limb(b.path, b.r, b.r * end, lite ? Math.ceil(steps / 2) : steps, lite ? Math.max(3, sides - 3) : sides, 0, flare);
  const shade = (g: THREE.BufferGeometry) => paint(g, (p) => 0.82 + 0.18 * smooth(p.y, 0, 0.5));
  const wood = tidy([
    ...trunk.map((b) => stick(b, trunk.length > 1 ? 0.16 : 0.42, 9, 8, 0.55)),
    ...boughs.map((b) => stick(b, 0.35, 4, 6)),
  ]);
  shade(wood);
  const twig = small.length ? shade(tidy(small.map((b) => stick(b, 0.3, 2, 4)))) : null;
  const lumps = clumps.map((c, i) => clump(c, i + 1, detail));
  const drift = new THREE.SphereGeometry(1, lite ? 8 : 14, lite ? 2 : 5, 0, Math.PI * 2, 0, Math.PI / 2);
  drift.deleteAttribute("uv");
  drift.scale(foot, foot * 0.24, foot * 0.92);
  const snow = tidy([
    drift,
    ...(evergreen ? lumps.map((g) => snowOn(g, 0.075)) : (lite ? boughs : [...boughs, ...small]).map((b) => limb(b.path, Math.max(b.r * 0.95, 0.017), Math.max(b.r * 0.4, 0.01), lite ? 2 : 3, lite ? 3 : 4, 0.75))),
  ]);
  paint(snow, () => 1);
  const [low, high] = [Math.min(...clumps.map((c) => c.at[1])) - 0.4, Math.max(...clumps.map((c) => c.at[1])) + 0.4];
  // 아래와 안쪽은 어둡게, 햇빛 받는 위는 밝게
  const leaf = tidy(lumps.map((g) => paint(g, (p, n) => 0.7 + 0.16 * smooth(p.y, low, high) + 0.14 * smooth(n.y, -0.5, 0.8))));
  return { wood, twig, leaf, snow, bark, evergreen };
}

const PINE_TRUNK: Branch = { path: [[-0.12, -0.1, 0], [0.02, 0.5, 0.02], [0.2, 1.1, 0.06], [0.06, 1.75, 0], [-0.1, 2.3, -0.05], [0.04, 2.8, 0]], r: 0.17 };

const BUILD: Record<TreeKind, (grain: Grain) => TreeParts> = {
  // 큰 나무: 낮게 갈라져 옆으로 넓게 퍼지는 벚나무
  cherry(grain) {
    const trunk: Branch[] = [{ path: [[0, -0.1, 0], [0.03, 0.45, 0.02], [-0.04, 0.95, 0], [0.02, 1.45, -0.05]], r: 0.25 }];
    const boughs: Branch[] = [
      { path: [[-0.02, 0.85, 0], [-0.5, 1.4, 0.12], [-1.05, 1.85, 0.2], [-1.4, 2.1, 0.15]], r: 0.14 },
      { path: [[0, 1.0, 0], [0.45, 1.5, 0.1], [0.95, 2.05, 0.18], [1.2, 2.4, 0.1]], r: 0.135 },
      { path: [[0, 1.3, -0.04], [-0.05, 1.9, -0.1], [0.05, 2.5, -0.05], [-0.1, 3.05, 0]], r: 0.13 },
      { path: [[0, 1.1, 0], [-0.1, 1.55, -0.5], [-0.05, 2.0, -0.95], [-0.2, 2.25, -1.15]], r: 0.11 },
      { path: [[0, 1.15, 0], [0.1, 1.6, 0.45], [0.05, 2.0, 0.85], [0.15, 2.3, 1.05]], r: 0.1 },
    ];
    const small = boughs.flatMap((b, i) => twigs(b, i + 1, 8, 0.95));
    return assemble(trunk, boughs, small, [
      { at: [-1.02, 2.1, 0.12], size: [0.88, 0.72, 0.8], flat: 0.72, puffs: 13 },
      { at: [1.0, 2.32, 0.05], size: [0.84, 0.74, 0.8], flat: 0.72, puffs: 13 },
      { at: [-0.05, 2.85, 0.02], size: [1.02, 0.86, 0.95], flat: 0.75, puffs: 15 },
      { at: [-0.1, 2.12, -0.82], size: [0.84, 0.62, 0.68], flat: 0.72, puffs: 12 },
      { at: [0.12, 2.02, 0.78], size: [0.8, 0.6, 0.64], flat: 0.72, puffs: 12 },
    ], grain, "#7D6255", false, 0.62, 2);
  },
  // 가운데 나무: 줄기가 굽고 잎이 구름처럼 층층이 얹힌 소나무
  pine(grain) {
    const trunk = [PINE_TRUNK];
    const boughs: Branch[] = [
      { path: [[0.2, 1.05, 0.06], [0.55, 1.28, 0.12], [0.92, 1.4, 0.14]], r: 0.085 },
      { path: [[0.14, 1.45, 0.03], [-0.3, 1.68, 0.12], [-0.74, 1.8, 0.16]], r: 0.08 },
      { path: [[0.06, 1.75, 0], [0.2, 1.95, -0.32], [0.24, 2.08, -0.66]], r: 0.07 },
      { path: [[-0.04, 2.0, 0], [0.28, 2.15, 0.16], [0.6, 2.26, 0.24]], r: 0.06 },
      { path: [[-0.06, 2.1, -0.02], [-0.22, 2.3, -0.08], [-0.4, 2.4, -0.12]], r: 0.05 },
    ];
    return assemble(trunk, boughs, [], [
      { at: [0.92, 1.44, 0.14], size: [0.62, 0.36, 0.5], flat: 0.4, puffs: 11 },
      { at: [-0.78, 1.82, 0.16], size: [0.66, 0.38, 0.52], flat: 0.4, puffs: 11 },
      { at: [0.26, 2.02, -0.6], size: [0.62, 0.36, 0.48], flat: 0.4, puffs: 11 },
      { at: [0.62, 2.3, 0.26], size: [0.56, 0.36, 0.48], flat: 0.4, puffs: 11 },
      { at: [-0.42, 2.44, -0.12], size: [0.54, 0.36, 0.5], flat: 0.42, puffs: 11 },
      { at: [0.06, 2.84, 0], size: [0.68, 0.46, 0.58], flat: 0.42, puffs: 13 },
    ], grain, "#A0674A", true, 0.5);
  },
  // 작은 나무: 밑동에서 세 줄기로 갈라지는 달걀꼴 단풍나무
  maple(grain) {
    const trunk: Branch[] = [
      { path: [[0, -0.08, 0], [0.02, 0.35, 0], [0.05, 0.8, 0.02], [0.02, 1.35, 0]], r: 0.115 },
      { path: [[-0.03, 0.05, 0], [-0.16, 0.42, 0.04], [-0.32, 0.85, 0.08], [-0.42, 1.25, 0.1]], r: 0.085 },
      { path: [[0.03, 0.12, 0], [0.18, 0.48, -0.06], [0.34, 0.88, -0.12], [0.42, 1.2, -0.16]], r: 0.08 },
    ];
    const boughs: Branch[] = [
      { path: [[0.05, 0.85, 0.02], [-0.02, 1.2, 0.2], [-0.06, 1.55, 0.3]], r: 0.05 },
      { path: [[0.05, 1.0, 0.02], [0.12, 1.4, -0.1], [0.05, 1.85, -0.08]], r: 0.05 },
      { path: [[-0.26, 0.72, 0.06], [-0.42, 0.98, 0.18], [-0.55, 1.12, 0.26]], r: 0.04 },
      { path: [[0.28, 0.76, -0.1], [0.44, 0.98, 0.02], [0.56, 1.14, 0.1]], r: 0.04 },
      { path: [[0.04, 0.8, 0], [0, 1.05, -0.25], [-0.06, 1.3, -0.42]], r: 0.04 },
    ];
    const small = [...trunk, ...boughs].flatMap((b, i) => twigs(b, i + 2, i < 3 ? 6 : 4, 0.55));
    return assemble(trunk, boughs, small, [
      { at: [0.02, 1.62, 0], size: [0.5, 0.62, 0.5], flat: 0.8, puffs: 13 },
      { at: [-0.34, 1.2, 0.12], size: [0.46, 0.44, 0.46], flat: 0.75, puffs: 11 },
      { at: [0.36, 1.16, 0.02], size: [0.46, 0.44, 0.46], flat: 0.75, puffs: 11 },
      { at: [0.0, 1.14, -0.28], size: [0.46, 0.42, 0.4], flat: 0.75, puffs: 11 },
      { at: [0.04, 1.06, 0.3], size: [0.42, 0.36, 0.36], flat: 0.75, puffs: 10 },
    ], grain, "#75594A", false, 0.4);
  },
};

// detail: 잎의 촘촘함(가까이 3, 낮은 사양 2, 멀리 1). lite: 줄기와 눈도 성기게
export const buildTree = (kind: TreeKind, detail = 4, lite = false) => BUILD[kind]({ detail, lite });

// 캐릭터를 가리는지 따질 때만 쓰는 가장 성긴 모양
export function hitShape(kind: TreeKind) {
  const { wood, twig, leaf, snow } = BUILD[kind]({ detail: 0, lite: true });
  twig?.dispose();
  snow.dispose();
  return tidy([wood, leaf]);
}

// 줄기를 두른 띠(볏짚 싸개). 줄기가 굽은 대로 따라가요. 소나무에만 써요
export function trunkRing(y0: number, y1: number) {
  const curve = new THREE.CatmullRomCurve3(PINE_TRUNK.path.map(vec));
  const at = (y: number) => curve.getPoints(60).reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)).toArray() as V3;
  return limb([at(y0), at((y0 + y1) / 2), at(y1)], PINE_TRUNK.r * 1.08, PINE_TRUNK.r * 0.98, 2, 9);
}
