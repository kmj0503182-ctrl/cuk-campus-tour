// 고양이 두 마리의 모델. 턴어라운드 시트의 비율을 따라 서 있는 몸과 앉은 몸을 저마다 이음매 없는 한 덩어리로 빚어요.
// 단위는 고양이 기준(등 높이 약 1.2)이고, 앞이 +z, 바닥이 y = 0이에요.
// 무늬는 화면의 점마다 몸 위의 자리를 보고 칠해서(COAT), 그물이 성겨도 가장자리가 매끈해요.
import * as THREE from "three";
import {
  carve,
  chain,
  ellipsoid,
  len,
  merge,
  shade,
  smax,
  smin,
  smooth,
  tube,
  type Box,
  type Part,
  type Sdf,
  type V3,
  type Weight,
} from "./character-mesh";

type Pose = "stand" | "sit";
export type CoatId = "tuxedo" | "mackerel";

const COATS = {
  tuxedo: { base: "#2B2C31", dark: "#2B2C31", pale: "#F4F1EA", ear: "#C98583", eye: "#E8B92E" },
  mackerel: { base: "#A3978A", dark: "#544C45", pale: "#DDD3C7", ear: "#D9A39C", eye: "#A9B955" },
};
const [INK, NOSE, MOUTH, SHINE] = ["#121216", "#DB9A92", "#6E5450", "#FFFFFF"];

// ---------- 몸 ----------
const B = { body: 0, frontL: 1, frontR: 2, backL: 3, backR: 4, head: 5, tail: 6 } as const;
const HEAD: Record<Pose, V3> = { stand: [0, 1.19, 0.62], sit: [0, 1.3, 0.62] };
const TAIL: Record<Pose, V3> = { stand: [0, 0.94, -0.72], sit: [0, 0.2, -0.36] };
const LEGS = { front: [0.25, 0.62, 0.38], back: [0.26, 0.62, -0.5] } as Record<
  "front" | "back",
  V3
>;
const PIVOT: V3 = [0, 0.72, 0.4]; // 앉으려고 몸을 낮출 때의 축(앞가슴)

const TAIL_LINE: Record<Pose, [number, number, number, number][]> = {
  stand: [
    [0, 0.9, -0.6, 0.13],
    [0, 0.95, -0.92, 0.112],
    [0, 1.1, -1.15, 0.108],
    [0, 1.36, -1.27, 0.108],
    [0, 1.64, -1.22, 0.106],
  ],
  sit: [
    [0, 0.24, -0.24, 0.13],
    [0, 0.13, -0.6, 0.112],
    [0, 0.18, -0.95, 0.108],
    [0, 0.35, -1.18, 0.108],
    [0, 0.52, -1.26, 0.106],
  ],
};

/** 머리. 원점이 머리 가운데예요 */
const headSdf: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y, z, 0.375, 0.27, 0.31);
  d = smin(d, ellipsoid(ax - 0.15, y + 0.09, z - 0.06, 0.2, 0.15, 0.2), 0.12); // 통통한 볼
  d = smin(d, ellipsoid(ax - 0.045, y + 0.11, z - 0.29, 0.09, 0.07, 0.085), 0.08); // 주둥이
  return d;
};
/** 세모 귀. 앞뒤로 납작하고 앞이 오목해요. 끝이 가늘어서 따로 촘촘하게 빚어요 */
const earShape = chain(
  [
    [0.19, 0.09, 0, 0.175],
    [0.262, 0.315, 0, 0.052],
  ],
  0.01,
);
const EAR_THIN = 0.6;
const earSdf: Sdf = (x, y, z) => {
  const ax = Math.abs(x);
  const ear = earShape(ax, y, (z + 0.02) / EAR_THIN) * EAR_THIN;
  return smax(ear, -ellipsoid(ax - 0.215, y - 0.18, z - 0.1, 0.07, 0.1, 0.05), 0.04);
};

