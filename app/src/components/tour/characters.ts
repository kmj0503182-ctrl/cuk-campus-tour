// 투어 캐릭터 3명과 학교 잠바(학잠) 모델. 단위는 캐릭터 기준(키 약 2.72)이고, 장면에서 CHAR_SCALE로 줄여 써요.
// 비율은 턴어라운드 시트를 따라요: 바닥 0, 옷 밑단 0.65(23%), 턱 1.7(62%), 머리 끝 2.72(100%).
import * as THREE from "three";
import {
  bands, carve, chain, clamp, curve, ellipsoid, len, merge, mix, place, roundBox, shade, sheet, smax, smin, smooth, strap, tube,
  type Box, type Part, type Sdf, type V3, type Weight,
} from "./character-mesh";

export type CharacterId = "short" | "long" | "wheel";
export const CHAR_SCALE = 0.54;

export const CHARACTERS: { id: CharacterId; color: string; hair: string }[] = [
  { id: "short", color: "#2F9E62", hair: "#3B2A22" },
  { id: "long", color: "#F08A3C", hair: "#6A3B22" },
  { id: "wheel", color: "#F4C93A", hair: "#2C2A33" },
];

export type Rig = {
  group: THREE.Group;
  body: THREE.Object3D; // 걸을 때 위아래로 움직이는 몸통
  legs: THREE.Object3D[]; // 엉덩이 관절 (휠체어는 앉은 자세로 고정이라 빈 배열)
  shins: THREE.Object3D[]; // 무릎 아래
  arms: THREE.Object3D[]; // 어깨 관절
  wheels: THREE.Object3D[]; // 휠체어 바퀴: 큰 바퀴, 앞바퀴 순서로 번갈아
};

const SHOE = "#EDEFF2";
const NAVY = "#17244F";
const WHITE = "#FAFAFB";
const SKIN = "#FBDAC1";
const PANTS = "#2B405E";
const CUFF = "#4C6386";
const BAG = "#E8846B";
const BAG_DARK = "#CF6C55";

// ---------- 학잠 무늬 ----------
// 각진 대학 글자체: 0~1 × 0~1.2 칸 안의 획. 기기 글꼴에 상관없이 똑같이 보이도록 직접 그려요.
const GLYPHS: Record<string, [number, number][][]> = {
  C: [[[0.88, 0.4], [0.88, 0.27], [0.68, 0.1], [0.32, 0.1], [0.12, 0.28], [0.12, 0.92], [0.32, 1.1], [0.68, 1.1], [0.88, 0.93], [0.88, 0.8]]],
  A: [[[0.12, 1.1], [0.5, 0.12], [0.88, 1.1]], [[0.28, 0.78], [0.72, 0.78]], [[-0.02, 1.1], [0.28, 1.1]], [[0.72, 1.1], [1.02, 1.1]]],
  T: [[[0.06, 0.38], [0.06, 0.1], [0.94, 0.1], [0.94, 0.38]], [[0.5, 0.1], [0.5, 1.1]], [[0.28, 1.1], [0.72, 1.1]]],
  H: [[[0.2, 0.1], [0.2, 1.1]], [[0.8, 0.1], [0.8, 1.1]], [[0.2, 0.6], [0.8, 0.6]], [[0.03, 0.1], [0.37, 0.1]], [[0.63, 0.1], [0.97, 0.1]], [[0.03, 1.1], [0.37, 1.1]], [[0.63, 1.1], [0.97, 1.1]]],
  O: [[[0.32, 0.1], [0.68, 0.1], [0.88, 0.28], [0.88, 0.92], [0.68, 1.1], [0.32, 1.1], [0.12, 0.92], [0.12, 0.28], [0.32, 0.1], [0.5, 0.1]]],
  L: [[[0.28, 0.1], [0.28, 1.1], [0.92, 1.1], [0.92, 0.78]], [[0.08, 0.1], [0.5, 0.1]], [[0.08, 1.1], [0.5, 1.1]]],
  I: [[[0.5, 0.1], [0.5, 1.1]], [[0.26, 0.1], [0.74, 0.1]], [[0.26, 1.1], [0.74, 1.1]]],
  U: [[[0.18, 0.1], [0.18, 0.9], [0.36, 1.1], [0.64, 1.1], [0.82, 0.9], [0.82, 0.1]], [[0.0, 0.1], [0.36, 0.1]], [[0.64, 0.1], [1.0, 0.1]]],
  N: [[[0.18, 1.1], [0.18, 0.1], [0.82, 1.1], [0.82, 0.1]], [[0.0, 1.1], [0.36, 1.1]], [[0.0, 0.1], [0.24, 0.1]], [[0.64, 0.1], [1.0, 0.1]]],
  V: [[[0.12, 0.1], [0.5, 1.08], [0.88, 0.1]], [[-0.04, 0.1], [0.3, 0.1]], [[0.7, 0.1], [1.04, 0.1]]],
  ".": [[[0.1, 1.04], [0.3, 1.04]]],
};

function glyph(ctx: CanvasRenderingContext2D, ch: string, size: number, weight = 0.23) {
  // 글자 가운데 아래가 원점
  ctx.save();
  ctx.translate(-size / 2, -size * 1.2);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = size * weight;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  for (const line of GLYPHS[ch] ?? []) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x * size, y * size) : ctx.moveTo(x * size, y * size)));
    ctx.stroke();
  }
  ctx.restore();
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 등판 글자: 둥글게 배열한 CATHOLIC, UNIV., Since 1855. (cx, top)에서 시작해요 */
function backPrint(ctx: CanvasRenderingContext2D, cx: number, top: number, s: number) {
  ctx.save();
  ctx.translate(cx, top);
  ctx.scale(s, s);
  const word = "CATHOLIC";
  const R = 330;
  word.split("").forEach((ch, i) => {
    const a = (i - (word.length - 1) / 2) * 0.265;
    ctx.save();
    ctx.translate(Math.sin(a) * R, 100 + R - Math.cos(a) * R);
    ctx.rotate(a);
    glyph(ctx, ch, 76);
    ctx.restore();
  });
  const pos = [-136, -42, 38, 116, 182];
  ["U", "N", "I", "V", "."].forEach((ch, i) => {
    ctx.save();
    ctx.translate(pos[i], 262);
    glyph(ctx, ch, 78);
    ctx.restore();
  });
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "italic 600 42px 'Segoe Script', 'Snell Roundhand', 'Brush Script MT', Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Since 1855", 0, 326);
  ctx.restore();
}

