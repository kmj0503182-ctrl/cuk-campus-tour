// 캐릭터용 매끄러운 곡면 도구.
// 도형을 거리 함수(SDF)로 적고 부드럽게 합친 뒤 격자에서 표면을 뽑아요(surface nets).
// 꼭짓점을 실제 표면으로 끌어당기고 법선도 거리 함수에서 구해서, 삼각형이 적어도 이음매 없이 둥글게 보여요.
import * as THREE from "three";

export type Sdf = (x: number, y: number, z: number) => number;
export type V3 = [number, number, number];
export type Box = [V3, V3];
/** 뼈 번호와 비중. 두 뼈까지 섞어요. */
export type Weight = (x: number, y: number, z: number) => [bone: number, bone2: number, amount2: number];

export type Part = {
  pos: number[];
  nor: number[];
  col: number[];
  uv: number[];
  idx: number[];
  skin: number[]; // 꼭짓점마다 [뼈, 뼈2, 뼈2 비중]
  sdf?: Sdf; // 맞닿은 곳을 어둡게 할 때 써요
  box?: Box;
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// Math.hypot은 느려서 직접 써요(표면 하나에 수십만 번 불러요)
export const len = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export function ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  const k0 = len(x / rx, y / ry, z / rz);
  const k1 = len(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

export function roundBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number) {
  const qx = Math.abs(x) - hx + r;
  const qy = Math.abs(y) - hy + r;
  const qz = Math.abs(z) - hz + r;
  return len(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

/** 굵기가 변하는 관을 이은 모양. 점은 [x, y, z, 반지름] */
export function chain(pts: [number, number, number, number][], k = 0.03): Sdf {
  return (x, y, z) => {
    let d = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az, ar] = pts[i];
      const [bx, by, bz, br] = pts[i + 1];
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz));
      const s = len(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - mix(ar, br, t);
      d = d === Infinity ? s : smin(d, s, k);
    }
    return d;
  };
}

/** 점을 매끈하게 잇는 곡선으로 바꾼 관. 소매처럼 휘어도 마디가 불룩하지 않아요. */
export function tube(pts: [number, number, number, number][], n = 9): Sdf {
  const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const radius = curve(pts.map((p, i) => [i, p[3]]));
  return chain(
    Array.from({ length: n + 1 }, (_, i) => {
      const v = line.getPoint(i / n);
      return [v.x, v.y, v.z, radius((i / n) * (pts.length - 1), 1)];
    }),
    0.004,
  );
}