const paw = (x: number, y: number, z: number, px: number, pz: number) => {
  const [dx, dz] = [x - px, z - pz];
  const d = ellipsoid(dx, y - 0.075, dz, 0.125, 0.09, 0.155);
  return smax(d, -y, 0.03);
};
const paired =
  (f: Sdf): Sdf =>
  (x, y, z) =>
    f(Math.abs(x), y, z);

function bodySdf(pose: Pose): Sdf {
  const [, hy, hz] = HEAD[pose];
  const tail = tube(TAIL_LINE[pose], 16);
  if (pose === "stand") {
    const front = paired(
      chain(
        [
          [0.24, 0.66, 0.36, 0.2],
          [0.25, 0.38, 0.37, 0.145],
          [0.25, 0.1, 0.38, 0.118],
        ],
        0.06,
      ),
    );
    const back = paired(
      chain(
        [
          [0.24, 0.66, -0.42, 0.27],
          [0.265, 0.4, -0.5, 0.18],
          [0.262, 0.24, -0.6, 0.125],
          [0.262, 0.09, -0.56, 0.115],
        ],
        0.07,
      ),
    );
    return (x, y, z) => {
      let d = ellipsoid(x, y - 0.79, z + 0.36, 0.475, 0.42, 0.46);
      d = smin(d, ellipsoid(x, y - 0.75, z + 0.02, 0.45, 0.4, 0.5), 0.2);
      d = smin(d, ellipsoid(x, y - 0.78, z - 0.4, 0.41, 0.385, 0.37), 0.2);
      d = smin(d, ellipsoid(x, y - 1.0, z - 0.52, 0.3, 0.26, 0.27), 0.16); // 목
      d = smin(d, front(x, y, z), 0.12);
      d = smin(d, back(x, y, z), 0.12);
      const ax = Math.abs(x);
      d = smin(d, paw(ax, y, z, 0.255, 0.44), 0.05);
      d = smin(d, paw(ax, y, z, 0.265, -0.5), 0.05);
      d = smin(d, tail(x, y, z), 0.09);
      return smin(d, headSdf(x, y - hy, z - hz), 0.07);
    };
  }
  const front = paired(
    chain(
      [
        [0.2, 0.74, 0.5, 0.2],
        [0.185, 0.42, 0.58, 0.14],
        [0.18, 0.1, 0.61, 0.115],
      ],
      0.06,
    ),
  );
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = ellipsoid(x, y - 0.42, z + 0.02, 0.49, 0.46, 0.43);
    d = smin(d, ellipsoid(x, y - 0.8, z - 0.34, 0.4, 0.4, 0.37), 0.28);
    d = smin(d, ellipsoid(x, y - 1.06, z - 0.5, 0.29, 0.26, 0.26), 0.2); // 목
    d = smin(d, front(x, y, z), 0.09);
    d = smin(d, ellipsoid(ax - 0.33, y - 0.31, z - 0.0, 0.2, 0.31, 0.33), 0.06); // 허벅지
    d = smin(d, paw(ax, y, z, 0.18, 0.68), 0.05);
    d = smin(d, paw(ax, y, z, 0.37, 0.3), 0.045);
    d = smin(d, tail(x, y, z), 0.08);
    d = smin(d, headSdf(x, y - hy, z - hz), 0.07);
    return smax(d, -y, 0.04); // 바닥에 닿은 엉덩이는 납작하게
  };
}

/** 머리에 가까울수록 1 */
const headness = (pose: Pose, x: number, y: number, z: number) => {
  const [, hy, hz] = HEAD[pose];
  return 1 - smooth(1.02, 1.45, len(x / 0.4, (y - hy) / (y > hy ? 0.5 : 0.27), (z - hz) / 0.36));
};
const tailness = (pose: Pose, y: number, z: number) =>
  pose === "stand" ? smooth(-0.76, -0.9, z) : smooth(-0.38, -0.54, z) * (y < 0.75 ? 1 : 0);

