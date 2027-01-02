// 관목·산울타리·바위의 모양. 나무(trees.ts)처럼 둥글고 몽글몽글하게, 면의 명암을 매끄럽게 이어요.
// 놓는 자리와 크기는 부르는 쪽에서 정하고, 지나갈 수 없는 범위(props·post)도 그쪽에서 그대로 둬요.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clump } from "./trees";

type Pt = [number, number];
const KINDS = 5; // 모양을 몇 가지만 만들어 돌려 써요
let light = false; // 휴대폰처럼 성능이 낮은 기기에서는 면을 줄여요
export const lightShapes = (on: boolean) => void (light = on);
const made = new Map<string, THREE.BufferGeometry>();

// 아래로 갈수록 그늘지게. paint가 색에 곱해요
function shade(g: THREE.BufferGeometry, low: number) {
  const pos = g.attributes.position;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const out = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) out[i] = low + (1.06 - low) * THREE.MathUtils.smoothstep((pos.getY(i) - min.y) / (max.y - min.y), 0.1, 0.9);
  g.setAttribute("shade", new THREE.BufferAttribute(out, 1));
  g.userData.soft = true;
  return g;
}

const copy = (key: string, make: () => THREE.BufferGeometry) => {
  let g = made.get(key);
  if (!g) made.set(key, (g = make()));
  const out = g.clone();
  out.userData.soft = true;
  return out;
};
const pick = (seed: number) => Math.abs(Math.round(seed * 7.3)) % KINDS;

// 반지름 r의 둥근 떨기나무. 가운데가 원점이에요
export function bushShape(r: number, seed = 0, fine = (r >= 0.55 ? 3 : 2) - (light ? 1 : 0)) {
  const k = pick(seed);
  const g = copy(`bush${fine}|${k}`, () => {
    const b = clump({ at: [0, 0, 0], size: [1, 1, 1], flat: 1, puffs: 8 }, k + 1, fine);
    // 골이 깊으면 바위처럼 보여서 공에 가깝게 눌러요
    const pos = b.attributes.position;
    const d = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(pos, i);
      const far = d.length();
      d.multiplyScalar((0.78 * far + 0.21) / far);
      pos.setXYZ(i, d.x, d.y, d.z);
    }
    return shade(b, 0.74);
  });
  g.rotateY(seed * 2.4);
  return g.scale(r, r, r);
}

// 반지름 r의 자연석. 몇 군데를 평평하게 깎고 모서리는 둥글려요
export function rockShape(r: number, seed = 0) {
  const k = pick(seed);
  const fine = r >= 0.35 && !light ? 2 : 1;
  const g = copy(`rock${fine}|${k}`, () => {
    let b: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, fine);
    b.deleteAttribute("uv");
    b.deleteAttribute("normal");
    b = mergeVertices(b, 1e-4);
    const cuts = Array.from({ length: 9 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 9;
      const a = i * 2.39996 + k * 1.9;
      const w = Math.sqrt(1 - y * y);
      return { n: new THREE.Vector3(Math.cos(a) * w, y, Math.sin(a) * w), far: 0.74 + 0.1 * Math.sin(k * 5.1 + i * 3.7) };
    });
    const pos = b.attributes.position;
    const d = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(pos, i).normalize();
      // 깎은 면 가운데 가장 가까운 것까지. 지수를 섞어 모서리를 둥글려요
      let sum = Math.exp(-1 * 16);
      for (const { n, far } of cuts) {
        const c = d.dot(n);
        if (c > 0.05) sum += Math.exp((-far / c) * 16);
      }
      d.multiplyScalar(-Math.log(sum) / 16);
      pos.setXYZ(i, d.x, d.y, d.z);
    }
    b.computeBoundingSphere();
    b.scale(...(Array(3).fill(1 / b.boundingSphere!.radius) as [number, number, number]));
    return shade(b, 0.8);
  });
  return g.scale(r, r, r);
}