/** [위치, 값, 값…] 표를 부드럽게 이어 읽어요 */
export function curve(table: number[][]) {
  return (v: number, col: number) => {
    const n = table.length;
    if (v <= table[0][0]) return table[0][col];
    if (v >= table[n - 1][0]) return table[n - 1][col];
    let i = 0;
    while (v > table[i + 1][0]) i++;
    const slope = (j: number) => {
      const a = table[Math.max(0, j - 1)];
      const b = table[Math.min(n - 1, j + 1)];
      return (b[col] - a[col]) / (b[0] - a[0]);
    };
    const [p, q] = [table[i], table[i + 1]];
    const h = q[0] - p[0];
    const t = (v - p[0]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[col] + (t3 - 2 * t2 + t) * h * slope(i) + (3 * t2 - 2 * t3) * q[col] + (t3 - t2) * h * slope(i + 1);
  };
}

type Paint = string | ((x: number, y: number, z: number) => THREE.Color);
const tmp = new THREE.Color();
function painter(paint: Paint) {
  if (typeof paint !== "string") return paint;
  const c = new THREE.Color(paint);
  return () => c;
}

function gradient(f: Sdf, x: number, y: number, z: number, e: number): V3 {
  return [
    (f(x + e, y, z) - f(x - e, y, z)) / (2 * e),
    (f(x, y + e, z) - f(x, y - e, z)) / (2 * e),
    (f(x, y, z + e) - f(x, y, z - e)) / (2 * e),
  ];
}

/** 거리 함수의 표면을 메시로 바꿔요. cell이 작을수록 촘촘해요.
 *  표면에서 먼 칸은 거리만큼 건너뛰어요. 거리가 들쭉날쭉한 모양은 leap을 줄여요. */
export function carve(f: Sdf, box: Box, cell: number, paint: Paint, weight: Weight, leap = 0.6): Part {
  const [lo, hi] = box;
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / cell) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let l = 0; l < nx; ) {
        const d = f(lo[0] + l * cell, lo[1] + j * cell, lo[2] + k * cell);
        for (let n = 1 + Math.floor((Math.abs(d) * leap) / cell); n > 0 && l < nx; n--, l++) val[i++] = d;
      }

  const part: Part = { pos: [], nor: [], col: [], uv: [], idx: [], skin: [], sdf: f, box };
  const color = painter(paint);
  const at = new Int32Array(nx * ny * nz).fill(-1);
  const [sy, sz] = [nx, nx * ny];
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  let count = 0;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = i + j * sy + k * sz;
        let inside = 0;
        for (const c of corner) if (val[o + c] < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (const [a, b] of edges) {
          const va = val[o + corner[a]], vb = val[o + corner[b]];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          x += mix(a & 1, b & 1, t);
          y += mix((a >> 1) & 1, (b >> 1) & 1, t);
          z += mix(a >> 2, b >> 2, t);
          n++;
        }
        x = lo[0] + (i + x / n) * cell;
        y = lo[1] + (j + y / n) * cell;
        z = lo[2] + (k + z / n) * cell;
        // 표면으로 끌어당기기
        for (let s = 0; s < 2; s++) {
          const d = f(x, y, z);
          const [gx, gy, gz] = gradient(f, x, y, z, 0.004);
          const g2 = Math.max(gx * gx + gy * gy + gz * gz, 0.25);
          const step = clamp(d / g2, -cell * 0.5, cell * 0.5);
          x -= gx * step; y -= gy * step; z -= gz * step;
        }
        const [gx, gy, gz] = gradient(f, x, y, z, 0.007);
        const gl = len(gx, gy, gz) || 1;
        at[o] = count++;
        part.pos.push(x, y, z);
        part.nor.push(gx / gl, gy / gl, gz / gl);
        const c = color(x, y, z);
        part.col.push(c.r, c.g, c.b);
        part.uv.push(0, 0);
        part.skin.push(...weight(x, y, z));
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) part.idx.push(a, c, b, a, d, c);
    else part.idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = i + j * sy + k * sz;
        const s = val[o] < 0;
        if (s !== val[o + 1] < 0) quad(at[o - sy - sz], at[o - sz], at[o], at[o - sy], !s);
        if (s !== val[o + sy] < 0) quad(at[o - 1 - sz], at[o - 1], at[o], at[o - sz], !s);
        if (s !== val[o + sz] < 0) quad(at[o - 1 - sy], at[o - sy], at[o], at[o - 1], !s);
      }
  return part;
}

/** (u, v) 격자로 만드는 곡면. 바깥쪽은 center에서 멀어지는 쪽이에요. */
export function sheet(
  nu: number,
  nv: number,
  at: (u: number, v: number) => V3,
  center: (u: number, v: number) => V3,
  paint: (u: number, v: number) => string,
  weight: Weight,
): Part {
  const part: Part = { pos: [], nor: [], col: [], uv: [], idx: [], skin: [] };
  const e = 1e-3;
  let vote = 0;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const p = at(u, v);
      const v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
      const [a, b, c, d] = [at(u - e, v), at(u + e, v), at(u, v0), at(u, v1)];
      const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize();
      const o = center(u, v);
      vote += n.x * (p[0] - o[0]) + n.y * (p[1] - o[1]) + n.z * (p[2] - o[2]);
      part.pos.push(...p);
      part.nor.push(n.x, n.y, n.z);
      tmp.set(paint(u, v));
      part.col.push(tmp.r, tmp.g, tmp.b);
      part.uv.push(u, v);
      part.skin.push(...weight(...p));
    }
  const w = nu + 1;
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const o = i + j * w;
      if (vote > 0) part.idx.push(o, o + 1, o + w + 1, o, o + w + 1, o + w);
      else part.idx.push(o, o + w + 1, o + 1, o, o + w, o + w + 1);
    }
  if (vote < 0) part.nor = part.nor.map((n) => -n);
  return part;
}

/** 축을 따라 두른 띠(소매 끝, 바지 접단). 색이 다른 줄은 따로 만들어 경계가 또렷해요. */
export function bands(origin: V3, axis: V3, profile: (t: number) => [h: number, r: number], colors: string[], weight: Weight, squash = 1, nu = 24): Part[] {
  const d = new THREE.Vector3(...axis).normalize();
  const a = new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize();
  const b = new THREE.Vector3().crossVectors(d, a);
  const n = colors.length;
  return colors.map((color, i) => {
    const mid = (v: number): V3 => {
      const [h] = profile((i + v) / n);
      return [origin[0] + d.x * h, origin[1] + d.y * h, origin[2] + d.z * h];
    };
    return sheet(
      nu,
      n > 1 ? 1 : 7,
      (u, v) => {
        const [, r] = profile((i + v) / n);
        const c = mid(v);
        const cs = Math.cos(u * Math.PI * 2) * r, sn = Math.sin(u * Math.PI * 2) * r * squash;
        return [c[0] + a.x * cs + b.x * sn, c[1] + a.y * cs + b.y * sn, c[2] + a.z * cs + b.z * sn];
      },
      (_, v) => mid(v),
      () => color,
      weight,
    );
  });
}