const weights =
  (pose: Pose): Weight =>
  (x, y, z) => {
    const head = headness(pose, x, y, z);
    if (head > 0) return [B.body, B.head, head];
    const tail = tailness(pose, y, z);
    if (tail > 0) return [B.body, B.tail, tail];
    if (pose === "sit") return [B.body, B.body, 0];
    const isFront = z > -0.05;
    const [lx, , lz] = LEGS[isFront ? "front" : "back"];
    const reach = 1 - smooth(0.2, 0.42, len(Math.abs(x) - lx, z - lz));
    const bone = (isFront ? B.frontL : B.backL) + (x > 0 ? 0 : 1);
    return [B.body, bone, (1 - smooth(0.28, 0.66, y)) * reach];
  };

// ---------- 무늬 ----------
// 저마다 "경계에서 떨어진 거리"를 재요. 0보다 크면 그 색이에요. x = 짙은 무늬, y = 흰 털
const COAT = /* glsl */ `
uniform vec3 uBase, uDark, uPale, uEar, uHead;
uniform float uSit, uTabby;
varying vec3 vSpot; // 자세를 잡기 전 몸 위의 자리
varying vec4 vPart; // 머리, 꼬리, 꼬리 끝까지 남은 거리, 털인지
float any2(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
float both2(float a, float b, float k) { return -any2(-a, -b, k); }
float inside(float d) { float w = clamp(fwidth(d) * 0.75, 0.002, 0.03); return smoothstep(-w, w, d); }
// 가운데가 굵고 끝이 가늘어지는 줄. t는 줄을 따라 0~1
float streak(float off, float wide, float t) { float e = abs(2.0 * t - 1.0); return wide * max(1.1 - 1.3 * e * e * e, -4.0) - abs(off); }
// 다리와 어깨 바깥쪽에만 도는 고리. o는 바깥쪽으로 나온 거리
float hoop(float off, float wide, float o) { return wide * clamp(o / 0.09, -2.0, 1.0) - abs(off); }
float steps(float y, float y0, float v0, float y1, float v1) { return mix(v0, v1, smoothstep(y0, y1, y)); }

vec2 tuxHead(vec3 p) {
  float w = p.y < -0.04 ? mix(0.6, 0.1, smoothstep(-0.13, -0.04, p.y)) : mix(0.1, -0.012, pow(clamp((p.y + 0.04) / 0.3, 0.0, 1.0), 0.6));
  return vec2(-1.0, both2(w - abs(p.x), p.z - min(0.16, 0.16 + 1.4 * (p.y + 0.05)), 0.06));
}
vec2 tuxBody(vec3 p) {
  float ax = abs(p.x);
  if (uSit > 0.5) {
    float edge = 0.36 + 0.09 * sin((p.y - 0.62) * 10.5) - 0.12 * smoothstep(0.5, 0.25, p.y);
    float chest = both2(p.z - edge, 0.36 + 0.5 * smoothstep(0.3, 0.7, p.z) - ax, 0.06);
    return vec2(-1.0, any2(chest, both2(p.z - 0.14, 0.19 - p.y, 0.06), 0.16));
  }
  float bib = p.y > 0.6 ? steps(p.y, 0.6, 0.24, 0.95, 0.43) : steps(p.y, 0.3, 0.12, 0.6, 0.24);
  float chest = both2(p.z - 0.5 + 0.1 * (0.8 - p.y), bib - ax, 0.08);
  float belly = both2(both2(0.61 - p.y, 0.21 - p.z, 0.12), p.z + 0.32 + 0.3 * (0.5 - p.y), 0.12);
  float seat = both2(0.17 - length(vec2(ax, max(0.0, p.y - 0.52))), -0.4 - p.z, 0.05);
  float white = any2(any2(chest, belly, 0.05), both2(0.46 - p.y, 0.17 - ax, 0.05), 0.05);
  return vec2(-1.0, any2(any2(white, seat, 0.05), 0.31 - p.y, 0.05));
}

vec2 tabbyHead(vec3 p) {
  float ax = abs(p.x), back = 0.2 - p.z;
  float top = streak(p.x, 0.021, (0.25 - p.z) / 0.55);
  top = max(top, streak(ax - 0.066 - 0.05 * back, 0.022, (0.26 - p.z) / 0.6));
  top = max(top, streak(ax - 0.128 - 0.07 * back, 0.017, (0.24 - p.z) / 0.26));
  float side = streak(p.y + 0.012 - 0.16 * (0.1 - p.z) - 0.02 * sin(p.z * 14.0), 0.022, (0.2 - p.z) / 0.42);
  side = max(side, streak(p.y + 0.105 - 0.16 * (0.1 - p.z) - 0.02 * sin(p.z * 14.0), 0.024, (0.19 - p.z) / 0.42));
  return vec2(max(min(top, p.y - 0.085), min(side, (ax - 0.2) * 0.5)), both2(-0.055 - p.y + 0.12 * (0.2 - ax), p.z - 0.1, 0.06));
}
vec2 tabbyBody(vec3 p) {
  float ax = abs(p.x), dark = -1.0;
  float bib = steps(p.y, 0.36, 0.02, 0.95, 0.27);
  if (uSit > 0.5) {
    // 등줄기를 따라 잰 자리(q)와 배에서 등까지(r)
    float q = 0.72 * p.z + 0.7 * p.y, r = 0.7 * p.y - 0.72 * p.z;
    for (int i = 0; i < 6; i++) {
      float n = float(i), odd = mod(n, 2.0);
      float from = i < 2 ? -0.16 : 0.02 + odd * 0.1;
      float c = 0.02 + n * 0.165 + 0.028 * sin(r * 9.0 + n * 2.1) - 0.16 * max(0.0, 0.25 - r) * (i < 3 ? 1.0 : -1.0);
      dark = max(dark, streak(q - c, 0.042 + 0.006 * odd, 0.04 + (r - from) / 1.3));
    }
    dark = any2(dark, both2(both2(0.13 + 0.03 * sin(q * 24.0) - ax, r - 0.3, 0.05), both2(q - 0.14, 0.62 - q, 0.05), 0.05), 0.04);
    float legs = max(hoop(p.y - 0.27 - 0.1 * (ax - 0.18), 0.03, ax - 0.1), hoop(p.y - 0.42 - 0.1 * (ax - 0.18), 0.03, ax - 0.1));
    legs = max(legs, hoop(p.y - 0.6 + 0.7 * (ax - 0.3), 0.032, ax - 0.2));
    legs = max(legs, hoop(p.y - 0.8 + 0.7 * (ax - 0.3), 0.032, ax - 0.2));
    return vec2(max(dark, legs - 0.05 * smoothstep(0.56, 0.36, p.z)), any2(both2(p.z - 0.55, bib - ax, 0.06), both2(0.13 - p.y, p.z - 0.16, 0.04), 0.03));
  }
  for (int i = 0; i < 6; i++) {
    float n = float(i), odd = mod(n, 2.0);
    float low = i > 3 ? 0.62 : 0.46 + odd * 0.12;
    float c = 0.21 - n * 0.175 + 0.026 * sin(p.y * 10.0 + n * 1.9) + (p.y - 0.8) * (i > 3 ? 0.2 : -0.08);
    dark = max(dark, streak(p.z - c, 0.042 + 0.006 * odd, 0.04 + (p.y - low) / 1.15));
  }
  // 등 가운데의 안장 무늬
  dark = any2(dark, both2(both2(0.15 + 0.035 * sin(p.z * 34.0) - ax, p.y - 1.0, 0.05), both2(0.08 - p.z, p.z + 0.4, 0.05), 0.05), 0.04);
  // 어깨에서 가슴으로 비스듬히 내려오는 줄
  float chest = max(hoop(p.y - 0.66 + 0.75 * (ax - 0.32), 0.033, ax - 0.18), hoop(p.y - 0.84 + 0.75 * (ax - 0.32), 0.033, ax - 0.18));
  dark = max(dark, chest - 0.05 * smoothstep(0.5, 0.28, p.z));
  // 다리 고리
  float o = ax - 0.18, bend = p.z > 0.0 ? 0.0 : 0.25 * (p.z + 0.5);
  float legs = max(hoop(p.y - 0.25 + bend, 0.032, o), hoop(p.y - 0.39 + bend, 0.032, o));
  legs = max(legs, min(hoop(p.y - 0.54 + bend, 0.032, o), (-0.28 - p.z) * 0.4));
  legs = min(legs, (abs(p.z + 0.03) - 0.2) * 0.4);
  return vec2(max(dark, legs), any2(both2(p.z - 0.55, bib - ax, 0.06), 0.12 - p.y, 0.03));
}

vec3 coat() {
  vec3 p = vSpot, h = vSpot - uHead;
  float k = smoothstep(0.25, 0.75, vPart.x), left = vPart.z;
  vec2 m = uTabby > 0.5 ? mix(tabbyBody(p), tabbyHead(h), k) : mix(tuxBody(p), tuxHead(h), k);
  if (vPart.y > 0.5) m = uTabby > 0.5 ? vec2(max(0.17 - left, 0.04 - abs(mod(left - 0.01, 0.165) - 0.08)), -1.0) : vec2(-1.0, 0.24 - left);
  vec3 c = mix(mix(uBase, uPale, inside(m.y)), uDark, inside(m.x));
  // 귀 안쪽
  if (vPart.w > 1.5) {
    float t = (h.y - 0.13) / 0.19;
    c = mix(c, uEar, inside(min(min(0.088 * (1.0 - 0.85 * t) - abs(abs(h.x) - 0.205 - 0.055 * t), (h.z - 0.005) * 0.8), h.y - 0.12)));
  }
  // 발가락 사이 홈
  vec2 toe = uSit > 0.5 ? (p.z > 0.55 ? vec2(0.18, 0.68) : vec2(0.37, 0.3)) : vec2(p.z > 0.0 ? 0.255 : 0.265, p.z > 0.0 ? 0.44 : -0.5);
  float groove = 0.0065 - abs(abs(abs(p.x) - toe.x) - 0.042);
  c *= 1.0 - 0.32 * inside(groove) * step(p.y, 0.115) * smoothstep(0.06, 0.09, p.z - toe.y);
  return c;
}
`;