// 네 점 둘레를 y0~y1로 채우는 산울타리 한 토막. 모서리가 둥글고 겉이 조금 울퉁불퉁해요. 0→1, 3→2가 길이 방향이에요
export function hedgeShape(quad: Pt[], y0: number, y1: number) {
  const [a, b, c, d] = quad;
  const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const size = [(dist(a, b) + dist(d, c)) / 2, y1 - y0, (dist(b, c) + dist(a, d)) / 2];
  const r = Math.min(0.15, ...size.map((v) => v * 0.42));
  // 밑동은 땅에 묻히니 둥글리지 않고 밑면도 그리지 않아요
  const cuts = [Math.min(12, 2 + Math.max(1, Math.round(size[0] / 0.6))), 2, 3];
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(2, 2, 2, cuts[0], cuts[1], cuts[2]);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const under = g.groups[3]; // 상자 면의 순서: +x, -x, +y, -y, +z, -z
  const faces = Array.from(g.index!.array);
  faces.splice(under.start, under.count);
  g.setIndex(faces);
  g.clearGroups();
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const half = size.map((v) => v / 2);
  for (let i = 0; i < pos.count; i++) {
    for (let k = 0; k < 3; k++) {
      // 바깥 두 줄은 둥근 모서리에 쓰고, 나머지는 고르게 나눠요
      const t = Math.round(((pos.getComponent(i, k) + 1) / 2) * cuts[k]);
      const line = t === 0 ? -half[k] : k === 1 && t === 1 ? half[k] - r : t === cuts[k] ? half[k] : -half[k] + r + ((half[k] - r) * 2 * (t - 1)) / (cuts[k] - 2);
      p.setComponent(k, line);
      q.setComponent(k, THREE.MathUtils.clamp(line, k === 1 ? -half[k] : -half[k] + r, half[k] - r));
    }
    p.sub(q).normalize();
    const u = THREE.MathUtils.clamp((q.x + p.x * r) / size[0] + 0.5, 0, 1);
    const w = THREE.MathUtils.clamp((q.z + p.z * r) / size[2] + 0.5, 0, 1);
    const at = (k: 0 | 1) => (a[k] * (1 - u) + b[k] * u) * (1 - w) + (d[k] * (1 - u) + c[k] * u) * w;
    const [x, y, z] = [at(0), (y0 + y1) / 2 + q.y + p.y * r, at(1)];
    // 안쪽으로만 눌러서 원래 크기를 넘지 않아요
    const dent = (Math.sin(x * 9.1 + z * 4.3) + Math.sin(z * 8.3 - y * 7.7 + 1.3) + 2) * 0.014;
    pos.setXYZ(i, x - p.x * dent, y - p.y * dent, z - p.z * dent);
  }
  // 네 점이 도는 방향에 따라 안팎이 뒤집히지 않게
  const turn = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  if (turn < 0) {
    const index = g.index!;
    for (let i = 0; i < index.count; i += 3) {
      const keep = index.getX(i);
      index.setX(i, index.getX(i + 2));
      index.setX(i + 2, keep);
    }
  }
  return shade(g, 0.78);
}
// x, z가 가운데인 네모 토막
export const hedgeBox = (x: number, y: number, z: number, w: number, h: number, d: number) =>
  w >= d
    ? hedgeShape([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], y, y + h)
    : hedgeShape([[x - w / 2, z + d / 2], [x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2]], y, y + h);

// 시설물을 색마다 꼭짓점에 칠해 한 덩어리로 합칠 수 있게 다듬어요. 위의 둥근 모양은 명암을 매끄럽게, 나머지는 면마다 또렷하게 둬요
export function paint(hex: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) {
  const soft = !!g.userData.soft;
  if (m) g.applyMatrix4(m);
  if (soft) g.computeVertexNormals();
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  flat.deleteAttribute("uv");
  if (!soft) flat.computeVertexNormals();
  const col = new THREE.Color(hex);
  const dark = flat.attributes.shade;
  const n = flat.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = dark ? dark.getX(i) : 1;
    arr[i * 3] = col.r * k;
    arr[i * 3 + 1] = col.g * k;
    arr[i * 3 + 2] = col.b * k;
  }
  flat.deleteAttribute("shade");
  flat.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return flat;
}

// 혼자 놓이는 관목(색마다 따로 합치는 시설 쪽에서 써요)
export function shrubMesh(hex: string, g: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(paint(hex, g), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
// 색을 인스턴스마다 곱할 때 쓰는 흰 바탕 모양
export const whiteShape = (g: THREE.BufferGeometry) => paint("#ffffff", g);