// 몸판을 한 바퀴 펼친 그림: 양 끝이 앞 중심, 가운데가 등. 위가 어깨, 아래가 밑단.
function jacketBody() {
  const W = 2048;
  const H = 860;
  return canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, W, H);
    // 밑단 시보리 줄무늬
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, H * 0.888, W, H * 0.022);
    ctx.fillRect(0, H * 0.938, W, H * 0.022);
    // 앞 중심 여밈과 흰 단추 (이음매라 양 끝에 반씩)
    for (const x of [0, W]) {
      ctx.fillStyle = "#0E1838";
      ctx.fillRect(x - 3, 0, 6, H);
      ctx.fillStyle = WHITE;
      for (const y of [0.27, 0.41, 0.55, 0.69, 0.83]) {
        ctx.beginPath();
        ctx.arc(x, H * y, 17, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 왼쪽 가슴 C
    ctx.save();
    ctx.translate(205, H * 0.5);
    glyph(ctx, "C", 128, 0.25);
    ctx.restore();
    // 비스듬한 주머니
    for (const [x, s] of [[285, 1], [W - 285, -1]]) {
      ctx.save();
      ctx.translate(x, H * 0.7);
      ctx.rotate(-0.42 * s);
      ctx.fillStyle = WHITE;
      ctx.fillRect(-10, -70, 20, 140);
      ctx.restore();
    }
    backPrint(ctx, W / 2, H * 0.31, 0.95);
  });
}

// ---------- 뼈대 ----------
// 한 덩어리 메시를 뼈로 움직여서 어깨와 무릎이 끊기지 않고 휘어요.
const BONE = { body: 0, armL: 1, armR: 2, legR: 3, shinR: 4, legL: 5, shinL: 6 } as const;
const onBody: Weight = () => [BONE.body, BONE.body, 0];
const SHOULDER: V3 = [0.35, 1.47, 0];
const HIP_Y = 0.72;
const KNEE = 0.35; // 엉덩이에서 무릎까지
const LEG_X = 0.205;

const legBones = (s: number) => (s < 0 ? [BONE.legR, BONE.shinR] : [BONE.legL, BONE.shinL]);
const legWeight = (s: number): Weight => {
  const [hip, shin] = legBones(s);
  return (_, y) => [hip, shin, 1 - smooth(HIP_Y - KNEE - 0.13, HIP_Y - KNEE + 0.13, y)];
};

// ---------- 머리 ----------
const headSdf: Sdf = (x, y, z) => {
  // 볼이 통통한 둥근 얼굴
  let d = ellipsoid(x, y - 2.2, z, 0.5, 0.47, 0.47);
  d = smin(d, ellipsoid(x, y - 2.04, z - 0.03, 0.47, 0.34, 0.42), 0.12);
  const ax = Math.abs(x);
  const ear = smax(ellipsoid(ax - 0.52, y - 2.09, z + 0.03, 0.075, 0.115, 0.08), -ellipsoid(ax - 0.585, y - 2.09, z - 0.035, 0.03, 0.06, 0.05), 0.03);
  d = smin(d, ear, 0.05);
  return smin(d, ellipsoid(x, y - 2.03, z - 0.475, 0.024, 0.02, 0.024), 0.04); // 코
};

function faceZ(x: number, y: number) {
  let z = 0.8;
  for (let i = 0; i < 40; i++) z -= headSdf(x, y, z) * 0.8;
  return z;
}

function buildFace(): Part[] {
  const skin = new THREE.Color(SKIN);
  const blush = new THREE.Color("#F29C86");
  const c = new THREE.Color();
  const parts: Part[] = [
    carve(headSdf, [[-0.66, 1.62, -0.56], [0.66, 2.74, 0.6]], 0.056, (x, y, z) => {
      const r = len((Math.abs(x) - 0.29) / 0.1, (y - 1.985) / 0.07);
      return c.copy(skin).lerp(blush, z > 0 ? 0.42 * (1 - smooth(0.2, 1.25, r)) : 0);
    }, onBody),
    carve(chain([[0, 1.5, -0.02, 0.17], [0, 1.85, -0.02, 0.17]]), [[-0.24, 1.3, -0.24], [0.24, 2.05, 0.24]], 0.08, SKIN, onBody),
  ];
  for (const s of [-1, 1]) {
    const [ex, ey] = [s * 0.195, 2.115];
    const ez = faceZ(ex, ey);
    const eye: Sdf = (x, y, z) => ellipsoid(x - ex, y - ey, z - ez + 0.004, 0.044, 0.066, 0.024);
    parts.push(carve(eye, [[ex - 0.07, ey - 0.09, ez - 0.05], [ex + 0.07, ey + 0.09, ez + 0.05]], 0.02, "#1B1412", onBody));
    const [hx, hy] = [ex + 0.014, ey + 0.027];
    parts.push(carve((x, y, z) => ellipsoid(x - hx, y - hy, z - ez - 0.017, 0.012, 0.014, 0.008), [[hx - 0.03, hy - 0.03, ez], [hx + 0.03, hy + 0.03, ez + 0.04]], 0.0085, "#FFFFFF", onBody));
  }
  const smile: V3[] = [];
  for (let i = 0; i <= 6; i++) {
    const x = mix(-0.062, 0.062, i / 6);
    const y = 1.945 + 0.022 * (x / 0.062) ** 2;
    smile.push([x, y, faceZ(x, y) + 0.001]);
  }
  parts.push(strap(smile, 0.0085, 0.006, () => new THREE.Vector3(0, 0, 1), "#9A5A48", onBody, 14, 6));
  return parts;
}

// ---------- 머리카락 ----------
// lean은 끝이 옆으로 쓸린 정도예요.
// 정수리에서 내려오는 머리 덩어리. a는 앞(0)에서 캐릭터 왼쪽(+)으로 잰 각도(도), tip은 끝 높이예요.
type Clump = { a: number; w: number; tip: number; out?: number; rise?: number; lean?: number };
type HairStyle = {
  clumps: Clump[];
  profile: number[][]; // [높이, 옆 반지름, 앞뒤 반지름]
  locks: [number, number, number, number][][]; // 바깥으로 뻗친 가닥
  low: number;
};

