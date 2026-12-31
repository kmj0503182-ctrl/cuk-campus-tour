// 마리아관 학생군사교육단 앞 주차장: 파란 장애인 주차면 두 면, 붉은 보행로, 맞은편 주차 줄.
// 2026-10-12 시설조사 사진(3-1-1, 3-1-2, 3-1-4)과 2026-12-28 현장 사진(4178~4180)으로 만들었어요. 치수와 맞은편 면 수는 어림이에요.
import * as THREE from "three";
import type { FacadeKit } from "./facades";
import type { DetailTools } from "./photo-details";

type Pt = [number, number];

// 찻길(진리의길)과 만나는 동쪽 끝 [z, x]
const EAST: Pt[] = [[15, -3.3], [19.3, -3], [22.2, 2.6], [24, 2.15], [25.5, 1.75], [28, 0.95], [31, 0.05], [35, -1.05], [36.2, -1.4]];
const Z: Pt = [EAST[0][0], EAST[EAST.length - 1][0]];
const eastAt = (z: number) => {
  for (let i = 0; i + 1 < EAST.length; i++) {
    const [[z0, x0], [z1, x1]] = [EAST[i], EAST[i + 1]];
    if (z <= z1) return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0);
  }
  return EAST[EAST.length - 1][1];
};
const westAt = (z: number) => (z < 23.4 ? -7.2 : z < 26.9 ? -8 : -6.4);
// 주차장 안과 그 둘레에는 나무를 심지 않아요(사용자 요청)
export const rotcLotClear = (x: number, z: number) => z > Z[0] - 1 && z < Z[1] + 1 && x > -8.5 && x < eastAt(Math.min(Z[1], Math.max(Z[0], z))) + 1.2;

// 장애인 주차면: 현관 계단 바로 옆, 벽을 등지고 두 면
const BLUE = { x: [-7.72, -6] as Pt, z: [23.55, 26.25] as Pt };
// 맞은편 주차 줄: 찻길과 나란한 선
const ROW = { a: [1.05, 26.2] as Pt, b: [-1.5, 34.8] as Pt, bays: 9, deep: 1.65 };

