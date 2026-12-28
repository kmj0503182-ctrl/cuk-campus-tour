// 인증샷: 지금 보이는 장면을 그대로 담고, 아래 여백에 장소와 날짜를 적어요
import type { WebGLRenderer } from "three";

export type Photo = { url: string; file: File; place: string };

const LONG_SIDE = 2200; // 사진 긴 변(px). 화면보다 또렷하게 한 장만 크게 그려요
const NAVY = "#0b2a6f";

// draw는 장면을 한 번 그려요. 그린 직후에 옮겨 담아야 빈 그림이 되지 않아요
export function snapFrame(renderer: WebGLRenderer, draw: () => void): HTMLCanvasElement {
  const gl = renderer.domElement;
  const before = renderer.getPixelRatio();
  const shot = document.createElement("canvas");
  try {
    renderer.setPixelRatio(Math.max(before, Math.min(3, LONG_SIDE / Math.max(gl.clientWidth, gl.clientHeight, 1))));
    draw();
    shot.width = gl.width;
    shot.height = gl.height;
    shot.getContext("2d")!.drawImage(gl, 0, 0);
  } finally {
    renderer.setPixelRatio(before);
  }
  return shot;
}

export async function developPhoto(shot: HTMLCanvasElement, place: string, credit: string): Promise<Photo> {
  const now = new Date();
  const date = now.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
  const title = "성심교정 3D 투어";
  const unit = Math.min(shot.width, shot.height);
  const edge = Math.round(unit * 0.035);
  const band = Math.round(unit * 0.15);
  // 글꼴을 받지 못해도 기본 글꼴로 사진은 만들어요
  await Promise.race([
    Promise.all([document.fonts.load(`40px "Do Hyeon"`, place + title), document.fonts.load(`40px "KoddiUD OnGothic"`, date)]).catch(() => null),
    new Promise((done) => setTimeout(done, 1500)),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = shot.width + edge * 2;
  canvas.height = shot.height + edge + band;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fffdf8";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(shot, edge, edge);

  const display = (px: number) => `${Math.round(px)}px "Do Hyeon", "KoddiUD OnGothic", sans-serif`;
  const body = (px: number) => `${Math.round(px)}px "KoddiUD OnGothic", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  const top = shot.height + edge;
  const [line1, line2] = [top + band * 0.5, top + band * 0.8];
  const right = canvas.width - edge * 1.3;

  c.textAlign = "right";
  c.fillStyle = NAVY;
  c.font = display(unit * 0.032);
  c.fillText(title, right, line1);
  const titleW = c.measureText(title).width;
  // 지도 데이터 조건(ODbL)에 따라 바깥 사진에도 출처를 남겨요
  c.fillStyle = "#9b9da8";
  c.font = body(unit * 0.016);
  c.fillText(credit, right, line2);

  c.textAlign = "left";
  c.fillStyle = "#4a4f60";
  c.font = body(unit * 0.028);
  c.fillText(date, edge * 1.3, line2);
  c.fillStyle = NAVY;
  c.font = display(unit * 0.055);
  c.fillText(place, edge * 1.3, line1, right - titleW - edge * 2.3);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
  if (!blob) throw new Error("사진을 만들지 못했어요");
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const file = new File([blob], `성심교정-${place.replace(/[^\p{L}\p{N}]+/gu, "-")}-${stamp}.jpg`, { type: "image/jpeg" });
  return { url: URL.createObjectURL(file), file, place };
}