const pair = (a: number, w: number, tip: number, out?: number, rise?: number): Clump[] => [
  { a, w, tip, out, rise },
  { a: -a, w, tip, out, rise },
];
const both = (pts: [number, number, number, number][]) => [pts, pts.map(([x, y, z, r]) => [-x, y, z, r] as [number, number, number, number])];

const HAIR: Record<CharacterId, HairStyle> = {
  // 숏 컷: 귀가 보이고 뒷목이 짧아요
  short: {
    low: 1.76,
    clumps: [
      { a: -14, w: 21, tip: 2.17, lean: 0.55 }, { a: 11, w: 14, tip: 2.235, lean: 0.3 }, { a: 33, w: 19, tip: 2.18, lean: 0.35 }, { a: -40, w: 17, tip: 2.15, lean: -0.2 }, { a: 53, w: 13, tip: 2.14 },
      ...pair(66, 13, 2.07), ...pair(88, 20, 2.2, 0.02, 0.1), ...pair(116, 18, 1.98), ...pair(141, 19, 1.89), ...pair(163, 16, 1.84), { a: 180, w: 15, tip: 1.82 },
    ],
    profile: [[1.7, 0.36, 0.36], [1.85, 0.44, 0.44], [2.02, 0.525, 0.505], [2.2, 0.565, 0.54]],
    locks: [
      [[0.0, 2.68, 0.0, 0.05], [0.07, 2.765, 0.0, 0.036], [0.16, 2.79, 0.02, 0.022], [0.25, 2.765, 0.03, 0.006]],
      [[-0.04, 2.68, -0.08, 0.05], [-0.01, 2.75, -0.13, 0.034], [0.07, 2.79, -0.17, 0.02], [0.14, 2.78, -0.19, 0.006]],
    ],
  },
  // 미디엄 웨이브: 어깨에 닿는 길이, 옆과 끝이 바깥으로 살짝 뻗쳐요
  long: {
    low: 1.6,
    clumps: [
      { a: -13, w: 18, tip: 2.19, lean: 0.35 }, { a: 7, w: 9, tip: 2.27, lean: 0.2 }, { a: 25, w: 17, tip: 2.2, lean: -0.2 }, { a: -35, w: 16, tip: 2.15, lean: -0.3 }, { a: 43, w: 13, tip: 2.13, lean: 0.2 },
      ...pair(57, 14, 1.79, 0.03, 0.5), ...pair(80, 17, 1.7, 0.034, 0.16), ...pair(106, 17, 1.75, 0.03, 0.16), ...pair(131, 18, 1.67, 0.034, 0.16), ...pair(157, 17, 1.72, 0.03, 0.16), { a: 180, w: 15, tip: 1.68, out: 0.034 },
    ],
    profile: [[1.6, 0.47, 0.41], [1.7, 0.535, 0.465], [1.79, 0.56, 0.495], [1.92, 0.535, 0.485], [2.05, 0.56, 0.52], [2.2, 0.575, 0.55]],
    locks: [
      ...both([[0.5, 2.24, -0.03, 0.09], [0.52, 2.07, -0.03, 0.115], [0.5, 1.93, -0.04, 0.09]]), // 귀를 덮어요
      ...both([[0.45, 2.38, 0.1, 0.09], [0.525, 2.27, 0.1, 0.075], [0.595, 2.2, 0.1, 0.045], [0.67, 2.17, 0.1, 0.008]]),
      ...both([[0.53, 1.98, 0.12, 0.08], [0.565, 1.83, 0.13, 0.065], [0.66, 1.745, 0.13, 0.008]]),
      ...both([[0.5, 1.98, -0.18, 0.08], [0.55, 1.82, -0.2, 0.06], [0.63, 1.735, -0.22, 0.008]]),
    ],
  },
  // 가운데 가르마 울프컷: 끝이 뾰족하게 갈라져요
  wheel: {
    low: 1.6,
    clumps: [
      ...pair(17, 17, 2.37, 0.018, 0.13), ...pair(35, 15, 2.2, 0.02, 0.3), ...pair(53, 14, 1.92, 0.026, 0.5),
      ...pair(74, 15, 1.8, 0.03), ...pair(96, 15, 1.72, 0.03, 0.26), ...pair(118, 15, 1.77, 0.03, 0.26), ...pair(139, 14, 1.67, 0.03, 0.26), ...pair(160, 14, 1.74, 0.03, 0.26), { a: 180, w: 13, tip: 1.66, out: 0.03, rise: 0.26 },
    ],
    profile: [[1.6, 0.42, 0.33], [1.72, 0.465, 0.4], [1.85, 0.5, 0.455], [2.06, 0.56, 0.52], [2.2, 0.572, 0.545]],
    locks: [
      ...both([[0.5, 2.24, -0.03, 0.09], [0.52, 2.07, -0.03, 0.115], [0.5, 1.93, -0.04, 0.09]]), // 귀를 덮어요
      ...both([[0.5, 2.06, 0.12, 0.07], [0.545, 1.93, 0.13, 0.05], [0.605, 1.85, 0.14, 0.007]]),
      ...both([[0.47, 1.94, -0.12, 0.08], [0.51, 1.8, -0.13, 0.055], [0.58, 1.7, -0.14, 0.007]]),
    ],
  },
};