const lines = Object.fromEntries(
  (["stand", "sit"] as const).map((pose) => {
    const line = new THREE.CatmullRomCurve3(
      TAIL_LINE[pose].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    return [pose, { points: line.getSpacedPoints(80), length: line.getLength() }];
  }),
) as Record<Pose, { points: THREE.Vector3[]; length: number }>;

/** 꼬리 끝까지 남은 거리 */
function toTip(pose: Pose, x: number, y: number, z: number) {
  const { points, length } = lines[pose];
  const n = points.length - 1;
  let near = Infinity;
  let along = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    let t = ((x - a.x) * ux + (y - a.y) * uy + (z - a.z) * uz) / (ux * ux + uy * uy + uz * uz);
    t = Math.min(i === n - 1 ? 9 : 1, Math.max(0, t)); // 끝은 둥근 꼬리 끝까지 이어 재요
    const d = len(a.x + ux * t - x, a.y + uy * t - y, a.z + uz * t - z);
    if (d < near) [near, along] = [d, (i + t) / n];
  }
  return (1 - along) * length + 0.106;
}

/** 꼭짓점마다 [머리, 꼬리, 꼬리 끝까지 남은 거리, 종류]. 종류는 털이면 1, 귀면 2, 눈·코처럼 제 색이 있으면 0 */
function places(pose: Pose, pos: ArrayLike<number>, fur: number, ears: number) {
  const out = new Float32Array((pos.length / 3) * 4);
  for (let i = 0; i < fur + ears; i++) {
    const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    if (i < fur)
      out.set([headness(pose, x, y, z), tailness(pose, y, z), toTip(pose, x, y, z), 1], i * 4);
    else out.set([1, 0, 9, 2], i * 4);
  }
  return new THREE.BufferAttribute(out, 4);
}