/** 점을 부드럽게 잇는 끈. up은 납작한 면이 보는 쪽이에요. */
export function strap(points: V3[], wide: number, thick: number, up: (p: THREE.Vector3) => THREE.Vector3, color: string, weight: Weight, segs = 28, nu = 8): Part {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const c3 = (v: number): V3 => line.getPoint(clamp(v)).toArray() as V3;
  return sheet(
    nu,
    segs,
    (u, v) => {
      const p = line.getPoint(clamp(v));
      const t = line.getTangent(clamp(v));
      const side = new THREE.Vector3().crossVectors(t, up(p)).normalize();
      const n = new THREE.Vector3().crossVectors(side, t).normalize();
      const end = Math.sqrt(clamp(Math.min(v, 1 - v) * segs * 0.5, 0.02, 1)); // 끝은 둥글게 오므려요
      p.addScaledVector(side, Math.cos(u * Math.PI * 2) * wide * end).addScaledVector(n, Math.sin(u * Math.PI * 2) * thick * end);
      return p.toArray() as V3;
    },
    (_, v) => c3(v),
    () => color,
    weight,
  );
}

/** 만든 조각을 옮기고 돌려요(신발처럼 한 번 만든 모양을 기울일 때). */
export function place(part: Part, m: THREE.Matrix4, weight?: Weight): Part {
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const flip = m.determinant() < 0;
  const out: Part = { ...part, pos: [], nor: [], skin: [], sdf: undefined, box: undefined };
  for (let i = 0; i < part.pos.length; i += 3) {
    v.fromArray(part.pos, i).applyMatrix4(m);
    out.pos.push(v.x, v.y, v.z);
    if (weight) out.skin.push(...weight(v.x, v.y, v.z));
    v.fromArray(part.nor, i).applyMatrix3(nm).normalize();
    out.nor.push(v.x, v.y, v.z);
  }
  if (!weight) out.skin = part.skin;
  if (flip) {
    out.idx = part.idx.slice();
    for (let i = 0; i < out.idx.length; i += 3) [out.idx[i], out.idx[i + 1]] = [out.idx[i + 1], out.idx[i]];
  }
  return out;
}

/** 다른 조각과 맞닿은 곳을 은은하게 어둡게 해요(점토 인형 같은 부드러운 그늘). */
export function shade(parts: Part[], strength = 0.34) {
  const solids = parts.filter((p) => p.sdf && p.box);
  const steps = [0.05, 0.13];
  for (const part of parts) {
    for (let i = 0; i < part.pos.length; i += 3) {
      let occ = 0;
      for (const h of steps) {
        const x = part.pos[i] + part.nor[i] * h, y = part.pos[i + 1] + part.nor[i + 1] * h, z = part.pos[i + 2] + part.nor[i + 2] * h;
        let d = h;
        for (const s of solids) {
          const [lo, hi] = s.box!;
          if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) continue;
          d = Math.min(d, s.sdf!(x, y, z));
        }
        occ += clamp((h - d) / h) * 0.5;
      }
      const k = 1 - strength * occ;
      part.col[i] *= mix(1, k, 0.85); // 붉은 기를 조금 남겨 그늘이 따뜻해 보여요
      part.col[i + 1] *= k;
      part.col[i + 2] *= k;
    }
  }
}

export function merge(parts: Part[]): THREE.BufferGeometry {
  const total = parts.reduce((n, p) => n + p.pos.length / 3, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2), si = new Uint8Array(total * 4), sw = new Float32Array(total * 4);
  const idx: number[] = [];
  let o = 0;
  for (const p of parts) {
    pos.set(p.pos, o * 3);
    nor.set(p.nor, o * 3);
    col.set(p.col, o * 3);
    uv.set(p.uv, o * 2);
    const n = p.pos.length / 3;
    for (let i = 0; i < n; i++) {
      si[(o + i) * 4] = p.skin[i * 3];
      si[(o + i) * 4 + 1] = p.skin[i * 3 + 1];
      sw[(o + i) * 4] = 1 - p.skin[i * 3 + 2];
      sw[(o + i) * 4 + 1] = p.skin[i * 3 + 2];
    }
    for (const i of p.idx) idx.push(i + o);
    o += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