function hairSdf(style: HairStyle): Sdf {
  const prof = curve(style.profile);
  const top = style.profile[style.profile.length - 1];
  const list = style.clumps.map((c) => ({ a: (c.a * Math.PI) / 180, w: (c.w * Math.PI) / 180, tip: c.tip, out: c.out ?? 0.024, rise: c.rise ?? 0.2, lean: c.lean ?? 0 }));
  const locks = style.locks.map((l) => chain(l, 0.03));
  const cz = -0.03;
  return (x, y, z0) => {
    const z = z0 - cz;
    const rho = len(x, z);
    const ang = Math.atan2(x, z);
    let hem = 3;
    let out = 0;
    for (const c of list) {
      let da = Math.abs(ang - c.a - c.lean * clamp(2.5 - y, 0, 0.45));
      if (da > Math.PI) da = Math.PI * 2 - da;
      const t = da / c.w;
      hem = Math.min(hem, c.tip + c.rise * Math.pow(t, 1.7)); // 가운데가 뾰족한 끝
      if (t < 1.35) out = smax(out, c.out * (1 - t * t), 0.01); // 덩어리마다 도톰하게
    }
    let d: number;
    if (y > top[0]) d = ellipsoid(x, y - top[0], z, top[1], 0.515, top[2]);
    else {
      const [rx, rz] = [prof(y, 1), prof(y, 2)];
      d = (len(x / rx, z / rz) - 1) * Math.min(rx, rz);
    }
    d -= out * smooth(0.06, 0.42, rho);
    // 끝으로 갈수록 얇아지게 다듬어요
    d = smax(d, (hem - y) * 0.5, 0.05);
    for (const l of locks) d = smin(d, l(x, y, z0), 0.045);
    return d;
  };
}

// ---------- 윗옷 ----------
type Body = { hem: number; w: (y: number) => number; d: (y: number) => number };
const POW = 2.35; // 원보다 조금 네모난 몸통 단면

function bodyShape(seated: boolean, jacket: boolean): Body {
  const hem = seated ? 0.86 : 0.64;
  const g = jacket ? 0.015 : 0;
  const lift = (y: number) => (y > 1.45 ? y : mix(hem, 1.45, (y - 0.64) / 0.81));
  const t = curve(
    [[0.6, 0.425, 0.335], [0.7, 0.442, 0.355], [0.78, 0.462, 0.375], [0.92, 0.46, 0.375], [1.2, 0.425, 0.35], [1.42, 0.375, 0.315], [1.55, 0.315, 0.275], [1.64, 0.245, 0.235], [1.74, 0.2, 0.2]].map(
      ([y, w, d]) => [lift(y), w + g, d + g],
    ),
  );
  return { hem, w: (y) => t(y, 1), d: (y) => t(y, 2) };
}

function bodySdf(b: Body, topY = 1.7): Sdf {
  return (x, y, z) => {
    const w = b.w(y), d = b.d(y);
    const q = Math.pow(Math.pow(Math.abs(x) / w, POW) + Math.pow(Math.abs(z) / d, POW), 1 / POW);
    return smax(smax((q - 1) * Math.min(w, d) * 0.92, b.hem - y, 0.07), y - topY, 0.06);
  };
}

/** 몸통 겉면의 점. a는 앞(0)에서 캐릭터 왼쪽(+)으로 도는 각도 */
function onTorso(b: Body, a: number, y: number, grow = 0): V3 {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const r = 1 / Math.pow(Math.pow(Math.abs(s) / (b.w(y) + grow), POW) + Math.pow(Math.abs(c) / (b.d(y) + grow), POW), 1 / POW);
  return [s * r, y, c * r];
}

type ArmPose = { sleeve: [number, number, number, number][]; wrist: V3; dir: V3 };
// 왼팔 기준. 휠체어는 팔꿈치를 굽혀 팔걸이에 손을 얹어요.
const ARM_STAND: ArmPose = {
  sleeve: [[0.3, 1.47, 0, 0.13], [0.42, 1.28, 0.0, 0.148], [0.525, 1.07, 0.01, 0.158], [0.575, 0.98, 0.015, 0.135]],
  wrist: [0.606, 0.885, 0.02],
  dir: [0.2, -1, 0.05],
};
const ARM_SEAT: ArmPose = {
  sleeve: [[0.3, 1.47, 0, 0.13], [0.44, 1.31, -0.02, 0.146], [0.54, 1.17, 0.04, 0.145], [0.572, 1.125, 0.16, 0.125]],
  wrist: [0.58, 1.112, 0.275],
  dir: [0.06, -0.12, 1],
};

const mirror = (f: Sdf, s: number): Sdf => (s > 0 ? f : (x, y, z) => f(-x, y, z));
const boxFor = (s: number, [lo, hi]: Box): Box => (s > 0 ? [lo, hi] : [[-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]]]);

function buildHands(pose: ArmPose): Part[] {
  // 손목에서 dir 쪽으로 뻗은 벙어리장갑 같은 손과 엄지
  const [wx, wy, wz] = pose.wrist;
  const d = new THREE.Vector3(...pose.dir).normalize();
  const seat = pose === ARM_SEAT;
  const thumb: V3 = seat ? [-0.075, 0.015, 0.03] : [-0.035, 0.0, 0.085];
  const at = (t: number, r: number): [number, number, number, number] => [wx + d.x * t, wy + d.y * t, wz + d.z * t, r];
  const palm = chain([at(-0.08, 0.062), at(0.02, 0.066), at(0.085, 0.088), at(0.125, 0.076)], 0.05);
  const root = at(0.05, 0.04);
  const tip = at(0.11, 0.03);
  const finger = chain([root, [tip[0] + thumb[0], tip[1] + thumb[1], tip[2] + thumb[2], 0.03]], 0.02);
  const hand: Sdf = (x, y, z) => smin(palm(x, y, z), finger(x, y, z), 0.04);
  const c = at(0.04, 0);
  const box: Box = [[c[0] - 0.24, c[1] - 0.24, c[2] - 0.24], [c[0] + 0.24, c[1] + 0.24, c[2] + 0.24]];
  return [1, -1].map((s) => carve(mirror(hand, s), boxFor(s, box), 0.036, SKIN, () => [s > 0 ? BONE.armL : BONE.armR, 0, 0]));
}

