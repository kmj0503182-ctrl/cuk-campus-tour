// 과잠 무늬를 그리는 붓 모음: 각진 대학 글자, 글꼴 윤곽선 글자, 둥근 글자, 월계수, 이중나선
import { FONTS, SHAPES } from "./outfit-shapes";

export type Ctx = CanvasRenderingContext2D;

// 각진 대학 글자체: 0~1 × 0~1.2 칸 안의 획. 기기 글꼴에 상관없이 똑같이 보이도록 직접 그려요.
const GLYPHS: Record<string, [number, number][][]> = {
  C: [
    [
      [0.88, 0.4],
      [0.88, 0.27],
      [0.68, 0.1],
      [0.32, 0.1],
      [0.12, 0.28],
      [0.12, 0.92],
      [0.32, 1.1],
      [0.68, 1.1],
      [0.88, 0.93],
      [0.88, 0.8],
    ],
  ],
  A: [
    [
      [0.12, 1.1],
      [0.5, 0.12],
      [0.88, 1.1],
    ],
    [
      [0.28, 0.78],
      [0.72, 0.78],
    ],
    [
      [-0.02, 1.1],
      [0.28, 1.1],
    ],
    [
      [0.72, 1.1],
      [1.02, 1.1],
    ],
  ],
  T: [
    [
      [0.06, 0.38],
      [0.06, 0.1],
      [0.94, 0.1],
      [0.94, 0.38],
    ],
    [
      [0.5, 0.1],
      [0.5, 1.1],
    ],
    [
      [0.28, 1.1],
      [0.72, 1.1],
    ],
  ],
  H: [
    [
      [0.2, 0.1],
      [0.2, 1.1],
    ],
    [
      [0.8, 0.1],
      [0.8, 1.1],
    ],
    [
      [0.2, 0.6],
      [0.8, 0.6],
    ],
    [
      [0.03, 0.1],
      [0.37, 0.1],
    ],
    [
      [0.63, 0.1],
      [0.97, 0.1],
    ],
    [
      [0.03, 1.1],
      [0.37, 1.1],
    ],
    [
      [0.63, 1.1],
      [0.97, 1.1],
    ],
  ],
  O: [
    [
      [0.32, 0.1],
      [0.68, 0.1],
      [0.88, 0.28],
      [0.88, 0.92],
      [0.68, 1.1],
      [0.32, 1.1],
      [0.12, 0.92],
      [0.12, 0.28],
      [0.32, 0.1],
      [0.5, 0.1],
    ],
  ],
  L: [
    [
      [0.28, 0.1],
      [0.28, 1.1],
      [0.92, 1.1],
      [0.92, 0.78],
    ],
    [
      [0.08, 0.1],
      [0.5, 0.1],
    ],
    [
      [0.08, 1.1],
      [0.5, 1.1],
    ],
  ],
  I: [
    [
      [0.5, 0.1],
      [0.5, 1.1],
    ],
    [
      [0.26, 0.1],
      [0.74, 0.1],
    ],
    [
      [0.26, 1.1],
      [0.74, 1.1],
    ],
  ],
  U: [
    [
      [0.18, 0.1],
      [0.18, 0.9],
      [0.36, 1.1],
      [0.64, 1.1],
      [0.82, 0.9],
      [0.82, 0.1],
    ],
    [
      [0.0, 0.1],
      [0.36, 0.1],
    ],
    [
      [0.64, 0.1],
      [1.0, 0.1],
    ],
  ],
  N: [
    [
      [0.18, 1.1],
      [0.18, 0.1],
      [0.82, 1.1],
      [0.82, 0.1],
    ],
    [
      [0.0, 1.1],
      [0.36, 1.1],
    ],
    [
      [0.0, 0.1],
      [0.24, 0.1],
    ],
    [
      [0.64, 0.1],
      [1.0, 0.1],
    ],
  ],
  V: [
    [
      [0.12, 0.1],
      [0.5, 1.08],
      [0.88, 0.1],
    ],
    [
      [-0.04, 0.1],
      [0.3, 0.1],
    ],
    [
      [0.7, 0.1],
      [1.04, 0.1],
    ],
  ],
  S: [
    [
      [0.86, 0.4],
      [0.86, 0.27],
      [0.68, 0.1],
      [0.32, 0.1],
      [0.14, 0.26],
      [0.14, 0.42],
      [0.3, 0.55],
      [0.7, 0.66],
      [0.86, 0.79],
      [0.86, 0.94],
      [0.68, 1.1],
      [0.32, 1.1],
      [0.14, 0.94],
      [0.14, 0.8],
    ],
  ],
  P: [
    [
      [0.04, 0.1],
      [0.68, 0.1],
      [0.88, 0.25],
      [0.88, 0.5],
      [0.68, 0.66],
      [0.26, 0.66],
    ],
    [
      [0.26, 0.1],
      [0.26, 1.1],
    ],
    [
      [0.04, 1.1],
      [0.5, 1.1],
    ],
  ],
  E: [
    [
      [0.04, 0.1],
      [0.88, 0.1],
      [0.88, 0.38],
    ],
    [
      [0.26, 0.1],
      [0.26, 1.1],
    ],
    [
      [0.04, 1.1],
      [0.9, 1.1],
      [0.9, 0.8],
    ],
    [
      [0.26, 0.6],
      [0.62, 0.6],
    ],
    [
      [0.62, 0.44],
      [0.62, 0.76],
    ],
  ],
  D: [
    [
      [0.04, 0.1],
      [0.66, 0.1],
      [0.88, 0.3],
      [0.88, 0.9],
      [0.66, 1.1],
      [0.04, 1.1],
    ],
    [
      [0.26, 0.1],
      [0.26, 1.1],
    ],
  ],
  F: [
    [
      [0.04, 0.1],
      [0.88, 0.1],
      [0.88, 0.38],
    ],
    [
      [0.26, 0.1],
      [0.26, 1.1],
    ],
    [
      [0.04, 1.1],
      [0.5, 1.1],
    ],
    [
      [0.26, 0.6],
      [0.62, 0.6],
    ],
    [
      [0.62, 0.44],
      [0.62, 0.76],
    ],
  ],
  R: [
    [
      [0.04, 0.1],
      [0.68, 0.1],
      [0.86, 0.23],
      [0.86, 0.46],
      [0.68, 0.6],
      [0.26, 0.6],
    ],
    [
      [0.26, 0.1],
      [0.26, 1.1],
    ],
    [
      [0.04, 1.1],
      [0.46, 1.1],
    ],
    [
      [0.54, 0.6],
      [0.8, 1.1],
    ],
    [
      [0.66, 1.1],
      [1.0, 1.1],
    ],
  ],
  K: [
    [
      [0.24, 0.1],
      [0.24, 1.1],
    ],
    [
      [0.8, 0.1],
      [0.3, 0.66],
    ],
    [
      [0.46, 0.5],
      [0.84, 1.1],
    ],
    [
      [0.04, 0.1],
      [0.44, 0.1],
    ],
    [
      [0.04, 1.1],
      [0.44, 1.1],
    ],
    [
      [0.62, 0.1],
      [0.98, 0.1],
    ],
    [
      [0.66, 1.1],
      [1.02, 1.1],
    ],
  ],
  // W는 획이 많아서 다른 글자보다 넓게
  W: [
    [
      [-0.16, 0.1],
      [0.14, 1.04],
      [0.5, 0.2],
      [0.86, 1.04],
      [1.16, 0.1],
    ],
    [
      [-0.36, 0.1],
      [0.06, 0.1],
    ],
    [
      [0.94, 0.1],
      [1.36, 0.1],
    ],
  ],
  Y: [
    [
      [0.14, 0.1],
      [0.5, 0.64],
      [0.86, 0.1],
    ],
    [
      [0.5, 0.6],
      [0.5, 1.1],
    ],
    [
      [-0.02, 0.1],
      [0.32, 0.1],
    ],
    [
      [0.68, 0.1],
      [1.02, 0.1],
    ],
    [
      [0.28, 1.1],
      [0.72, 1.1],
    ],
  ],
  Ç: [
    [
      [0.88, 0.4],
      [0.88, 0.27],
      [0.68, 0.1],
      [0.32, 0.1],
      [0.12, 0.28],
      [0.12, 0.92],
      [0.32, 1.1],
      [0.68, 1.1],
      [0.88, 0.93],
      [0.88, 0.8],
    ],
    [
      [0.5, 1.1],
      [0.5, 1.26],
      [0.62, 1.34],
      [0.4, 1.42],
    ],
  ],
  ".": [
    [
      [0.1, 1.04],
      [0.3, 1.04],
    ],
  ],
};

