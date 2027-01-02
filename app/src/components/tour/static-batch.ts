// 움직이지 않는 물체를 구역별로 합쳐 그리기 호출을 줄여요.
// 재질의 색만 다르면 색을 꼭짓점에 옮겨 담아 한 덩어리로 그려요. 보이는 모습은 그대로예요.
// 원래 물체는 누르기 판정에 쓰려고 장면에 남겨 두고, 카메라가 보지 않는 층(PICK_LAYER)으로 옮겨요.
import * as THREE from "three";

export const PICK_LAYER = 1;
const CELL = 60; // 한 구역의 크기. 작을수록 화면 밖 물체를 잘 건너뛰고, 클수록 호출이 줄어요

type Part = { mesh: THREE.Mesh; material: THREE.Material; start: number; count: number };

const WHITE = new THREE.Color(1, 1, 1);
const SKIP = new Set(["uuid", "id", "name", "color", "userData", "version", "_listeners", "onBeforeCompile", "customProgramCacheKey"]);

// 색을 뺀 나머지가 모두 같은 재질끼리 같은 글자가 나와요
function materialKey(m: THREE.Material) {
  const out: string[] = [m.customProgramCacheKey(), String(m.userData.snow)];
  for (const [k, v] of Object.entries(m)) {
    if (SKIP.has(k) || typeof v === "function") continue;
    if (v instanceof THREE.Texture) out.push(`${k}:${v.uuid}`);
    else if (v instanceof THREE.Color) out.push(`${k}:${v.getHexString()}`);
    else out.push(`${k}:${JSON.stringify(v)}`);
  }
  // 불빛은 계절마다 밝기가 바뀌어서, 같은 재질을 쓰는 것끼리만 합쳐요
  const glow = (m as THREE.MeshStandardMaterial).emissive;
  if (glow && glow.getHex() !== 0) out.push(m.uuid);
  return out.join("|");
}

// 꼭짓점 값이 실수로 차례대로 담긴 것만 합쳐요
const simple = (g: THREE.BufferGeometry) =>
  Object.entries({ position: 3, normal: 3, color: 3, uv: 2 }).every(([k, n]) => {
    const a = g.attributes[k];
    return !a || (a instanceof THREE.BufferAttribute && a.array instanceof Float32Array && a.itemSize === n);
  });

const plain = (o: THREE.Object3D): o is THREE.Mesh =>
  o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof THREE.SkinnedMesh) && !Object.keys(o.geometry.morphAttributes).length && simple(o.geometry);

// 비치는 재질은 그리는 순서가 모습을 바꿔서 합치지 않아요
const fits = (m: THREE.Material) =>
  !m.transparent && m.visible && (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial);

function partsOf(mesh: THREE.Mesh): Part[] {
  const g = mesh.geometry;
  const total = g.index ? g.index.count : g.attributes.position.count;
  if (!Array.isArray(mesh.material)) return [{ mesh, material: mesh.material, start: 0, count: total }];
  const list = mesh.material;
  return g.groups.map((r) => ({ mesh, material: list[r.materialIndex ?? 0], start: r.start, count: Math.min(r.count, total - r.start) }));
}

