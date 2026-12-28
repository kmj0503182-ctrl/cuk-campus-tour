// 캐릭터가 걸쳐 입는 옷: 학교 잠바(학잠)와 학과 잠바(과잠)의 색과 무늬.
// 과잠을 더할 때는 varsity.ts에 무늬를 넣고, lib/departments.ts의 그 학과에 outfit 이름을 적어요.
import * as THREE from "three";

import type { OutfitId, VarsityId } from "../../lib/departments";
import { glyph } from "./varsity-draw";
import { VARSITY, drawVarsity, type Varsity } from "./varsity";

const NAVY = "#17244F";
const WHITE = "#FAFAFB";

export type Outfit = {
  lining: string; // 안쪽을 채우는 색
  sleeve: string;
  cuff: string[]; // 소매 시보리 줄(손목에서 팔 쪽으로)
  collar: string[]; // 목 시보리 줄(아래에서 위로)
  open: [number, number]; // 앞깃이 벌어진 각도(아래, 위)
  body: (ctx: CanvasRenderingContext2D) => void; // 몸판 그림(W × H)
  back: (ctx: CanvasRenderingContext2D) => void; // 휠체어 등받이 뒤에 보여 줄 글자. (0, 0)이 가운데 위
};

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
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
const W = 2048;
const H = 860;
function schoolBody(ctx: CanvasRenderingContext2D) {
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
}

// 과잠을 학잠과 같은 모양으로 맞춰요. 무늬는 varsity.ts에 학과별로 있어요
function varsityOutfit(v: Varsity): Outfit {
  const { bg, line, count } = v.rib;
  const lines = Array.from({ length: count }, () => [line, bg]).flat();
  return {
    lining: v.base,
    sleeve: v.sleeve,
    cuff: [bg, ...lines],
    collar: [...(count > 2 ? [bg] : [bg, bg]), ...lines, bg, bg],
    open: [0.05, 0.62],
    body: (ctx) => drawVarsity(ctx, v, W, H),
    back: v.back,
  };
}

export const OUTFITS: Record<OutfitId, Outfit> = {
  school: {
    lining: NAVY,
    sleeve: WHITE,
    cuff: [NAVY, WHITE, NAVY, WHITE, NAVY],
    collar: [NAVY, WHITE, NAVY, WHITE, NAVY, NAVY],
    open: [0.13, 0.13],
    body: schoolBody,
    back: (ctx) => backPrint(ctx, 0, 0, 1),
  },
  ...(Object.fromEntries(Object.entries(VARSITY).map(([id, v]) => [id, varsityOutfit(v)])) as Record<VarsityId, Outfit>),
};

export const bodyTexture = (id: OutfitId) => canvasTexture(W, H, OUTFITS[id].body);