export function glyph(
  ctx: CanvasRenderingContext2D,
  ch: string,
  size: number,
  weight = 0.23,
  color = "#FFFFFF",
) {
  // 글자 가운데 아래가 원점
  ctx.save();
  ctx.translate(-size / 2, -size * 1.2);
  ctx.strokeStyle = color;
  ctx.lineWidth = size * weight * (ch === "W" ? 0.78 : 1);
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  for (const line of GLYPHS[ch] ?? []) {
    ctx.beginPath();
    line.forEach(([x, y], i) =>
      i ? ctx.lineTo(x * size, y * size) : ctx.moveTo(x * size, y * size),
    );
    ctx.stroke();
  }
  ctx.restore();
}

/** 자수 글자의 색. line은 테두리, edge는 테두리 굵기 */
export type Thread = { fill: string; line?: string; edge?: number };
const WHITE = "#FFFFFF";

/** 테두리를 두른 자수 글자. 글자 가운데 아래가 원점 */
export function patch(
  ctx: Ctx,
  ch: string,
  size: number,
  { fill, line, edge = 0.045 }: Thread,
  weight = line ? 0.25 : 0.29,
) {
  ctx.miterLimit = 1.9; // N, V, A의 뾰족한 모서리가 길게 튀어나오지 않게
  // 테두리: 같은 글자를 여덟 방향으로 조금씩 밀어 깔아서 획 끝까지 고르게 둘러요
  for (let i = 0; line && i < 8; i++) {
    const [x, y] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)].map(
      (v) => (Math.abs(v) > 0.5 ? Math.sign(v) : 0) * edge * size,
    );
    at(ctx, x, y, () => glyph(ctx, ch, size, weight, line));
  }
  glyph(ctx, ch, size, weight, fill);
}