function buildTop(id: CharacterId, jacket: boolean): { solid: Part[]; print: Part | null } {
  const seated = id === "wheel";
  const body = bodyShape(seated, jacket);
  const torso = bodySdf(body);
  const pose = seated ? ARM_SEAT : ARM_STAND;
  const sleeve = tube(pose.sleeve);
  const color = CHARACTERS.find((c) => c.id === id)!.color;
  const [wx, wy, wz] = pose.wrist;
  const dir = new THREE.Vector3(...pose.dir).normalize();
  const solid = buildHands(pose);

  if (jacket) {
    for (const s of [1, -1]) {
      const bone: Weight = () => [s > 0 ? BONE.armL : BONE.armR, 0, 0];
      solid.push(carve(mirror(sleeve, s), boxFor(s, [[0.12, 0.74, -0.24], [0.8, 1.66, 0.42]]), 0.052, WHITE, bone));
      // 소매 시보리
      const r = (t: number) => 0.088 + 0.036 * Math.pow(Math.sin(Math.PI * clamp(t, 0.0, 1)), 0.45);
      solid.push(...bands([s * wx, wy, wz], [s * dir.x, dir.y, dir.z], (t) => [mix(-0.095, 0.045, t), r(t)], [NAVY, WHITE, NAVY, WHITE, NAVY], bone, 1, 22));
    }
    // 목 시보리: 앞이 살짝 벌어진 띠
    const collar = [NAVY, WHITE, NAVY, WHITE, NAVY, NAVY];
    collar.forEach((c, i) =>
      solid.push(
        sheet(
          36, 1,
          (u, v) => {
            const a = mix(0.13, Math.PI * 2 - 0.13, u);
            const t = (i + v) / collar.length;
            const front = Math.pow(Math.max(0, Math.cos(a)), 3);
            const y = mix(1.565, 1.735, Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.5)) - front * 0.075 - (t > 0.8 ? (t - 0.8) * 0.2 : 0);
            const r = mix(0.315, 0.225, t) + 0.018 * Math.sin(t * Math.PI);
            return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r];
          },
          (u) => {
            const a = mix(0.13, Math.PI * 2 - 0.13, u);
            return [Math.sin(a) * 0.12, 1.55, Math.cos(a) * 0.12];
          },
          () => c,
          onBody,
        ),
      ),
    );
    // 글자가 들어가는 몸판. 밑단은 안으로 둥글게 말아 넣어요.
    const print = sheet(
      52, 22,
      (u, v) => {
        const a = u * Math.PI * 2;
        const y = mix(1.7, body.hem, Math.min(v / 0.96, 1));
        const p = onTorso(body, a, y);
        const roll = clamp((v - 0.93) / 0.07);
        const k = 1 - roll * roll * 0.3;
        return [p[0] * k, y - Math.sin(roll * Math.PI) * 0.012, p[2] * k];
      },
      (_, v) => [0, mix(1.55, body.hem + 0.15, v), 0],
      () => "#FFFFFF",
      onBody,
    );
    for (let i = 1; i < print.uv.length; i += 2) print.uv[i] = 1 - print.uv[i];
    // 안쪽을 채워 아래에서 봐도 비어 보이지 않게
    solid.push(carve((x, y, z) => torso(x, y, z) + 0.035, [[-0.52, body.hem - 0.05, -0.44], [0.52, 1.8, 0.44]], 0.1, NAVY, onBody));
    return { solid, print };
  }

  const hood = id === "short";
  const cuffAt = (t: number, r: number): [number, number, number, number] => [wx + dir.x * t, wy + dir.y * t, wz + dir.z * t, r];
  const cuff = chain([cuffAt(-0.05, 0.108), cuffAt(0.012, 0.1)], 0.02);
  const arm: Sdf = (x, y, z) => smin(sleeve(x, y, z), cuff(x, y, z), 0.022);
  const f: Sdf = (x, y, z) => {
    let d = torso(x, y, z);
    // 밑단 시보리는 살짝 조여요
    d += 0.016 * (1 - smooth(0.08, 0.17, y - body.hem));
    if (hood) {
      // 앞주머니
      const wide = mix(0.27, 0.17, smooth(0.86, 1.08, y));
      const pocket = Math.max(Math.abs(x) - wide, Math.abs(y - 0.93) - 0.13);
      if (z > 0) d -= 0.022 * (1 - smooth(-0.022, 0.012, pocket));
      // 목을 감싸고 뒤로 넘어간 후드
      const a = Math.atan2(x, z);
      const back = 0.5 - 0.5 * Math.cos(a);
      const ring = len(x, z + 0.02);
      const [rr, ry] = [mix(0.255, 0.33, back), mix(1.555, 1.66, back)];
      const roll = len((ring - rr) / mix(0.095, 0.13, back), (y - ry) / mix(0.075, 0.125, back)) - 1;
      d = smin(d, roll * 0.085, 0.03);
      // 후드 끝이 등 쪽으로 늘어져요
      d = smin(d, ellipsoid(x, y - 1.5, z + 0.32, 0.24, 0.16, 0.1), 0.09);
    } else {
      // 둥근 목둘레
      const ring = len(len(x, z) - 0.225, (y - 1.655) * 0.85);
      d = smin(d, ring - 0.04, 0.03);
    }
    return smin(d, arm(Math.abs(x), y, z), 0.1);
  };
  const weight: Weight = (x, y, z) => [BONE.body, x > 0 ? BONE.armL : BONE.armR, smooth(-0.05, 0.13, torso(x, y, z) - arm(Math.abs(x), y, z))];
  solid.push(carve(f, [[-0.8, body.hem - 0.06, -0.52], [0.8, 1.86, 0.48]], 0.045, color, weight));
  if (hood) {
    for (const s of [-1, 1]) {
      const x = s * 0.078;
      const line = ([[x, 1.53, 0.4], [x * 1.1, 1.44, 0.4], [x * 1.15, 1.35, 0.4], [x * 1.15, 1.26, 0.4]] as V3[]).map((p) => hug(f, p, 0.004));
      solid.push(strap(line, 0.013, 0.012, () => new THREE.Vector3(0, 0, 1), "#23804E", onBody, 12, 6));
    }
  }
  if (!seated) solid.push(...buildBag(torso, f));
  return { solid, print: null };
}

/** 점을 옷 겉면에서 gap만큼 뜬 곳으로 붙여요 */
function hug(f: Sdf, p: V3, gap: number): V3 {
  const v = new THREE.Vector3(...p);
  const n = new THREE.Vector3();
  const e = 0.01;
  for (let i = 0; i < 24; i++) {
    n.set(f(v.x + e, v.y, v.z) - f(v.x - e, v.y, v.z), f(v.x, v.y + e, v.z) - f(v.x, v.y - e, v.z), f(v.x, v.y, v.z + e) - f(v.x, v.y, v.z - e)).normalize();
    v.addScaledVector(n, (gap - f(v.x, v.y, v.z)) * 0.7);
  }
  return v.toArray() as V3;
}