// ---------- 얼굴 ----------
const onHead: Weight = () => [B.head, B.head, 0];
function fromGeometry(g: THREE.BufferGeometry, m: THREE.Matrix4, color: string): Part {
  g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const c = new THREE.Color(color);
  const part: Part = {
    pos: Array.from(g.attributes.position.array),
    nor: Array.from(g.attributes.normal.array),
    col: Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(),
    uv: new Array(n * 2).fill(0),
    idx: Array.from(g.index!.array),
    skin: Array.from({ length: n }, () => onHead(0, 0, 0)).flat(),
  };
  g.dispose();
  return part;
}

/** 얼굴 겉면에서 (x, y)를 지나는 자리와 바깥 방향 */
function onFace(x: number, y: number) {
  let z = 0.6;
  for (let i = 0; i < 40; i++) z -= headSdf(x, y, z) * 0.8;
  const e = 0.01;
  const n = new THREE.Vector3(
    headSdf(x + e, y, z) - headSdf(x - e, y, z),
    headSdf(x, y + e, z) - headSdf(x, y - e, z),
    headSdf(x, y, z + e) - headSdf(x, y, z - e),
  ).normalize();
  return { p: new THREE.Vector3(x, y, z), n };
}

function face(pose: Pose, eye: string): Part[] {
  const parts: Part[] = [];
  const center = new THREE.Vector3(...HEAD[pose]);
  const FORWARD = new THREE.Vector3(0, 0, 1);
  // 얼굴에 붙이는 납작한 알
  const stud = (x: number, y: number, r: V3, out: number, color: string, look = 0, seg = 16) => {
    const { p, n } = onFace(x, y);
    n.lerp(FORWARD, look).normalize();
    p.addScaledVector(n, out).add(center);
    const m = new THREE.Matrix4().compose(
      p,
      new THREE.Quaternion().setFromUnitVectors(FORWARD, n),
      new THREE.Vector3(...r),
    );
    parts.push(fromGeometry(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), m, color));
  };
  for (const s of [-1, 1]) {
    const [x, y] = [s * 0.148, 0.012];
    stud(x, y, [0.076, 0.078, 0.026], -0.006, INK, 0.35);
    stud(x, y, [0.07, 0.072, 0.03], -0.003, eye, 0.35);
    stud(x - s * 0.004, y, [0.048, 0.056, 0.026], 0.007, INK, 0.35);
    stud(x + 0.022, y + 0.026, [0.016, 0.017, 0.01], 0.028, SHINE, 0.35, 8);
  }
  stud(0, -0.078, [0.034, 0.022, 0.02], 0.004, NOSE, 0.5, 12);
  // 작은 ω 입
  for (const s of [-1, 1]) {
    const mouth = [
      [0, -0.1],
      [0.004, -0.128],
      [0.024, -0.142],
      [0.05, -0.136],
      [0.068, -0.118],
    ].map(([x, y]) => {
      const { p, n } = onFace(s * x, y);
      return p.addScaledVector(n, 0.001).add(center);
    });
    parts.push(
      fromGeometry(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouth), 10, 0.0055, 5),
        new THREE.Matrix4(),
        MOUTH,
      ),
    );
  }
  return parts;
}