const wide = (ch: string) =>
  ch === "W" ? 1.8 : ch === "I" ? 0.82 : ch === "." || ch === " " ? 0.5 : 1.18;
const spans = (word: string, size: number) => {
  const all = [...word].reduce((a, ch) => a + wide(ch) * size, 0);
  let at = -all / 2;
  return [...word].map((ch) => {
    const mid = at + (wide(ch) * size) / 2;
    at += wide(ch) * size;
    return { ch, mid };
  });
};

/** 원둘레를 따라 휜 낱말. (0, y)가 가운데 글자의 아래쪽이에요 */
export function arcWord(
  ctx: Ctx,
  word: string,
  y: number,
  R: number,
  size: number,
  thread: Thread | ((i: number) => Thread),
) {
  spans(word, size).forEach(({ ch, mid }, i) => {
    const a = mid / R;
    ctx.save();
    ctx.translate(Math.sin(a) * R, y + R - Math.cos(a) * R);
    ctx.rotate(a);
    patch(ctx, ch, size, typeof thread === "function" ? thread(i) : thread);
    ctx.restore();
  });
}

/** 곧게 쓴 낱말. (x, y)가 가운데 아래 */
export function word(ctx: Ctx, text: string, x: number, y: number, size: number, thread: Thread) {
  for (const { ch, mid } of spans(text, size)) {
    ctx.save();
    ctx.translate(x + mid + (ch === "." ? size * 0.25 : 0), y);
    patch(ctx, ch, size, thread);
    ctx.restore();
  }
}

type Font = keyof typeof FONTS;
const advance = (font: Font, ch: string) => FONTS[font][ch]?.[0] ?? 28;
const measure = (font: Font, text: string, gap = 0) =>
  [...text].reduce((a, ch) => a + advance(font, ch) + gap, -gap);

function letter(ctx: Ctx, font: Font, ch: string, bold: number) {
  const d = FONTS[font][ch]?.[1];
  if (!d) return;
  const p = new Path2D(d);
  ctx.fill(p);
  if (!bold) return;
  ctx.lineWidth = bold;
  ctx.stroke(p);
}