function buildBag(torso: Sdf, top: Sdf): Part[] {
  const main: Sdf = (x, y, z) => {
    // 위로 갈수록 둥글게 좁아져요
    const k = 1 - 0.16 * smooth(1.25, 1.68, y);
    let d = roundBox(x / k, y - 1.23, z + 0.505, 0.345, 0.42, 0.175, 0.13) * 0.9;
    d = smin(d, roundBox(x, y - 0.995, z + 0.69, 0.262, 0.165, 0.075, 0.06), 0.02);
    return d;
  };
  const parts = [carve(main, [[-0.42, 0.74, -0.86], [0.42, 1.72, -0.32]], 0.05, BAG, onBody)];
  const out = () => new THREE.Vector3(0, 0, -1);
  // 지퍼 선
  const zip: V3[] = [[-0.33, 0.97, -0.585], [-0.337, 1.25, -0.585], [-0.3, 1.5, -0.585], [-0.2, 1.62, -0.585], [0, 1.648, -0.585], [0.2, 1.62, -0.585], [0.3, 1.5, -0.585], [0.337, 1.25, -0.585], [0.33, 0.97, -0.585]];
  parts.push(strap(zip, 0.012, 0.012, out, BAG_DARK, onBody, 26, 5));
  parts.push(strap([[-0.25, 1.05, -0.74], [-0.2, 1.05, -0.757], [0, 1.05, -0.759], [0.2, 1.05, -0.757], [0.25, 1.05, -0.74]], 0.011, 0.009, out, BAG_DARK, onBody, 10, 5));
  parts.push(strap([[-0.09, 1.58, -0.48], [-0.075, 1.68, -0.48], [0, 1.715, -0.48], [0.075, 1.68, -0.48], [0.09, 1.58, -0.48]], 0.022, 0.014, () => new THREE.Vector3(0, 0, 1), BAG_DARK, onBody, 12, 6));
  // 어깨끈: 옷 겉면을 따라 겨드랑이 아래로 돌아가요
  for (const s of [-1, 1]) {
    const pts = ([[0.2, 1.62, -0.36], [0.235, 1.68, -0.15], [0.255, 1.62, 0.1], [0.27, 1.5, 0.26], [0.285, 1.34, 0.33], [0.32, 1.18, 0.32], [0.375, 1.06, 0.22]] as V3[]).map(([x, y, z]) => hug(top, [s * x, y, z], 0.012));
    pts.push(...([[0.43, 1.0, 0.05], [0.41, 0.96, -0.14], [0.33, 0.93, -0.26]] as V3[]).map(([x, y, z]) => hug(torso, [s * x, y, z], 0.012)), [s * 0.27, 0.92, -0.42]);
    parts.push(strap(pts, 0.042, 0.02, (p) => new THREE.Vector3(p.x, (p.y - 1.25) * 1.2, p.z * 1.4), BAG, onBody, 26, 8));
  }
  return parts;
}

// ---------- 바지와 신발 ----------
function buildShoe(): Part[] {
  const upper: Sdf = (x, y, z) => {
    const heel = ellipsoid(x, y - 0.12, z + 0.03, 0.135, 0.13, 0.15);
    const toe = ellipsoid(x, y - 0.075, z - 0.15, 0.148, 0.1, 0.165);
    return smax(smin(heel, toe, 0.1), 0.03 - y, 0.02);
  };
  const sole: Sdf = (x, y, z) => {
    const plan = len(x, z - clamp(z, -0.04, 0.165)) - mix(0.15, 0.163, smooth(-0.1, 0.2, z));
    return smax(plan, Math.abs(y - 0.036) - 0.036, 0.03);
  };
  const cap: Sdf = (x, y, z) => smax(upper(x, y, z) - 0.008, 0.2 - z - y * 0.3, 0.015);
  const parts = [
    carve(upper, [[-0.2, -0.03, -0.24], [0.2, 0.3, 0.36]], 0.044, "#2C4368", onBody),
    carve(sole, [[-0.21, -0.04, -0.24], [0.21, 0.12, 0.37]], 0.04, SHOE, onBody),
    carve(cap, [[-0.2, -0.03, 0.08], [0.2, 0.24, 0.37]], 0.036, SHOE, onBody),
  ];
  for (const z of [0.1, 0.15]) {
    const y = 0.192 - (z - 0.1) * 0.5;
    parts.push(strap([[-0.065, y - 0.014, z], [0, y, z], [0.065, y - 0.014, z]], 0.013, 0.009, () => new THREE.Vector3(0, 1, 0), SHOE, onBody, 8, 6));
  }
  return parts;
}

// 휠체어 발판에 올린 발의 위치와 기울기
const footAt = (s: number) => new THREE.Matrix4().makeRotationX(-0.2).setPosition(s * 0.2, 0.2, 0.87);

function buildLegs(seated: boolean): Part[] {
  const parts: Part[] = [];
  const shoe = buildShoe();
  for (const s of [-1, 1]) {
    if (seated) {
      const leg = chain([[s * 0.17, 0.98, -0.12, 0.2], [s * 0.19, 0.94, 0.38, 0.195], [s * 0.2, 0.84, 0.56, 0.18], [s * 0.2, 0.42, 0.78, 0.155]], 0.12);
      const dir = new THREE.Vector3(0, -0.42, 0.22).normalize();
      const end = new THREE.Vector3(s * 0.2, 0.42, 0.78);
      const cut: Sdf = (x, y, z) => smax(leg(x, y, z), (y - end.y) * dir.y + (z - end.z) * dir.z - 0.02, 0.03);
      const lo = s > 0 ? -0.08 : -0.46;
      parts.push(carve(cut, [[lo, 0.24, -0.38], [lo + 0.54, 1.26, 1.02]], 0.055, PANTS, onBody));
      parts.push(...bands(end.toArray() as V3, dir.toArray() as V3, (t) => [mix(-0.07, 0.03, t), 0.13 + 0.04 * Math.pow(Math.sin(Math.PI * clamp(t)), 0.35)], [CUFF], onBody));
      const m = footAt(s);
      parts.push(...shoe.map((p) => place(p, m)));
      continue;
    }
    const weight = legWeight(s);
    const leg = chain([[0, 0.98, 0, 0.17], [0, 0.72, 0, 0.192], [0, 0.2, 0, 0.188]], 0.05);
    const x0 = s * LEG_X;
    const f: Sdf = (x, y, z) => smax(leg(x - x0, y, z * 0.94), 0.185 - y, 0.03);
    parts.push(carve(f, [[x0 - 0.26, 0.12, -0.28], [x0 + 0.26, 1.2, 0.28]], 0.055, PANTS, weight));
    parts.push(...bands([x0, 0.17, 0], [0, 1, 0], (t) => [mix(0, 0.1, t), 0.165 + 0.038 * Math.pow(Math.sin(Math.PI * clamp(t)), 0.35)], [CUFF], weight, 1.05));
    const shin = legBones(s)[1];
    const m = new THREE.Matrix4().makeRotationY(s * 0.1).setPosition(x0, 0, 0);
    parts.push(...shoe.map((p) => place(p, m, () => [shin, shin, 0])));
  }
  return parts;
}