// tint: mixed는 재질 색을 꼭짓점에 곱해 담고, own은 원래 꼭짓점 색만 옮겨요
function join(parts: Part[], tint: "none" | "own" | "mixed", uv: boolean) {
  const size = parts.reduce((n, p) => n + p.count, 0);
  const index = new Uint32Array(size);
  const spots = parts.map((p) => {
    // 쓰는 꼭짓점만 옮겨요(재질이 둘인 물체는 반쪽만 쓰여요)
    const src = p.mesh.geometry.index;
    const seen = new Int32Array(p.mesh.geometry.attributes.position.count).fill(-1);
    const list: number[] = [];
    const order = new Uint32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const v = src ? src.getX(p.start + i) : p.start + i;
      if (seen[v] < 0) {
        seen[v] = list.length;
        list.push(v);
      }
      order[i] = seen[v];
    }
    return { list, order };
  });
  const verts = spots.reduce((n, s) => n + s.list.length, 0);
  const position = new Float32Array(verts * 3);
  const normal = new Float32Array(verts * 3);
  const color = tint !== "none" ? new Float32Array(verts * 3) : null;
  const uvs = uv ? new Float32Array(verts * 2) : null;
  const nm = new THREE.Matrix3();
  let base = 0;
  let at = 0;
  parts.forEach((p, k) => {
    const { list, order } = spots[k];
    const a = p.mesh.geometry.attributes;
    const [P, N, C, T] = [a.position.array, a.normal?.array, p.material.vertexColors ? a.color?.array : undefined, a.uv?.array];
    const m = p.mesh.matrixWorld.elements;
    const n = nm.getNormalMatrix(p.mesh.matrixWorld).elements;
    const own = tint === "mixed" ? (p.material as THREE.MeshStandardMaterial).color : WHITE;
    // 꼭짓점이 수십만 개라 벡터를 만들지 않고 바로 계산해요
    for (let i = 0; i < list.length; i++) {
      const s = list[i] * 3;
      const o = (base + i) * 3;
      const x = P[s];
      const y = P[s + 1];
      const z = P[s + 2];
      position[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      position[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      position[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      if (N) {
        const nx = N[s];
        const ny = N[s + 1];
        const nz = N[s + 2];
        const gx = n[0] * nx + n[3] * ny + n[6] * nz;
        const gy = n[1] * nx + n[4] * ny + n[7] * nz;
        const gz = n[2] * nx + n[5] * ny + n[8] * nz;
        const len = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
        normal[o] = gx / len;
        normal[o + 1] = gy / len;
        normal[o + 2] = gz / len;
      }
      if (color) {
        color[o] = own.r * (C ? C[s] : 1);
        color[o + 1] = own.g * (C ? C[s + 1] : 1);
        color[o + 2] = own.b * (C ? C[s + 2] : 1);
      }
      if (uvs && T) {
        uvs[(base + i) * 2] = T[list[i] * 2];
        uvs[(base + i) * 2 + 1] = T[list[i] * 2 + 1];
      }
    }
    // 거울처럼 뒤집힌 물체는 면이 도는 방향도 뒤집어요
    const flip = p.mesh.matrixWorld.determinant() < 0;
    for (let i = 0; i < order.length; i++) index[at + (flip ? i - (i % 3) + (2 - (i % 3)) : i)] = base + order[i];
    at += order.length;
    base += list.length;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  if (color) g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  if (uvs) g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** 장면을 다 짓고 재질 셰이더까지 입힌 뒤에 한 번 불러요. skip: 움직이거나 나타났다 사라지는 것 */
export function batchStatic(scene: THREE.Scene, skip: THREE.Object3D[]) {
  scene.updateMatrixWorld(true);
  const away = new Set(skip);
  const keys = new Map<THREE.Material, string>();
  const bins = new Map<string, Part[]>();
  const box = new THREE.Box3();
  const mid = new THREE.Vector3();
  const walk = (o: THREE.Object3D) => {
    if (away.has(o) || !o.visible) return;
    if (plain(o)) {
      const parts = partsOf(o);
      if (parts.length && parts.every((p) => fits(p.material))) {
        o.geometry.computeBoundingBox();
        box.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).getCenter(mid);
        const cell = `${Math.floor(mid.x / CELL)},${Math.floor(mid.z / CELL)}`;
        for (const p of parts) {
          if (!keys.has(p.material)) keys.set(p.material, materialKey(p.material));
          const key = [cell, o.castShadow, o.receiveShadow, o.renderOrder, o.frustumCulled, keys.get(p.material)].join("|");
          const bin = bins.get(key);
          if (bin) bin.push(p);
          else bins.set(key, [p]);
        }
      }
    }
    o.children.forEach(walk);
  };
  walk(scene);

  // 재질이 하나뿐이고 합칠 짝도 없는 물체는 그대로 두어요
  for (const [key, bin] of bins) if (bin.length === 1 && !Array.isArray(bin[0].mesh.material)) bins.delete(key);
  const made = new Map<string, THREE.Material>();
  for (const parts of bins.values()) {
    const { mesh: first, material } = parts[0];
    const same = parts.every((p) => p.material === material);
    let use = material;
    if (!same) {
      const k = keys.get(material)!;
      let white = made.get(k);
      if (!white) {
        white = material.clone() as THREE.MeshStandardMaterial;
        (white as THREE.MeshStandardMaterial).color.set("#ffffff");
        white.vertexColors = true;
        white.onBeforeCompile = material.onBeforeCompile;
        white.customProgramCacheKey = material.customProgramCacheKey;
        made.set(k, white);
      }
      use = white;
    }
    const map = Object.values(material).some((v) => v instanceof THREE.Texture);
    const merged = new THREE.Mesh(join(parts, same ? (material.vertexColors ? "own" : "none") : "mixed", map), use);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    merged.frustumCulled = first.frustumCulled;
    merged.matrixAutoUpdate = false;
    scene.add(merged);
    for (const p of parts) p.mesh.layers.set(PICK_LAYER);
  }
}