// ---------- 맞추기 ----------
const BOX: Record<Pose, Box> = {
  stand: [
    [-0.62, -0.08, -1.5],
    [0.62, 1.86, 1.08],
  ],
  sit: [
    [-0.66, -0.08, -1.5],
    [0.66, 1.78, 1.08],
  ],
};
const CELL = 0.054;
const EAR_CELL = 0.03;
const cache = new Map<Pose, [fur: Part, ears: Part]>();
function furParts(pose: Pose) {
  let parts = cache.get(pose);
  if (!parts) {
    const [, hy, hz] = HEAD[pose];
    const ear: Box = [
      [-0.42, hy + 0.05, hz - 0.18],
      [0.42, hy + 0.42, hz + 0.16],
    ];
    parts = [
      carve(bodySdf(pose), BOX[pose], CELL, "#FFFFFF", weights(pose)),
      carve((x, y, z) => earSdf(x, y - hy, z - hz), ear, EAR_CELL, "#FFFFFF", onHead, 0.4),
    ];
    shade(parts, 0.3);
    cache.set(pose, parts);
  }
  return parts;
}

function furMaterial(coat: CoatId, pose: Pose) {
  const { base, dark, pale, ear } = COATS[coat];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  material.onBeforeCompile = (shader) => {
    Object.entries({ uBase: base, uDark: dark, uPale: pale, uEar: ear }).forEach(
      ([k, v]) => (shader.uniforms[k] = { value: new THREE.Color(v) }),
    );
    shader.uniforms.uHead = { value: new THREE.Vector3(...HEAD[pose]) };
    shader.uniforms.uSit = { value: pose === "sit" ? 1 : 0 };
    shader.uniforms.uTabby = { value: coat === "mackerel" ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 part;\nvarying vec4 vPart;\nvarying vec3 vSpot;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPart = part;\nvSpot = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COAT}`)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nif (vPart.w > 0.5) diffuseColor.rgb *= coat();",
      );
  };
  return material;
}

export type CatBody = {
  mesh: THREE.SkinnedMesh;
  body: THREE.Bone;
  head: THREE.Bone;
  tail: THREE.Bone;
  front: THREE.Bone[];
  back: THREE.Bone[];
};

function buildBody(pose: Pose, coat: CoatId): CatBody {
  const [fur, ears] = furParts(pose);
  const g = merge([fur, ears, ...face(pose, COATS[coat].eye)]);
  g.setAttribute(
    "part",
    places(pose, g.attributes.position.array, fur.pos.length / 3, ears.pos.length / 3),
  );
  const joints: V3[] = [
    PIVOT,
    LEGS.front,
    [-LEGS.front[0], LEGS.front[1], LEGS.front[2]],
    LEGS.back,
    [-LEGS.back[0], LEGS.back[1], LEGS.back[2]],
    HEAD[pose],
    TAIL[pose],
  ];
  const bones = joints.map(([x, y, z], i) => {
    const b = new THREE.Bone();
    if (i) b.position.set(x - PIVOT[0], y - PIVOT[1], z - PIVOT[2]);
    else b.position.set(x, y, z);
    return b;
  });
  for (const b of bones.slice(1)) bones[0].add(b);
  const mesh = new THREE.SkinnedMesh(g, furMaterial(coat, pose));
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    body: bones[B.body],
    head: bones[B.head],
    tail: bones[B.tail],
    front: [bones[B.frontL], bones[B.frontR]],
    back: [bones[B.backL], bones[B.backR]],
  };
}

export function buildCat(coat: CoatId) {
  const group = new THREE.Group();
  const [stand, sit] = [buildBody("stand", coat), buildBody("sit", coat)];
  group.add(stand.mesh, sit.mesh);
  return { group, stand, sitting: sit };
}

/** 자세 잡기. sit 0이면 서 있고 1이면 앉아요. 가운데쯤에서 선 몸과 앉은 몸을 바꿔 끼워요 */
export function poseCat(
  { stand, sitting }: ReturnType<typeof buildCat>,
  sit: number,
  swing: number,
  bob: number,
  look: number,
  wag: number,
) {
  const up = sit < 0.5;
  stand.mesh.visible = up;
  sitting.mesh.visible = !up;
  if (up) {
    const t = smooth(0, 0.5, sit);
    const lean = -0.34 * t;
    stand.body.rotation.x = lean;
    stand.body.position.y = PIVOT[1] + bob;
    stand.head.rotation.set(-lean, look, 0);
    stand.tail.rotation.set(-lean - 0.5 * t, wag, 0);
    stand.front.forEach((l, i) => (l.rotation.x = -lean + (i ? -swing : swing)));
    stand.back.forEach((l, i) => {
      l.position.y = LEGS.back[1] - PIVOT[1] + 0.3 * t; // 엉덩이가 내려온 만큼 다리를 접어요
      l.rotation.x = -lean + (i ? swing : -swing);
    });
    return;
  }
  const t = 1 - smooth(0.5, 1, sit);
  const lean = 0.2 * t;
  sitting.body.rotation.x = lean;
  sitting.body.position.y = PIVOT[1] - 0.06 * t;
  sitting.head.rotation.set(-lean, look, 0);
  sitting.tail.rotation.set(-lean + 0.5 * t, wag, 0);
}