// ---------- 휠체어 ----------
const METAL = "#AEB6BF";
const DARK = "#2B2F37";
const SEAT = "#2A3650";
const WHEEL_R = 0.545;
const CASTER_R = 0.155;
const WHEEL_AT: V3 = [0.72, WHEEL_R, -0.24];
const CASTER_AT: V3 = [0.56, CASTER_R, 0.5];

function tint(g: THREE.BufferGeometry, color: string, m?: THREE.Matrix4): Part {
  const c = new THREE.Color(color);
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const part: Part = {
    pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), uv: new Array(n * 2).fill(0),
    col: [], skin: new Array(n * 3).fill(0), idx: Array.from(g.index!.array),
  };
  for (let i = 0; i < n; i++) part.col.push(c.r, c.g, c.b);
  g.dispose();
  return part;
}

/** 모서리를 둥글게 굽힌 금속관 */
function pipe(points: V3[], r: number, color: string, bend = 0.09): Part {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const v = points.map((p) => new THREE.Vector3(...p));
  let from = v[0];
  for (let i = 1; i < v.length - 1; i++) {
    const a = v[i].clone().add(v[i - 1].clone().sub(v[i]).setLength(Math.min(bend, v[i].distanceTo(v[i - 1]) / 2)));
    const b = v[i].clone().add(v[i + 1].clone().sub(v[i]).setLength(Math.min(bend, v[i].distanceTo(v[i + 1]) / 2)));
    path.add(new THREE.LineCurve3(from, a));
    path.add(new THREE.QuadraticBezierCurve3(a, v[i], b));
    from = b;
  }
  path.add(new THREE.LineCurve3(from, v[v.length - 1]));
  return tint(new THREE.TubeGeometry(path, points.length > 2 ? points.length * 6 : 1, r, r < 0.012 ? 5 : 8), color);
}

function buildFrame(): Part[] {
  const parts: Part[] = [];
  const slab = (c: V3, h: V3, r: number, color: string, cell: number) =>
    carve((x, y, z) => roundBox(x - c[0], y - c[1], z - c[2], h[0], h[1], h[2], r), [[c[0] - h[0] - cell * 2, c[1] - h[1] - cell * 2, c[2] - h[2] - cell * 2], [c[0] + h[0] + cell * 2, c[1] + h[1] + cell * 2, c[2] + h[2] + cell * 2]], cell, color, onBody);
  parts.push(slab([0, 0.735, 0.08], [0.53, 0.05, 0.47], 0.045, SEAT, 0.05));
  parts.push(slab([0, 1.1, -0.45], [0.5, 0.4, 0.035], 0.033, SEAT, 0.045));
  for (const s of [-1, 1]) {
    const x = s * 0.54;
    parts.push(pipe([[x, 0.3, -0.42], [x, 1.55, -0.47], [x, 1.55, -0.78]], 0.028, METAL)); // 등받이 기둥
    parts.push(slab([x, 1.55, -0.71], [0.042, 0.042, 0.13], 0.04, DARK, 0.03)); // 손잡이
    parts.push(pipe([[x, 0.99, -0.44], [x, 0.99, 0.46], [x, 0.7, 0.5], [s * 0.45, 0.24, 0.84], [s * 0.36, 0.19, 0.92]], 0.027, METAL)); // 팔걸이에서 발판까지
    parts.push(pipe([[x, 0.7, -0.43], [x, 0.7, 0.5]], 0.027, METAL));
    parts.push(pipe([[x, 0.36, -0.43], [x, 0.36, 0.42], [x, 0.7, 0.46]], 0.024, METAL));
    parts.push(slab([x, 1.015, 0.06], [0.05, 0.028, 0.3], 0.026, DARK, 0.03)); // 팔걸이 패드
    parts.push(pipe([[x, 0.36, 0.42], [x, 0.3, CASTER_AT[2]]], 0.03, METAL));
    for (const e of [-1, 1]) parts.push(pipe([[x + s * 0.02, 0.32, 0.5], [x + s * 0.02 + e * 0.05, 0.3, 0.5], [x + s * 0.02 + e * 0.05, CASTER_R, 0.5]], 0.014, METAL, 0.02));
    parts.push(pipe([[x, WHEEL_R, -0.24], [s * 0.72, WHEEL_R, -0.24]], 0.03, METAL));
    parts.push(place(slab([0, -0.022, 0.05], [0.17, 0.02, 0.2], 0.018, DARK, 0.03), footAt(s))); // 발판
  }
  parts.push(pipe([[-0.54, 0.36, -0.3], [0.54, 0.36, -0.3]], 0.022, METAL));
  parts.push(pipe([[-0.54, 0.36, 0.3], [0.54, 0.7, 0.3]], 0.018, METAL));
  parts.push(pipe([[-0.54, 0.7, 0.26], [0.54, 0.36, 0.26]], 0.018, METAL));
  return parts;
}