/** 글꼴 윤곽선으로 쓴 한 줄. (x, y)가 가운데 기준선이고 width에 맞춰 크기를 정해요 */
export function line(
  ctx: Ctx,
  font: Font,
  text: string,
  x: number,
  y: number,
  width: number,
  color = WHITE,
  bold = 2.5,
  gap = 0,
) {
  const all = measure(font, text, gap);
  ctx.save();
  ctx.translate(x - width / 2, y);
  ctx.scale(width / all, width / all);
  ctx.fillStyle = ctx.strokeStyle = color;
  for (const ch of text) {
    letter(ctx, font, ch, bold);
    ctx.translate(advance(font, ch) + gap, 0);
  }
  ctx.restore();
}

/** 원둘레에 쓴 글자. at은 위에서 시계 방향으로 잰 글 가운데의 각도(도), inside면 아래쪽에서 바로 읽혀요 */
export function ring(
  ctx: Ctx,
  font: Font,
  text: string,
  R: number,
  size: number,
  at: number,
  color = WHITE,
  inside = false,
  gap = 0,
  bold = 0,
) {
  const k = size / 100;
  const s = inside ? -1 : 1;
  let a = (at * Math.PI) / 180 - (s * measure(font, text, gap) * k) / R / 2;
  ctx.fillStyle = ctx.strokeStyle = color;
  for (const ch of text) {
    const half = (advance(font, ch) * k) / R / 2;
    a += s * half;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -R);
    if (inside) ctx.rotate(Math.PI);
    ctx.scale(k, k);
    ctx.translate(-advance(font, ch) / 2, inside ? 70 : 0);
    letter(ctx, font, ch, bold);
    ctx.restore();
    a += s * (half + (gap * k) / R);
  }
}

export function shape(ctx: Ctx, name: keyof typeof SHAPES, scale: number, color = WHITE) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(SHAPES[name]), "evenodd");
  ctx.restore();
}

/** 원점을 옮겨서 그려요 */
export function at(ctx: Ctx, x: number, y: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  draw();
  ctx.restore();
}

/** SVG 길을 선으로 그려요 */
export function stroke(ctx: Ctx, d: string, width: number, color = WHITE) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(new Path2D(d));
}

export function fill(ctx: Ctx, d: string, color = WHITE) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

export function circle(ctx: Ctx, r: number, width: number, color = WHITE, x = 0, y = 0) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = ctx.fillStyle = color;
  if (width) ctx.stroke();
  else ctx.fill();
}

/** 양쪽에서 감싸는 월계수. 각도는 아래(0)에서 위로 잰 도 */
export function laurel(
  ctx: Ctx,
  R: number,
  from: number,
  to: number,
  count: number,
  leaf: number,
  color = WHITE,
  stem = 0,
) {
  ctx.fillStyle = color;
  for (const s of [1, -1]) {
    for (let i = 0; i < count; i++) {
      const a = ((from + ((to - from) * i) / (count - 1)) * Math.PI) / 180;
      for (const side of [1, -1]) {
        ctx.save();
        ctx.scale(s, 1);
        ctx.translate(Math.sin(a) * R, Math.cos(a) * R);
        ctx.rotate(-a + side * 0.55);
        ctx.beginPath();
        ctx.ellipse(leaf * 0.85, side * leaf * 0.12, leaf, leaf * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    if (!stem) continue;
    ctx.beginPath();
    const [a0, a1] = [from - 6, to].map((d) => Math.PI / 2 - (s * d * Math.PI) / 180);
    ctx.arc(0, 0, R, a0, a1, s > 0);
    ctx.lineWidth = stem;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

/** 세로로 선 이중나선. half는 길이의 반, amp는 폭의 반, turns는 꼬인 횟수(반 바퀴 단위) */
export function helix(
  ctx: Ctx,
  half: number,
  amp: number,
  turns: number,
  width: number,
  color = WHITE,
  rungs = 0,
) {
  const x = (t: number) => amp * Math.cos(t * Math.PI * turns);
  ctx.strokeStyle = color;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = width;
  for (const s of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) ctx.lineTo(s * x(i / 60), -half + (2 * half * i) / 60);
    ctx.stroke();
  }
  ctx.lineWidth = width * 0.7;
  for (let i = 0; i < rungs; i++) {
    const t = (i + 0.5) / rungs;
    if (Math.abs(x(t)) < amp * 0.45) continue;
    ctx.beginPath();
    ctx.moveTo(-x(t) * 0.75, -half + 2 * half * t);
    ctx.lineTo(x(t) * 0.75, -half + 2 * half * t);
    ctx.stroke();
  }
}