export function buildRotcLot(kit: FacadeKit, t: DetailTools) {
  const { ctx, cube, put, sign, frame, box, flush } = kit;
  const { ground } = ctx;
  const { drape, sheet, block, bush } = t;
  const turned = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(yaw);
    g.translate(x, y + h / 2, z);
    put(hex, g);
  };

  // ----- 아스팔트 -----
  {
    const pos: number[] = [];
    const rows = Math.ceil((Z[1] - Z[0]) / 0.3);
    const cols = 24;
    const at = (r: number, c: number) => {
      const z = Z[0] + ((Z[1] - Z[0]) * r) / rows;
      const [w, e] = [westAt(z), eastAt(z)];
      const x = w + ((e - w) * c) / cols;
      return [x, ground(x, z) + 0.035, z];
    };
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const [a, b, d, e] = [at(r, c), at(r + 1, c), at(r, c + 1), at(r + 1, c + 1)];
        pos.push(...a, ...b, ...d, ...d, ...b, ...e);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#7B7E82", roughness: 0.95 }));
    mesh.receiveShadow = true;
    mesh.userData.lot = true; // 누르면 땅처럼 걸어가요
    ctx.scene.add(mesh);
    ctx.pickables.push(mesh);
  }

  // ----- 붉은 보행로: 경사로 끝에서 파란 주차면 앞까지, 찻길 쪽으로 한 줄 -----
  const RED = "#A04A45";
  const WHITE = "#F2F2EE";
  const band = (x0: number, x1: number, z0: number, z1: number) => drape(RED, x0, x1, z0, z1, 0.06);
  const line = (x0: number, x1: number, z0: number, z1: number) => drape(WHITE, x0, x1, z0, z1, 0.08);
  const [bx0, bx1] = [-5.95, -5.25];
  band(-7.3, bx1, 20.3, 20.95);
  band(bx0, bx1, 20.95, BLUE.z[1]);
  band(bx1, 1.9, 22.6, 23.2);
  line(-7.3, bx1 + 0.06, 20.24, 20.3);
  line(-7.3, bx0, 20.95, 21.01);
  line(bx1, bx1 + 0.06, 20.3, 22.6);
  line(bx1, bx1 + 0.06, 23.2, BLUE.z[1]);
  line(bx1, 1.9, 22.54, 22.6);
  line(bx1, 1.9, 23.2, 23.26);

  // ----- 파란 장애인 주차면 두 면 (3-1-2) -----
  {
    const [[x0, x1], [z0, z1]] = [BLUE.x, BLUE.z];
    const px = 200;
    const [W, H] = [Math.round((z1 - z0) * px), Math.round((x1 - x0) * px)];
    // 그림의 가로 = z, 아래쪽 = 보행로 쪽
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [W, H];
    const c = cv.getContext("2d")!;
    c.fillStyle = "#2E86D6";
    c.fillRect(0, 0, W, H);
    c.strokeStyle = c.fillStyle = WHITE;
    c.lineWidth = 12;
    const wheelchair = (x: number, y: number, s: number, lw: number) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.lineWidth = lw;
      c.lineCap = c.lineJoin = "round";
      c.beginPath();
      c.arc(-4, -46, 9, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(-4, -30);
      c.lineTo(0, 6);
      c.lineTo(28, 6);
      c.lineTo(42, 40);
      c.moveTo(-2, -12);
      c.lineTo(22, -12);
      c.stroke();
      c.beginPath();
      c.arc(2, 20, 32, -2.2, 0.5, true);
      c.stroke();
      c.restore();
    };
    const aisle = 62;
    const bay = W / 2;
    for (let k = 0; k < 2; k++) {
      const a = k * bay; // 면마다 현관 쪽이 아닌 자리에 주차, 옆에 빗금 통로
      c.strokeRect(a + 6, 6, bay - 12, H - 12);
      c.beginPath();
      c.moveTo(a + bay - aisle, 6);
      c.lineTo(a + bay - aisle, H - 6);
      for (let y = 20; y < H - 30; y += 78) {
        c.moveTo(a + bay - aisle, y + 60);
        c.lineTo(a + bay - 6, y);
      }
      c.stroke();
      wheelchair(a + (bay - aisle) / 2 - 4, H * 0.56, 1.15, 10);
      // 보행로 쪽 테두리에 걸친 작은 표시
      const m = a + (bay - aisle) / 2;
      c.fillStyle = "#2E86D6";
      c.fillRect(m - 34, H - 62, 68, 62);
      c.strokeStyle = c.fillStyle = WHITE;
      c.lineWidth = 6;
      c.strokeRect(m - 34, H - 62, 68, 60);
      wheelchair(m - 2, H - 32, 0.42, 9);
      c.lineWidth = 12;
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const g = sheet(x0, x1, z0, z1, 0.065, 0.4);
    const [p, uv] = [g.attributes.position, g.attributes.uv];
    // 보행로에서 벽 쪽을 볼 때 바로 보이게: 가로는 z가 줄어드는 쪽이 오른쪽
    for (let i = 0; i < p.count; i++) uv.setXY(i, (z1 - p.getZ(i)) / (z1 - z0), (x1 - p.getX(i)) / (x1 - x0));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    mesh.receiveShadow = true;
    ctx.scene.add(mesh);
    // 바퀴 멈춤턱과 벽 앞 표지
    for (let k = 0; k < 2; k++) {
      const mid = z1 - ((z1 - z0) / 2) * (k + 0.5) + 0.15;
      for (const o of [-0.25, 0.25]) {
        const y = ground(x0 + 0.24, mid + o) + 0.06;
        cube("#24272A", x0 + 0.24, y, mid + o, 0.1, 0.07, 0.34);
        for (const s of [-0.09, 0.09]) cube("#E9B32C", x0 + 0.295, y + 0.025, mid + o + s, 0.012, 0.025, 0.09);
      }
      const y = ground(x0, mid);
      cube("#A9AFB3", x0 - 0.02, y, mid, 0.035, 0.72, 0.035);
      cube("#1F5FC0", x0, y + 0.66, mid, 0.03, 0.3, 0.42);
      const f = frame([x0, mid + 0.21], [x0, mid - 0.21], [1, 0]);
      sign(f, "장애인 전용 주차구역", 0.21, y + 0.915, 0.02, 0.055, "#FFFFFF");
      sign(f, "P", 0.21, y + 0.79, 0.02, 0.17, "#FFFFFF");
      block(x0 - 0.06, x0 + 0.04, mid - 0.05, mid + 0.05);
    }
  }

  // ----- 보행로 옆 고깔 (3-1-1) -----
  for (const z of [20.75, 21.25, 21.75, 22.25]) {
    const x = bx1 + 0.24;
    const y = ground(x, z) + 0.04;
    cube("#D9482B", x, y, z, 0.17, 0.025, 0.17);
    for (const [r, h, up, hex] of [[0.065, 0.12, 0.02, "#E2532F"], [0.047, 0.07, 0.13, "#F2F2EE"], [0.036, 0.1, 0.2, "#E2532F"]] as [number, number, number, string][]) {
      const g = new THREE.CylinderGeometry(r * 0.72, r, h, 8);
      g.translate(x, y + up + h / 2, z);
      put(hex, g);
    }
    ctx.post(x, z, 0.2);
  }

  // ----- 맞은편 주차 줄과 찻길 사이 화단 -----
  {
    const [[ax, az], [bx, bz]] = [ROW.a, ROW.b];
    const len = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
    const [nx, nz] = [-dz, dx]; // 주차장 안쪽
    const yaw = Math.atan2(-nz, nx);
    const at = (s: number, o: number): Pt => [ax + dx * s + nx * o, az + dz * s + nz * o];
    const strip = (hex: string, s: number, o: number, w: number, h: number, d: number, lift: number) => {
      const [x, z] = at(s, o);
      turned(hex, x, ground(x, z) + lift, z, w, h, d, yaw);
    };
    const pitch = len / ROW.bays;
    for (let k = 0; k <= ROW.bays; k++) strip(WHITE, k * pitch, ROW.deep / 2, ROW.deep, 0.02, 0.05, 0.05);
    for (let k = 0; k < ROW.bays; k++) {
      strip("#B9B7B0", (k + 0.5) * pitch, -0.05, 0.1, 0.14, pitch + 0.01, 0);
      strip("#7E6A4C", (k + 0.5) * pitch, -0.27, 0.36, 0.09, pitch + 0.01, 0);
      for (const o of [0.25, 0.75]) {
        const [x, z] = at((k + o) * pitch, -0.27);
        bush(x, z, 0.2 + ((k * 3 + o * 4) % 3) * 0.02, k % 2 ? "#6B8A4C" : "#5F8A4C");
      }
    }
    const [p0, p1, p2, p3] = [at(0, 0), at(len, 0), at(len, -0.45), at(0, -0.45)];
    ctx.props.push([p0, p1, p2, p3]);
    const cars: (string | null)[] = ["#F2F3F4", "#F2F3F4", "#DADDE0", "#20232A", null, "#2B2E33", "#F2F3F4", null, "#5B6470"];
    cars.forEach((hex, k) => {
      if (!hex) return;
      const s = (k + 0.5) * pitch;
      const o = 0.1 + 0.75;
      strip(hex, s, o, 1.5, 0.24, 0.62, 0.15);
      strip("#33424C", s, o + 0.05, 0.86, 0.19, 0.55, 0.39);
      strip(hex, s, o + 0.05, 0.7, 0.035, 0.51, 0.575);
      for (const w of [-0.47, 0.47]) strip("#17191B", s, o + w, 0.24, 0.22, 0.65, 0.05);
      for (const e of [-0.22, 0.22]) {
        const [x, z] = at(s + e, o + 0.752);
        turned("#A8322C", x, ground(x, z) + 0.28, z, 0.02, 0.06, 0.12, yaw);
      }
      ctx.props.push([at(s - 0.32, 0.08), at(s + 0.32, 0.08), at(s + 0.32, 1.62), at(s - 0.32, 1.62)]);
    });
    // 들머리의 노랑·검정 기둥 (4179)
    for (const o of [0.35, 1.3]) {
      const [x, z] = at(-0.22, o);
      const y = ground(x, z);
      for (let i = 0; i < 4; i++) cube(i % 2 ? "#24272A" : "#E9B32C", x, y + i * 0.09, z, 0.07, 0.09, 0.07);
      ctx.post(x, z, 0.3);
    }
  }

  flush(null);

  // ----- 학군단 현관: 흰 기둥과 현수막, 나무 의자 (3-1-2) -----
  {
    const f = frame([-7.8, 26.9], [-6.2, 26.9], [0, -1]);
    const y = ground(-7, 26.5) + 0.24;
    const text = document.createElement("canvas");
    [text.width, text.height] = [280, 200];
    const c = text.getContext("2d")!;
    c.fillStyle = "#E3E7E4";
    c.fillRect(0, 0, 280, 200);
    c.fillStyle = "#D9BFC4";
    c.fillRect(150, 0, 130, 200);
    c.fillStyle = "#3F8A62";
    c.font = "800 56px 'KoddiUD OnGothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    c.fillText("ROTC", 14, 66);
    c.fillStyle = "#2B2E33";
    c.font = "800 21px 'KoddiUD OnGothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    c.fillText("그 자체가 스펙이다", 14, 104);
    const tex = new THREE.CanvasTexture(text);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const [x, z] = f.world(0.36, 0.085);
    mesh.position.set(x, y + 0.72, z);
    mesh.rotation.y = f.yaw;
    ctx.scene.add(mesh);
    box(f, "#A8603C", 0.36, y + 0.16, 0.16, 0.5, 0.04, 0.14);
    box(f, "#A8603C", 0.36, y + 0.22, 0.1, 0.5, 0.16, 0.03);
    for (const s of [-0.2, 0.2]) box(f, "#3A3D40", 0.36 + s, y, 0.16, 0.03, 0.16, 0.12);
    flush("maria");
  }
  ctx.label("학군단 앞 주차장 · 장애인 주차구역 2면", new THREE.Vector3(-4.6, ground(-4.6, 26) + 2.2, 26));
}