function buildWheel(big: boolean): Part[] {
  const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  const roll = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  if (!big)
    return [
      tint(new THREE.TorusGeometry(CASTER_R - 0.036, 0.036, 8, 22), DARK, turn),
      tint(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), METAL, roll),
      tint(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), DARK, roll),
    ];
  const parts = [
    tint(new THREE.TorusGeometry(WHEEL_R - 0.036, 0.036, 8, 44), DARK, turn),
    tint(new THREE.TorusGeometry(WHEEL_R - 0.082, 0.018, 6, 44), METAL, turn),
    tint(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 18), METAL, roll),
  ];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    parts.push(pipe([[0, 0, 0], [0, Math.cos(a) * (WHEEL_R - 0.08), Math.sin(a) * (WHEEL_R - 0.08)]], 0.009, "#C9D0D7"));
  }
  return parts;
}

function handRim(s: number): Part[] {
  const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(s * 0.055, 0, 0);
  return [tint(new THREE.TorusGeometry(WHEEL_R - 0.11, 0.015, 6, 40), METAL, m)];
}

// ---------- 조립 ----------
type Model = { skin: THREE.BufferGeometry; print: THREE.BufferGeometry | null };
const cache = new Map<string, Model>();
let chair: { frame: THREE.BufferGeometry; big: THREE.BufferGeometry[]; caster: THREE.BufferGeometry } | null = null;
let face: Part[] | null = null;
const hairs = new Map<CharacterId, Part>();

const copy = (p: Part): Part => ({ ...p, col: p.col.slice() });

function model(id: CharacterId, jacket: boolean): Model {
  const key = `${id}-${jacket}`;
  const hit = cache.get(key);
  if (hit) return hit;
  face ??= buildFace();
  let hair = hairs.get(id);
  if (!hair) {
    const style = HAIR[id];
    hair = carve(hairSdf(style), [[-0.76, style.low - 0.06, -0.72], [0.76, 2.86, 0.68]], 0.037, CHARACTERS.find((c) => c.id === id)!.hair, onBody, 0.3);
    hairs.set(id, hair);
  }
  const top = buildTop(id, jacket);
  const parts = [...face.map(copy), copy(hair), ...top.solid, ...buildLegs(id === "wheel")];
  shade(top.print ? [...parts, top.print] : parts);
  const made = { skin: merge(parts), print: top.print && merge([top.print]) };
  cache.set(key, made);
  return made;
}

// 같은 모양을 다시 쓰되, 치울 때 서로 영향을 주지 않게 껍데기만 새로 만들어요
function share(g: THREE.BufferGeometry) {
  const c = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) c.setAttribute(name, a);
  c.setIndex(g.index);
  return c;
}

// 제 색으로 살짝 빛나게 해서, 잔디 반사광에 얼굴이 푸르스름하게 어두워지지 않게 해요
function clay(extra: THREE.MeshStandardMaterialParameters) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...extra });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.27, 0.2, 0.22);",
    );
  };
  return m;
}

export function buildCharacter(id: CharacterId, jacket: boolean): Rig {
  const { skin, print } = model(id, jacket);
  const group = new THREE.Group();
  const bones = Array.from({ length: 7 }, () => new THREE.Bone());
  const [body, armL, armR, legR, shinR, legL, shinL] = bones;
  group.add(body, legR, legL);
  body.add(armL, armR);
  armL.position.set(...SHOULDER);
  armR.position.set(-SHOULDER[0], SHOULDER[1], SHOULDER[2]);
  legR.position.set(-LEG_X, HIP_Y, 0);
  legL.position.set(LEG_X, HIP_Y, 0);
  legR.add(shinR);
  legL.add(shinL);
  shinR.position.y = shinL.position.y = -KNEE;

  const mesh = new THREE.SkinnedMesh(share(skin), clay({ roughness: 0.68 }));
  mesh.frustumCulled = false;
  group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  if (print) body.add(new THREE.Mesh(share(print), clay({ map: jacketBody(), roughness: 0.78 })));

  const wheels: THREE.Object3D[] = [];
  if (id === "wheel") {
    chair ??= { frame: merge(buildFrame()), big: [-1, 1].map((s) => merge([...buildWheel(true), ...handRim(s)])), caster: merge(buildWheel(false)) };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
    group.add(new THREE.Mesh(share(chair.frame), m));
    [-1, 1].forEach((s, i) => {
      const big = new THREE.Mesh(share(chair!.big[i]), m);
      big.position.set(s * WHEEL_AT[0], WHEEL_AT[1], WHEEL_AT[2]);
      const small = new THREE.Mesh(share(chair!.caster), m);
      small.position.set(s * CASTER_AT[0], CASTER_AT[1], CASTER_AT[2]);
      group.add(big, small);
      wheels.push(big, small);
    });
    if (jacket) {
      // 등받이가 학잠 등판을 가려서, 시트처럼 등받이 뒤에 같은 글자를 보여 줘요
      const map = canvasTexture(1024, 768, (ctx) => backPrint(ctx, 512, 90, 1.4));
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.69), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
      decal.position.set(0, 1.13, -0.4865);
      decal.rotation.y = Math.PI;
      group.add(decal);
    }
  }
  group.traverse((o) => (o.castShadow = true));
  const walks = id !== "wheel";
  return { group, body, legs: walks ? [legR, legL] : [], shins: walks ? [shinR, shinL] : [], arms: [armL, armR], wheels };
}

export function disposeRig(rig: Rig) {
  rig.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    o.geometry.dispose();
    const m = o.material as THREE.MeshStandardMaterial;
    m.map?.dispose();
    m.dispose();
  });
}

// 고르기 창에 보여 줄 캐릭터 그림. 잠깐 쓰는 작은 화면에 한 번씩 그려 그림으로 돌려줘요.
export function renderPortraits(jacket: boolean): Record<CharacterId, string> {
  const out = {} as Record<CharacterId, string>;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(240, 280, false);
  const camera = new THREE.PerspectiveCamera(30, 240 / 280, 0.1, 30);
  camera.position.set(1.9, 2.5, 6.2);
  camera.lookAt(0, 1.32, 0);
  for (const c of CHARACTERS) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#D8E6D2", 2));
    const sun = new THREE.DirectionalLight("#FFF4E0", 2.2);
    sun.position.set(3, 5, 5);
    scene.add(sun);
    const rig = buildCharacter(c.id, jacket);
    scene.add(rig.group);
    renderer.render(scene, camera);
    out[c.id] = renderer.domElement.toDataURL("image/png");
    disposeRig(rig);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
