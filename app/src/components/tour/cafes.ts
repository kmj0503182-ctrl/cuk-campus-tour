// 교내 카페 두 곳 (2026-12-31 드라이브 사진 4227·4228·4332):
// 김수환관 1층 필로티의 매머드커피와 그 옆 탁자·자전거·분리수거함, 안드레아관 1층 필로티의 1847
import * as THREE from "three";
import { ANDREA_GAP } from "./andrea";
import type { FacadeKit } from "./facades";
import { DOOR_H } from "./facades";
import type { DetailTools } from "./photo-details";

type Pt = [number, number];
type Frame = ReturnType<FacadeKit["frame"]>;

// 김수환관 앞 필로티 바닥(사진 4227): 안쪽까지 광장과 같은 높이로 평평해요. 투어 지형에서는 이 자리가 비탈이라 땅 면을 오려 내요 [x0, x1, z0, z1]
export const PILOTI_CUT: [number, number, number, number] = [-59.6, -52.3, 43.6, 48.85];
export const onPiloti = (x: number, z: number) => x > PILOTI_CUT[0] && x < PILOTI_CUT[1] && z > PILOTI_CUT[2] && z < PILOTI_CUT[3];

const FONT = "'KoddiUD OnGothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

export function buildCafes(kit: FacadeKit, t: DetailTools) {
  const { ctx, frame, box, post, disc, cube, solid, sign, curtain, flush, put } = kit;
  const { ground, polys } = ctx;
  const { block, pattern, rand, sheet } = t;

  // 그림이 있는 판(현수막·간판). 160px = 1칸
  const poster = (f: Frame, u: number, y: number, o: number, w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, of: string) => {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [Math.round(w * 240), Math.round(h * 240)];
    draw(cv.getContext("2d")!, cv.width, cv.height);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const [x, z] = f.world(u, o);
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = f.yaw;
    mesh.userData.buildingId = of;
    ctx.scene.add(mesh);
    ctx.pickables.push(mesh);
  };
  const text = (c: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, weight = 800) => {
    c.font = `${weight} ${px}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(s, x, y);
  };
  // 얼음 음료 컵
  const cup = (c: CanvasRenderingContext2D, x: number, y: number, s: number, drink: string) => {
    const side = (top: number, w0: number, w1: number, h: number, hex: string) => {
      c.fillStyle = hex;
      c.beginPath();
      c.moveTo(x - w0, top);
      c.lineTo(x + w0, top);
      c.lineTo(x + w1, top + h);
      c.lineTo(x - w1, top + h);
      c.fill();
    };
    side(y, s * 0.5, s * 0.36, s * 1.4, "#E9E4E2");
    side(y + s * 0.16, s * 0.46, s * 0.33, s * 1.18, drink);
    c.fillStyle = "#FFFFFF";
    c.fillRect(x - s * 0.55, y - s * 0.06, s * 1.1, s * 0.1);
  };
  const DRINKS = ["#4A2A1C", "#B98455", "#D9B98C", "#C8475B", "#E8B64C", "#8FB56B", "#A58BC2"];
  // 바퀴 달린 받침에 세운 현수막
  const banner = (f: Frame, u: number, y: number, w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, of: string) => {
    box(f, "#1D1F22", u, y, -0.02, w + 0.08, 0.1, 0.4);
    box(f, "#1D1F22", u, y + 0.1, 0, w + 0.07, h + 0.07, 0.04);
    poster(f, u, y + 0.135, 0.025, w, h, draw, of);
    solid(f, u - w / 2 - 0.04, u + w / 2 + 0.04, -0.2, 0.18);
  };

  // ===== 김수환관 1층 필로티 (4227·4228) =====
  if (polys.kimsuhwan) {
    const [cx0, cx1, cz0, cz1] = PILOTI_CUT;
    const Y = ground(-52, 45.6); // 광장과 이어지는 높이
    const roof = ground(-44, 47.8) + 2.6; // 흰 창 블록의 밑면(facades.ts)
    const brick = "#8E4334";
    const joint = "#79382B";
    // 바닥: 갈색 벽돌을 두 장씩 엇갈려 깐 보도블록
    const paving = pattern(256, (c) => {
      c.fillStyle = "#6F625A";
      c.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++)
          for (let k = 0; k < 2; k++) {
            c.fillStyle = ["#A39081", "#97857A", "#AD9A86", "#8E7C72"][Math.floor(rand(i * 7 + j * 13 + k * 3) * 4)];
            if ((i + j) % 2) c.fillRect(i * 64 + 1, j * 64 + k * 32 + 1, 62, 30);
            else c.fillRect(i * 64 + k * 32 + 1, j * 64 + 1, 30, 62);
          }
    });
    {
      const g = new THREE.PlaneGeometry(cx1 - cx0, cz1 - cz0);
      g.rotateX(-Math.PI / 2);
      g.translate((cx0 + cx1) / 2, Y + 0.012, (cz0 + cz1) / 2);
      const stone = new THREE.MeshStandardMaterial({ map: paving, roughness: 0.95 });
      // 오려 낸 자리의 바닥과, 현관 앞까지 이어지는 같은 무늬의 보도블록
      for (const part of [g, sheet(cx1, -46.7, 44, cz1, 0.02)]) {
        const [p, uv] = [part.attributes.position, part.attributes.uv];
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, -p.getZ(i) / 1.6);
        part.computeVertexNormals();
        const floor = new THREE.Mesh(part, stone);
        floor.receiveShadow = true;
        floor.userData.lot = true;
        ctx.scene.add(floor);
        ctx.pickables.push(floor);
      }
      ctx.flats.push({ poly: [[cx0, cz0], [cx1, cz0], [cx1, cz1], [cx0, cz1]], y: () => Y + 0.012 });
    }
    // 찻길 쪽은 바닥이 더 높아, 낮은 벽돌담과 난간으로 막아요
    const end = -54;
    cube(brick, (cx0 + end) / 2, Y - 2, cz1, end - cx0, 2.12, 0.2);
    cube("#C9C5BA", (cx0 + end) / 2, Y + 0.12, cz1, end - cx0 + 0.06, 0.06, 0.26);
    for (let k = 0; k <= 7; k++) cube("#9AA1A6", cx0 + 0.1 + ((end - cx0 - 0.2) * k) / 7, Y + 0.18, cz1, 0.04, 0.44, 0.04);
    for (const h of [0.4, 0.6]) cube("#9AA1A6", (cx0 + end) / 2, Y + h, cz1, end - cx0 - 0.1, 0.035, 0.035);
    block(cx0, end, cz1 - 0.08, cz1 + 0.08);
    cube(brick, (end + cx1) / 2, Y - 0.8, cz1, cx1 - end, 0.81, 0.06);
    // 남쪽 끝 벽돌담: 뒤쪽 비탈을 받쳐요
    const hill = Math.max(...[43.8, 45, 46, 47, 48].map((z) => ground(cx0, z))) + 0.15;
    cube(brick, cx0, Y - 2, (cz0 + cz1) / 2, 0.2, hill - Y + 2, cz1 - cz0);
    cube("#C9C5BA", cx0, hill, (cz0 + cz1) / 2, 0.26, 0.06, cz1 - cz0 + 0.06);
    block(cx0 - 0.1, cx0 + 0.1, cz0, cz1);

    // --- 매머드커피: 필로티 안쪽 벽돌 상자, 광장(동쪽)을 보는 접이문 ---
    const [x0, x1, z0, z1] = [-59.5, -56.1, 43.7, 45.3];
    cube(brick, (x0 + x1) / 2, Y - 0.1, (z0 + z1) / 2 - 0.06, x1 - x0, roof - Y + 0.1, z1 - z0 - 0.12);
    block(x0, x1, z0, z1);
    const f = frame([x0, z1], [x1, z1], [0, 1]);
    const [d0, d1] = [0.5, 2.75]; // 접이문이 있는 자리
    const top = 1.75;
    box(f, brick, d0 / 2, Y, -0.06, d0, roof - Y, 0.12);
    box(f, brick, (d1 + f.len) / 2, Y, -0.06, f.len - d1, roof - Y, 0.12);
    box(f, brick, (d0 + d1) / 2, Y + top, -0.06, d1 - d0, roof - Y - top, 0.12);
    for (let y = Y + 0.16; y < roof; y += 0.16) {
      if (y > Y + top) box(f, joint, f.len / 2, y, 0.002, f.len, 0.014, 0.012);
      else for (const [a, b] of [[0, d0], [d1, f.len]] as Pt[]) box(f, joint, (a + b) / 2, y, 0.002, b - a, 0.014, 0.012);
    }
    // 안쪽 불빛과 검은 틀의 접이 유리문 여덟 짝
    curtain(f, d0, d1, Y + 0.02, Y + top, -0.1, 8, 1, ["#6E665A", "#857A67", "#5F625F"], "#17191B");
    box(f, "#17191B", (d0 + d1) / 2, Y + top - 0.1, -0.05, d1 - d0, 0.1, 0.08);
    // 흰 불빛 간판 (MMTH COFFEE EXPRESS)
    const mid = (d0 + d1) / 2;
    box(f, "#EEF2FA", mid, Y + top + 0.14, 0.09, 2.3, 0.5, 0.18);
    sign(f, "MMTH COFFEE EXPRESS", mid, Y + top + 0.39, 0.19, 0.24, "#1E2433");
    // 문 앞 나무 마루와 초록 의자·탁자, 메뉴판, 파란 통, 검은 상자
    put("#8C7B69", new THREE.BoxGeometry(2.9, 0.03, 0.62).translate(x0 + 1.6, Y + 0.02, z1 + 0.31));
    for (let k = 1; k < 5; k++) put("#6E5F50", new THREE.BoxGeometry(2.9, 0.004, 0.015).translate(x0 + 1.6, Y + 0.037, z1 + k * 0.124));
    const chair = (u: number, o: number, back: number) => {
      const y = Y + 0.035;
      for (const a of [-0.13, 0.13]) for (const b of [-0.12, 0.12]) box(f, "#2F6B4A", u + a, y, o + b, 0.025, 0.38, 0.025);
      box(f, "#3B7D58", u, y + 0.38, o, 0.3, 0.03, 0.28);
      box(f, "#3B7D58", u + back * 0.14, y + 0.5, o, 0.025, 0.24, 0.26);
    };
    chair(0.32, 0.26, -1);
    chair(1.12, 0.26, 1);
    box(f, "#B98F62", 0.72, Y + 0.6, 0.26, 0.42, 0.03, 0.4);
    post(f, "#2F6B4A", 0.72, Y + 0.03, 0.26, 0.025, 0.57, 6);
    solid(f, 0.14, 1.3, 0, 0.42);
    poster(f, 2.98, Y + 0.12, 0.09, 0.5, 1.15, (c, W, H) => {
      c.fillStyle = "#F6F4EF";
      c.fillRect(0, 0, W, H);
      text(c, "매머드커피", W / 2, H * 0.08, W * 0.15, "#1E2433");
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) cup(c, W * (0.17 + k * 0.22), H * (0.17 + r * 0.205), W * 0.14, DRINKS[(r * 3 + k) % 7]);
    }, "kimsuhwan");
    box(f, "#6B5B4B", 2.98, Y + 0.08, 0.05, 0.56, 1.23, 0.05);
    post(f, "#2F74B5", f.len - 0.12, Y, 0.17, 0.14, 0.46, 12);
    solid(f, 2.7, f.len + 0.04, 0, 0.32);
    // 옆벽(탁자 쪽): 환기구 둘과 제어함, 벽에 기댄 자전거
    const n = frame([x1, z0], [x1, z1], [1, 0]);
    for (let y = Y + 0.16; y < roof; y += 0.16) box(n, joint, n.len / 2, y, 0.002, n.len, 0.014, 0.012);
    for (const u of [0.55, 1.15]) {
      box(n, "#C9B99B", u, Y + 1.72, 0.02, 0.3, 0.3, 0.04);
      for (let k = 0; k < 5; k++) box(n, "#8F826B", u, Y + 1.75 + k * 0.052, 0.045, 0.25, 0.018, 0.02);
    }
    const bike = (o: number, u: number, frameHex: string) => {
      const at = (hex: string, a: [number, number], b: [number, number], r: number) => {
        const [du, dy] = [b[0] - a[0], b[1] - a[1]];
        const g = new THREE.CylinderGeometry(r, r, Math.hypot(du, dy), 6);
        g.rotateZ(-Math.atan2(du, dy));
        g.translate(u + (a[0] + b[0]) / 2, Y + (a[1] + b[1]) / 2, o);
        put(hex, g, n.m);
      };
      for (const s of [-0.33, 0.33]) {
        const wheel = new THREE.TorusGeometry(0.19, 0.022, 5, 16);
        wheel.translate(u + s, Y + 0.215, o);
        put("#1B1C1E", wheel, n.m);
        disc(n, "#5E6266", u + s, Y + 0.215, o, 0.045, 0.05);
      }
      at(frameHex, [-0.33, 0.215], [-0.02, 0.24], 0.018);
      at(frameHex, [-0.02, 0.24], [0.24, 0.52], 0.02);
      at(frameHex, [-0.02, 0.24], [-0.12, 0.6], 0.02);
      at(frameHex, [-0.1, 0.53], [0.24, 0.54], 0.02);
      at(frameHex, [-0.33, 0.215], [-0.1, 0.5], 0.014);
      at("#5E6266", [0.33, 0.215], [0.22, 0.68], 0.018);
      box(n, "#1B1C1E", u - 0.13, Y + 0.6, o, 0.2, 0.05, 0.09);
      box(n, "#1B1C1E", u + 0.21, Y + 0.68, o, 0.03, 0.03, 0.36);
    };
    bike(0.24, 0.78, "#26282B");
    bike(0.56, 0.86, "#C9A92E");
    solid(n, 0.2, 1.5, 0, 0.72);

    // --- 탁자 뒤: 회색 문과 '교내 복사실' 안내가 있는 벽돌 벽 (4228). 오른쪽 유리는 안쪽 유리 중정 쪽 ---
    const w = frame([x1, 44.12], [-53.9, 44.12], [0, 1]);
    box(w, brick, w.len / 2, Y - 0.1, -0.08, w.len, roof - Y + 0.1, 0.24);
    for (let y = Y + 0.16; y < roof; y += 0.16) box(w, joint, w.len / 2, y, 0.042, w.len, 0.014, 0.012);
    box(w, "#B3A995", 0.98, Y, 0.05, 0.72, 1.6, 0.05);
    box(w, "#8F9599", 0.72, Y + 0.72, 0.09, 0.05, 0.1, 0.04);
    box(w, "#C8453B", 1.84, Y + 1.3, 0.05, 0.42, 0.42, 0.03);
    sign(w, "교내", 1.84, Y + 1.62, 0.07, 0.13, "#FFF6EE");
    sign(w, "복사실 →", 1.84, Y + 1.44, 0.07, 0.13, "#FFF6EE");
    block(x1, -53.9, 43.9, 44.16);
    // 나무 탁자(앉을 수 있어요). 긴 쪽이 벽과 직각이에요
    ctx.table(-53.75, 45.08, Math.PI / 2, Y - ground(-53.75, 45.08), "#5E4636");

    // --- 기둥 쪽: 복사실 안내판과 분리수거함 (4227) ---
    const s = frame([-54.4, 47.15], [-53.7, 47.15], [0, 1]);
    box(s, "#B9463F", s.len / 2, Y + 0.14, 0, 0.66, 0.98, 0.07);
    for (const [o, side] of [[0.04, 1], [-0.04, -1]] as Pt[]) {
      const face = side > 0 ? s : frame([-54.4, 47.15], [-53.7, 47.15], [0, -1]);
      sign(face, "교내복사실", face.len / 2, Y + 0.98, Math.abs(o), 0.15, "#FFF6EE");
      box(face, "#F3EFE8", face.len / 2, Y + 0.3, 0.036, 0.54, 0.5, 0.01);
      ["편집 · 디자인", "제본 · 인쇄", "복사 · 스캔"].forEach((v, k) => sign(face, v, face.len / 2, Y + 0.68 - k * 0.14, 0.045, 0.1, "#8E2E2A"));
    }
    box(s, "#4C5052", s.len / 2, Y, 0, 0.74, 0.14, 0.34);
    solid(s, 0, s.len, -0.17, 0.17);
    ["#8E78B8", "#D9D9D6", "#C6C8C8", "#7F6AAB"].forEach((hex, k) => {
      const x = -53.1 + k * 0.33;
      cube(hex, x, Y, 47.15, 0.31, 0.72, 0.4);
      cube("#3A3D48", x, Y + 0.72, 47.15, 0.32, 0.09, 0.41);
    });
    block(-53.27, -51.94, 46.95, 47.35);
    flush("kimsuhwan");
    ctx.label("매머드커피 · 김수환관 1층", new THREE.Vector3((x0 + x1) / 2, Y + 2.2, z1 + 0.6));
  }

  // ===== 안드레아관 1층 필로티의 1847 (4332) =====
  if (polys.andrea) {
    const gx = ANDREA_GAP.x[0];
    const f = frame([gx, 14.68], [gx, 21.5], [1, 0]); // u는 데크에서 볼 때 길 쪽(오른쪽)으로 커져요
    const Y = ground(gx + 0.3, 17) + 0.05;
    const roof = Math.max(...polys.andrea.map(([x, z]) => ground(x, z))) + ANDREA_GAP.floors * ctx.floor;
    const U = (z: number) => f.u(gx, z);
    const [b0, b1] = [U(16.35), U(15.05)]; // 위층이 튀어나온 벽돌 상자
    const lift = Y + DOOR_H + 0.12;
    const wide = b1 - b0;
    const bm = (b0 + b1) / 2;
    box(f, "#8F4031", bm, lift, 0.2, wide, roof - lift - 0.02, 0.4);
    for (let y = lift + 0.12; y < roof - 0.05; y += 0.13) box(f, "#C79C8B", bm, y, 0.201, wide + 0.006, 0.012, 0.404);
    box(f, "#E4E1DA", bm, lift - 0.04, 0.2, wide, 0.04, 0.4);
    // 그 아래 물러난 벽돌 벽, 흰 키오스크, 빨간 안내판
    box(f, "#7E392C", bm, Y - 0.1, 0.05, wide, lift - Y + 0.1, 0.06);
    for (let y = Y + 0.1; y < lift - 0.05; y += 0.13) box(f, "#B98A79", bm, y, 0.051, wide, 0.01, 0.064);
    const ku = b0 + 0.36;
    box(f, "#ECECE9", ku, Y, 0.17, 0.26, 0.72, 0.16);
    box(f, "#D5D7D6", ku, Y + 0.72, 0.19, 0.28, 0.16, 0.2);
    box(f, "#16181B", ku, Y + 0.88, 0.17, 0.27, 0.5, 0.09);
    box(f, "#4E7FC0", ku - 0.05, Y + 0.78, 0.295, 0.06, 0.05, 0.01);
    const ru = b0 + 0.88;
    box(f, "#D2322B", ru, Y + 0.04, 0.17, 0.42, 1.36, 0.12);
    box(f, "#A8241F", ru, Y, 0.18, 0.48, 0.05, 0.22);
    sign(f, "CLUB 1847", ru, Y + 0.26, 0.235, 0.09, "#F6E9E2");
    solid(f, b0, b1, 0, 0.3);
    // 카페 문: 검은 틀에 빨간 유리, 1847과 여는 시간 안내 그림
    const du = U(17);
    const dw = 0.83;
    box(f, "#15171A", du, Y - 0.05, 0.07, dw + 0.16, DOOR_H + 0.17, 0.08);
    poster(f, du, Y + 0.04, 0.115, dw - 0.1, DOOR_H - 0.06, (c, W, H) => {
      c.fillStyle = "#6E1D19";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(255,255,255,0.06)";
      c.fillRect(W * 0.08, 0, W * 0.2, H);
      text(c, "1847", W * 0.46, H * 0.24, W * 0.292, "#F4E7DF");
      text(c, "SALAD & SANDWICH", W * 0.46, H * 0.36, W * 0.0731, "#F4E7DF", 700);
      text(c, "Drink and Be Happy", W * 0.46, H * 0.47, W * 0.0791, "#E9CFC4", 700);
      c.strokeStyle = "#E9CFC4";
      c.lineWidth = 3;
      for (let k = 0; k < 5; k++) c.strokeRect(W * (0.255 + (k % 3) * 0.15 + (k > 2 ? 0.075 : 0)), H * (k > 2 ? 0.635 : 0.56), W * 0.11, W * 0.11);
    }, "andrea");
    box(f, "#0E0F11", du + dw * 0.4, Y + 0.42, 0.16, 0.03, 0.7, 0.04);
    // 테라스 쪽 둘째 문과 검은 배달 상자
    const eu = U(20.35);
    kit.door(f, eu, Y, 0.05, 0.63, 1, "#17191B", null);
    sign(f, "1847", eu, Y + 1.02, 0.12, 0.18, "#D8463C");
    for (let k = 0; k < 6; k++) box(f, "#1C1D20", U(21.1) - (k % 2) * 0.27, Y + Math.floor(k / 2) * 0.27, 0.2, 0.26, 0.255, 0.3);
    solid(f, U(21.1) - 0.42, U(21.1) + 0.14, 0, 0.36);
    // 길가 현수막 둘: 메뉴와 아메리카노. 값은 바뀔 수 있어 적지 않아요
    const r = frame([-32.2, 13.62], [-31, 13.62], [0, -1]);
    const ry = ground(-31.6, 13.6) + 0.05;
    banner(r, 0.86, ry, 0.48, 1.5, (c, W, H) => {
      c.fillStyle = "#F7F3EE";
      c.fillRect(0, 0, W, H);
      text(c, "Wherever you go,", W * 0.44, H * 0.045, W * 0.095, "#C8372F");
      text(c, "1847 is with you.", W * 0.44, H * 0.082, W * 0.095, "#C8372F");
      ["COFFEE", "BEVERAGE", "TEA / ADE", "FRUIT JUICE", "SMOOTHIE"].forEach((v, k) => {
        const y = H * (0.14 + k * 0.152);
        text(c, v, W * 0.25, y, W * 0.07, "#C8372F");
        c.fillStyle = "#C8372F";
        c.fillRect(W * 0.07, y + W * 0.05, W * 0.86, 2);
        for (let i = 0; i < 6; i++) cup(c, W * (0.14 + i * 0.145), y + H * 0.045, W * 0.09, DRINKS[(k * 2 + i) % 7]);
      });
      text(c, "1847", W / 2, H * 0.95, W * 0.2, "#C8372F");
    }, "andrea");
    banner(r, 0.3, ry, 0.48, 1.5, (c, W, H) => {
      c.fillStyle = "#EFEAF0";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#DE4A40";
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(W, 0);
      c.lineTo(W, H * 0.5);
      c.lineTo(0, H * 0.66);
      c.fill();
      text(c, "BIG SIZE", W / 2, H * 0.13, W * 0.19, "#FFFFFF");
      text(c, "아메리카노", W / 2, H * 0.2, W * 0.19, "#FFFFFF");
      cup(c, W / 2, H * 0.36, W * 0.52, "#2B1712");
      text(c, "1847", W / 2, H * 0.53, W * 0.17, "#E4574C");
      text(c, "1847", W / 2, H * 0.92, W * 0.2, "#C8372F");
    }, "andrea");
    flush("andrea");
    ctx.label("1847 카페 · 안드레아관 1층", new THREE.Vector3(gx + 0.6, Y + 2.1, 16.6));
  }
}
