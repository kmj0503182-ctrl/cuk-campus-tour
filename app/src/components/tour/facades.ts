// 현장 사진(2026-12-23)에 나온 건물의 외벽 무늬와 출입구·지붕·기둥 같은 특징.
// 사진에 없는 건물(밤비노관 등)은 일부러 문을 그리지 않았어요. 위치를 확인한 뒤 더해 주세요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BUILDINGS, type FacadeKind } from "../../lib/campus-data";
import { LIBRARY_DOOR, MICHAEL_DOOR, buildAccessDetails, type Platform, type Walkway } from "./access-details";
import { GROVE_FLOOR, GROVE_PINES, LOT, LOT_DRIVE, LOT_WALK, SIDE_DOOR_Y, SIDE_PATH, lotDriveY, sidePathY } from "./library-side";

type Pt = [number, number];
// 소나무 잎 덩어리 하나: 가운데, 반지름(가로·세로), 방향, 색, 같은 나무끼리 같은 번호
export type Needle = { at: [number, number, number]; r: number; ry: number; yaw: number; hex: string; tree: number };
type Pane = [number, number, number, number];

// 문 높이(칸). 캐릭터 키가 약 1.46칸이라 머리 위로 여유가 남게 잡았어요.
export const DOOR_H = 1.45;

// ---------- 외벽 무늬 한 칸(가로 1.5칸 × 한 층) ----------
const S = 256;

function bricks(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = "rgba(255,235,215,0.17)";
  for (let r = 0; r * 8 < S; r++) {
    c.fillRect(0, r * 8, S, 1.4);
    for (let k = 0; k < 11; k++) c.fillRect(k * 25.6 + (r % 2) * 12.8, r * 8, 1.4, 8);
  }
  c.fillStyle = "rgba(60,15,10,0.10)";
  for (let r = 0; r < 32; r++) c.fillRect(((r * 7) % 10) * 25.6 + (r % 2) * 12.8, r * 8, 25.6, 8);
  c.restore();
}

function joints(c: CanvasRenderingContext2D, dx: number, dy: number) {
  c.fillStyle = "rgba(70,65,60,0.16)";
  for (let y = 0; y < S; y += dy) c.fillRect(0, y, S, 1.6);
  for (let x = 0; x < S; x += dx) c.fillRect(x, 0, 1.6, S);
}

function pane(c: CanvasRenderingContext2D, [x, y, w, h]: Pane, glass: string, frame: string, cols: number, rows: number) {
  c.fillStyle = "rgba(0,0,0,0.22)";
  c.fillRect(x - 4, y - 5, w + 8, h + 8);
  c.fillStyle = glass;
  c.fillRect(x, y, w, h);
  c.fillStyle = "rgba(255,255,255,0.26)";
  c.fillRect(x, y, w, h * 0.3);
  c.fillStyle = frame;
  for (let k = 0; k <= cols; k++) c.fillRect(x + (w * k) / cols - 2, y, 4, h);
  for (let k = 0; k <= rows; k++) c.fillRect(x, y + (h * k) / rows - 2, w, 4);
}

// 사진을 보고 그린 무늬. 기존 무늬(grid·vertical)는 장면 쪽에서 그려요.
export function photoFacade(kind: FacadeKind, wall: string): { size: number; panes: Pane[]; draw: (c: CanvasRenderingContext2D) => void } | null {
  const fill = (c: CanvasRenderingContext2D) => {
    c.fillStyle = wall;
    c.fillRect(0, 0, S, S);
  };
  const sill = (c: CanvasRenderingContext2D, p: Pane) => {
    c.fillStyle = "rgba(255,240,225,0.6)";
    c.fillRect(p[0] - 5, p[1] + p[3] + 3, p[2] + 10, 5);
  };
  switch (kind) {
    case "ribbon": // 학생미래인재관: 벽돌 사이로 길게 이어지는 띠창
    case "ribbonDark": {
      // 마리아관: 짙은 띠창
      const dark = kind === "ribbonDark";
      const p: Pane = [0, 78, S, 92];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          bricks(c, 0, 0, S, S);
          pane(c, p, dark ? "#55636D" : "#9DB4C2", dark ? "#23282D" : "#4A5056", 4, 1);
          c.fillStyle = "rgba(0,0,0,0.3)";
          c.fillRect(0, 70, S, 7);
        },
      };
    }
    case "paired": {
      // 다솔관: 두 짝 창과 밝은 벽돌 줄
      const ps: Pane[] = [[26, 78, 88, 96], [142, 78, 88, 96]];
      return {
        size: S,
        panes: ps,
        draw: (c) => {
          fill(c);
          bricks(c, 0, 0, S, S);
          c.fillStyle = "rgba(236,190,150,0.75)";
          for (const y of [62, 192]) c.fillRect(0, y, S, 5);
          for (const p of ps) {
            pane(c, p, "#9FBAC8", "#3F464C", 2, 1);
            sill(c, p);
          }
        },
      };
    }
    case "small": {
      // 김수환관: 밝은 벽돌에 작은 창
      const p: Pane = [80, 84, 96, 84];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          bricks(c, 0, 0, S, S);
          c.fillStyle = "rgba(250,214,186,0.6)";
          for (const y of [30, 214]) c.fillRect(0, y, S, 5);
          pane(c, p, "#6F8797", "#3F464C", 2, 1);
          sill(c, p);
        },
      };
    }
    case "frame": {
      // 니콜스관: 흰 기둥·층판, 짙은 자주색 벽돌, 긴 창
      const p: Pane = [34, 44, S - 34, 96];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          c.fillStyle = "#74332F";
          c.fillRect(34, 140, S - 34, 92);
          bricks(c, 34, 140, S - 34, 92);
          pane(c, p, "#8FA8B2", "#E4E4DF", 3, 1);
          c.fillStyle = "rgba(0,0,0,0.14)";
          c.fillRect(30, 0, 4, S);
          c.fillRect(0, 232, S, 4);
        },
      };
    }
    case "stone": {
      // 중앙도서관: 회색 돌판에 두 짝 십자 창
      const ps: Pane[] = [[34, 74, 74, 100], [148, 74, 74, 100]];
      return {
        size: S,
        panes: ps,
        draw: (c) => {
          fill(c);
          joints(c, 64, 42.67);
          for (const p of ps) pane(c, p, "#8DA3AE", "#2E3439", 2, 2);
        },
      };
    }
    case "panel": {
      // 미카엘관: 연분홍 돌판에 세로로 나뉜 창
      const p: Pane = [78, 76, 100, 112];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          joints(c, 85.33, 51.2);
          pane(c, p, "#6E8A86", "#3B4746", 2, 1);
        },
      };
    }
    case "terracotta": {
      // 김수환관 탑: 주황 외장판, 흰 칸막이가 있는 긴 창
      const p: Pane = [14, 62, S - 28, 84];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          c.fillStyle = "rgba(90,30,10,0.22)";
          for (let y = 0; y < S; y += 21.33) c.fillRect(0, y, S, 1.8);
          pane(c, p, "#6F8791", "#D9DAD8", 4, 1);
          c.fillStyle = "#DDE0DF";
          c.fillRect(p[0], p[1] + p[3] - 30, p[2], 30);
          c.fillRect(0, p[1] - 4, 14, p[3] + 8);
        },
      };
    }
    case "dorm": {
      // 안드레아관: 발코니처럼 깊은 창과 좁은 창이 번갈아 나오는 벽돌
      const ps: Pane[] = [[26, 74, 104, 92], [182, 74, 40, 92]];
      return {
        size: S,
        panes: ps,
        draw: (c) => {
          fill(c);
          bricks(c, 0, 0, S, S);
          pane(c, ps[0], "#4E545A", "#33383D", 2, 1);
          c.fillStyle = "#A7B4BA";
          c.fillRect(30, 80, 40, 60);
          pane(c, ps[1], "#5C6A73", "#33383D", 1, 1);
        },
      };
    }
    case "curtain": {
      // 김수환관 동관: 창살이 촘촘한 유리벽
      const p: Pane = [0, 0, S, S];
      return {
        size: S,
        panes: [p],
        draw: (c) => {
          fill(c);
          pane(c, p, wall, "#C3CBCD", 4, 3);
          c.fillStyle = "rgba(255,255,255,0.14)";
          c.fillRect(64, 85, 64, 85);
          c.fillRect(192, 0, 64, 85);
          c.fillStyle = "rgba(20,40,45,0.18)";
          c.fillRect(0, 170, 64, 86);
          c.fillRect(128, 85, 64, 85);
        },
      };
    }
    case "plain":
      return {
        size: S,
        panes: [],
        draw: (c) => {
          fill(c);
          bricks(c, 0, 0, S, S);
        },
      };
    default:
      return null;
  }
}

// ---------- 건물 특징 ----------
export type FacadeContext = {
  scene: THREE.Scene;
  pickables: THREE.Object3D[];
  props: Pt[][];
  post: (x: number, z: number, r: number) => void; // 둥근 시설물: 캐릭터 가운데가 r 안으로 못 들어와요
  tree: (trunk: number, crownY: number, rx: number, ry: number) => number; // 나무에 다가갈 수 있는 거리
  polys: Record<string, Pt[]>;
  tops: Record<string, number>; // 건물 지붕 높이
  ground: (x: number, z: number) => number;
  floor: number;
  platforms: Platform[]; // 지면보다 조금 높은 바닥
  walkways: Walkway[]; // 경사로
  leafy: [number, number, number, number, number][]; // 낙엽수 잎 덩어리: 가운데 x·y·z, 반지름, 세로 반지름
  needles: Needle[]; // 소나무 잎 덩어리
  flats: { poly: Pt[]; y: number | ((x: number, z: number) => number); step?: boolean }[]; // 높이가 정해진 바닥
  label: (text: string, at: THREE.Vector3) => void;
  table: (x: number, z: number, yaw: number, lift: number, wood: string) => void; // 앉을 수 있는 4인용 탁자
};

type Frame = {
  len: number;
  u: (x: number, z: number) => number;
  world: (u: number, o: number) => Pt;
  m: THREE.Matrix4;
  yaw: number;
};

export function buildFacades(ctx: FacadeContext) {
  const { polys, tops, ground, floor: F } = ctx;
  let parts: THREE.BufferGeometry[] = [];
  let signs: THREE.Mesh[] = [];

  const put = (hex: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute("uv");
    if (m) flat.applyMatrix4(m);
    flat.computeVertexNormals();
    const col = new THREE.Color(hex);
    const n = flat.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    flat.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    parts.push(flat);
  };
  const flush = (id: string | null) => {
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    parts = [];
    const group = new THREE.Group();
    if (merged) {
      const mesh = new THREE.Mesh(
        merged,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: THREE.DoubleSide }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const s of signs) group.add(s);
    signs = [];
    ctx.scene.add(group);
    if (!id) return; // 건물이 아닌 시설
    if (id === "lot") {
      // 걸을 수 있는 바닥: 누르면 땅처럼 걸어가요
      group.traverse((o) => (o.userData.lot = true));
      ctx.pickables.push(group);
      return;
    }
    group.traverse((o) => {
      o.userData.buildingId = id;
    });
    ctx.pickables.push(group);
  };

  // 벽면 좌표: u = 밖에서 볼 때 왼쪽→오른쪽, y = 높이, o = 벽에서 밖으로
  const frame = (p: Pt, q: Pt, out: Pt): Frame => {
    let [a, b] = [p, q];
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    if (-dz * out[0] + dx * out[1] < 0) {
      [a, b] = [b, a];
      dx = -dx;
      dz = -dz;
    }
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dz, 0, dx));
    m.setPosition(a[0], 0, a[1]);
    return {
      len,
      m,
      yaw: Math.atan2(-dz, dx),
      u: (x, z) => (x - a[0]) * dx + (z - a[1]) * dz,
      world: (u, o) => [a[0] + dx * u - dz * o, a[1] + dz * u + dx * o],
    };
  };
  const box = (f: Frame, hex: string, u: number, y: number, o: number, w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(u, y + h / 2, o);
    put(hex, g, f.m);
  };
  const post = (f: Frame, hex: string, u: number, y: number, o: number, r: number, h: number, seg = 10) => {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    g.translate(u, y + h / 2, o);
    put(hex, g, f.m);
  };
  // 벽에 붙은 둥근 판(둥근 창·학교 마크 받침)
  const disc = (f: Frame, hex: string, u: number, y: number, o: number, r: number, d = 0.05) => {
    const g = new THREE.CylinderGeometry(r, r, d, 20);
    g.rotateX(Math.PI / 2);
    g.translate(u, y, o);
    put(hex, g, f.m);
  };
  // 평면(u, o) 모양을 위로 세운 기둥
  const prism = (f: Frame, hex: string, pts: Pt[], y0: number, y1: number) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u, o]) => new THREE.Vector2(u, -o))), { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0, 0);
    put(hex, g, f.m);
  };
  // 정면(u, y) 모양을 앞뒤로 두껍게
  const slab = (f: Frame, hex: string, pts: Pt[], o0: number, o1: number) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y))), { depth: o1 - o0, bevelEnabled: false });
    g.translate(0, 0, o0);
    put(hex, g, f.m);
  };
  const solid = (f: Frame, u0: number, u1: number, o0: number, o1: number) => {
    ctx.props.push([f.world(u0, o0), f.world(u1, o0), f.world(u1, o1), f.world(u0, o1)]);
  };

  // 유리 출입문: 창틀, 손잡이, 파란 안전 띠. 가운데 두 칸이 문
  const door = (f: Frame, u: number, y: number, o: number, w: number, bays = 4, metal = "#4A4F55", band: string | null = "#1F4E9E") => {
    const bw = w / bays;
    box(f, "#20262B", u, y, o + 0.01, w + 0.1, DOOR_H + 0.06, 0.03);
    for (let k = 0; k < bays; k++) {
      const c = u - w / 2 + bw * (k + 0.5);
      box(f, "#9CC3D2", c, y + 0.05, o + 0.035, bw - 0.07, DOOR_H - 0.38, 0.02);
      box(f, "#B5D3DD", c, y + DOOR_H - 0.28, o + 0.035, bw - 0.07, 0.22, 0.02);
      if (band) box(f, band, c, y + DOOR_H * 0.46, o + 0.05, bw - 0.07, 0.07, 0.015);
    }
    for (let k = 0; k <= bays; k++) box(f, metal, u - w / 2 + bw * k, y, o + 0.05, 0.06, DOOR_H, 0.07);
    box(f, metal, u, y + DOOR_H - 0.34, o + 0.05, w, 0.06, 0.07);
    box(f, metal, u, y + DOOR_H - 0.02, o + 0.05, w + 0.06, 0.07, 0.08);
    for (const s of [-1, 1]) box(f, "#E3E6E8", u + s * 0.07, y + DOOR_H * 0.33, o + 0.1, 0.03, DOOR_H * 0.27, 0.03);
  };
  // 유리벽: 창살 있는 큰 창
  const curtain = (f: Frame, u0: number, u1: number, y0: number, y1: number, o: number, cols: number, rows: number, glass: string[], metal: string) => {
    const w = (u1 - u0) / cols;
    const h = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) box(f, glass[(c * 5 + r * 3) % glass.length], u0 + w * (c + 0.5), y0 + h * r, o, w, h, 0.04);
    for (let c = 0; c <= cols; c++) box(f, metal, u0 + w * c, y0, o + 0.03, 0.05, y1 - y0, 0.05);
    for (let r = 0; r <= rows; r++) box(f, metal, (u0 + u1) / 2, y0 + h * r - 0.025, o + 0.03, u1 - u0, 0.05, 0.05);
  };
  const sign = (f: Frame, text: string, u: number, y: number, o: number, h: number, color: string) => {
    const c = document.createElement("canvas");
    const px = 96;
    const font = `800 ${px * 0.8}px 'KoddiUD OnGothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;
    const probe = c.getContext("2d")!;
    probe.font = font;
    c.width = Math.ceil(probe.measureText(text).width) + 24;
    c.height = px;
    const g = c.getContext("2d")!;
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.fillText(text, c.width / 2, px / 2 + 4);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry((h * c.width) / px, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.25 }));
    const [x, z] = f.world(u, o);
    mesh.position.set(x, y, z);
    mesh.rotation.y = f.yaw;
    signs.push(mesh);
  };

  // 윤곽을 d만큼 바깥으로 넓힌 모양
  const grow = (poly: Pt[], d: number): Pt[] => {
    let area = 0;
    poly.forEach(([x, z], i) => {
      const [nx, nz] = poly[(i + 1) % poly.length];
      area += x * nz - nx * z;
    });
    const s = area > 0 ? 1 : -1;
    const normal = (a: Pt, b: Pt): Pt => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l];
    };
    return poly.map((p, i) => {
      const n0 = normal(poly[(i + poly.length - 1) % poly.length], p);
      const n1 = normal(p, poly[(i + 1) % poly.length]);
      const k = d / Math.max(0.35, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
      return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k];
    });
  };
  // 두 윤곽을 잇는 띠(처마·경사 지붕)
  const skirt = (hex: string, a: Pt[], ya: number, b: Pt[], yb: number) => {
    const arr: number[] = [];
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      const v = [[p[0], ya, p[1]], [a[j][0], ya, a[j][1]], [b[j][0], yb, b[j][1]], [b[i][0], yb, b[i][1]]];
      for (const k of [0, 1, 2, 0, 2, 3]) arr.push(...v[k]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    put(hex, g);
  };
  // 지도 좌표 모양을 y0~y1로 세운 판
  const plate = (hex: string, poly: Pt[], y0: number, y1: number) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0, 0);
    put(hex, g);
  };
  const cube = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    put(hex, g);
  };
  // 겹친 꼭짓점(처음=끝)을 뺀 윤곽
  const ring = (id: string) => {
    const p = polys[id];
    const last = p[p.length - 1];
    return p[0][0] === last[0] && p[0][1] === last[1] ? p.slice(0, -1) : p;
  };
  // 다솔관 중정 (사진 "다솔관 중정"): 풀밭 사이로 휘어지는 보도블록 길, 둥글게 다듬은 관목, 소나무, 낮은 등.
  // 바닥은 메인 입구(2층) 문 앞과 같은 높이예요(사용자 확인, 2026-12-29). 길 모양과 나무 자리는 어림이에요.
  const dasolCourt = (top: number) => {
    const b = BUILDINGS.find((v) => v.id === "dasol");
    if (!b?.court) return;
    const y = ground(-13.2, -15.9) + 0.36;
    plate("#7FA65A", b.court, y - 0.1, y + 0.03);
    const at = (pts: Pt[]) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const band = (hex: string, c: THREE.CatmullRomCurve3, w: number, lift: number) => {
      const [l, r]: [Pt[], Pt[]] = [[], []];
      for (let i = 0; i <= 28; i++) {
        const p = c.getPoint(i / 28);
        const t = c.getTangent(i / 28);
        l.push([p.x - t.z * w, p.z + t.x * w]);
        r.push([p.x + t.z * w, p.z - t.x * w]);
      }
      plate(hex, [...l, ...r.reverse()], y, y + lift);
    };
    const round = (hex: string, x: number, z: number, r: number, lift: number) => {
      const g = new THREE.CylinderGeometry(r, r, lift, 24);
      g.translate(x, y + lift / 2, z);
      put(hex, g);
    };
    const path = at([[-24.7, -23.4], [-25.5, -25.2], [-24.2, -27.2], [-24.6, -29], [-25.6, -31], [-24.7, -33.4]]);
    band("#8F8C86", path, 0.78, 0.05);
    round("#8F8C86", -24.5, -28.4, 1.75, 0.05);
    band("#B79A90", path, 0.66, 0.07);
    round("#B79A90", -24.5, -28.4, 1.62, 0.07);
    band("#9A9791", path, 0.4, 0.09);
    round("#9A9791", -24.5, -28.4, 1.3, 0.09);
    const ball = (hex: string, x: number, h: number, z: number, r: number, sy: number) => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      g.scale(1, sy, 1);
      g.translate(x, y + h, z);
      put(hex, g);
    };
    const shrubs: [number, number, number][] = [
      [-28.1, -24, 0.62], [-27.3, -24.9, 0.7], [-28, -26.1, 0.75], [-27.2, -27.4, 0.66], [-28.1, -28.7, 0.7], [-27.4, -30.2, 0.72], [-27.6, -31.6, 0.6],
      [-21.2, -23.9, 0.62], [-22.6, -24.3, 0.66], [-21.4, -25.6, 0.74], [-22, -27, 0.6], [-21.2, -28.4, 0.72], [-21.9, -30, 0.68], [-21.3, -31.7, 0.74], [-22.8, -32.7, 0.62], [-26.6, -33.2, 0.55],
    ];
    shrubs.forEach(([x, z, r], i) => ball(["#6F9A45", "#5E8A3F", "#7DA84E"][i % 3], x, r * 0.42, z, r, 0.75));
    const pines: [number, number, number][] = [[-27.8, -25.1, 1], [-27.9, -29.6, 1.1], [-26.7, -32.4, 0.9], [-21.3, -24.7, 0.95], [-22.1, -28.1, 0.8], [-21.2, -30.6, 1.1], [-23.1, -32.2, 0.75]];
    pines.forEach(([x, z, s], i) => {
      const h = 2.3 * s;
      const lean = (i % 2 ? 1 : -1) * 0.12;
      const trunk = new THREE.CylinderGeometry(0.06 * s, 0.11 * s, h, 7);
      trunk.translate(0, h / 2, 0);
      trunk.rotateZ(lean);
      trunk.translate(x, y, z);
      put("#7A4E3A", trunk);
      const dx = -Math.sin(lean) * h;
      for (const [ox, oy, oz, r] of [[0, 1, 0, 0.72], [0.5, 0.8, 0.2, 0.52], [-0.45, 0.86, -0.25, 0.55]]) ctx.needles.push({ at: [x + dx * oy + ox * s, y + h * oy, z + oz * s], r: r * s, ry: r * s * 0.5, yaw: i + ox, hex: i % 2 ? "#4F7A4A" : "#5A8550", tree: 1100 + i });
    });
    for (const [x, z] of [[-26.2, -26.2], [-22.9, -26.4], [-26.3, -29.8], [-23.4, -31]] as Pt[]) {
      cube("#3B3F42", x, y, z, 0.1, 0.36, 0.1);
      cube("#E9E4D2", x, y + 0.36, z, 0.09, 0.08, 0.09);
      cube("#2E3133", x, y + 0.44, z, 0.11, 0.04, 0.11);
    }
    // 벽을 타고 내려오는 은색 홈통
    for (const [x, z] of [[-28.87, -26.6], [-28.87, -30.6], [-20.5, -25.4], [-20.45, -31.2]] as Pt[]) cube("#C3C8CC", x, y, z, 0.1, top - y - 0.2, 0.1);
  };
  const g0 = (f: Frame, u: number, o = 0.5) => ground(...f.world(u, o));

  // ===== 중앙도서관 (3983·3984·3990·3991) =====
  if (polys.library) {
    const p = ring("library");
    const top = tops.library;
    // 초록 처마 지붕과 나무 서까래
    const eave = grow(p, 1.35);
    skirt("#A9714A", grow(p, 0.05), top - 0.04, eave, top + 0.12);
    skirt("#5F8A79", eave, top + 0.12, eave, top + 0.3);
    skirt("#6D9A88", eave, top + 0.3, grow(p, -0.5), top + 1.05);
    skirt("#557B6C", grow(p, -0.5), top + 1.05, grow(p, -0.5), top - 0.05);
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const f = frame(a, b, [mid[0] - 32.8, mid[1] + 47]);
      const n = Math.round(f.len / 1.45);
      for (let k = 0; k <= n; k++) box(f, "#8A5836", (f.len * k) / n, top - 0.2, 0.62, 0.13, 0.17, 1.2);
      // 처마 밑 띠창
      box(f, "#46535B", f.len / 2, top - 0.92, 0.02, f.len - 0.5, 0.58, 0.06);
      for (let k = 0; k <= n * 2; k++) box(f, k % 4 ? "#8E979C" : "#C9C9C6", 0.25 + ((f.len - 0.5) * k) / (n * 2), top - 0.92, 0.05, k % 4 ? 0.05 : 0.28, 0.58, 0.06);
    });
    // 정면: 가운데 유리벽, 반원 차양, 출입문, 1층 큰 창
    const f = frame(p[1], p[2], [0, 1]);
    const u = f.u(LIBRARY_DOOR.x, -40);
    const y = g0(f, u) + LIBRARY_DOOR.lift;
    box(f, "#DAD8D4", u, y - 0.7, 0.05, 6, 5.2 + 0.7, 0.2);
    curtain(f, u - 2.6, u + 2.6, y + 2.75, y + 5, 0.17, 8, 5, ["#5E8583", "#6E9693", "#557A7A", "#7DA39E"], "#3C4A4C");
    door(f, u, y, 0.17, 2.51, 4, "#8A7A58", "#1F4E9E");
    const hy = DOOR_H + 0.45; // 둥근 차양 밑 높이
    box(f, "#CFC9BC", u - 1.95, y, 0.3, 0.42, hy, 0.4);
    box(f, "#CFC9BC", u + 1.95, y, 0.3, 0.42, hy, 0.4);
    for (const s of [-1.95, 1.95]) solid(f, u + s - 0.21, u + s + 0.21, 0.1, 0.44); // 문 앞 바닥에서 경사로로 돌아 나갈 틈을 남겨요
    const hood: Pt[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI;
      hood.push([u + Math.cos(a) * 2.5, 0.15 + Math.sin(a) * 0.95]);
    }
    prism(f, "#7C878C", hood, y + hy, y + hy + 0.28);
    prism(f, "#B9C4C8", hood.map(([a, o]) => [u + (a - u) * 0.94, o * 0.9] as Pt), y + hy + 0.28, y + hy + 0.34);
    sign(f, "중앙도서관", u, y + hy + 0.14, 1.12, 0.26, "#F3EFE2");
    for (const s of [-1, 1])
      for (const k of [0, 1]) {
        const c = u + s * (4.3 + k * 2.3);
        if (c < 0.9 || c > f.len - 0.9) continue;
        box(f, "#D9D6D2", c, g0(f, c) - 0.3, 0.01, 2.32, 2.3, 0.03);
        curtain(f, c - 0.85, c + 0.85, g0(f, c) + 0.45, g0(f, c) + 1.75, 0.03, 4, 3, ["#7F949D", "#93A8B0"], "#24292D");
      }
    // 뒤쪽 1층 출입구(경사로 끝): 거친 돌 벽, 큰 격자창, 둥근 돌출부와 나무 차양
    const r = frame(p[2], p[3], [-1, 0]);
    const uy = r.u(24, -46.8);
    const dy = ground(23.4, -46.8);
    const zs: Pt[] = [[-54.6, -49.1], [-44.6, -41.3]];
    for (const [z0, z1] of zs) {
      const [a, b] = [r.u(24, z0), r.u(24, z1)].sort((m, n) => m - n);
      const by = Math.min(g0(r, a), g0(r, b)) - 0.3;
      box(r, "#C9BFAC", (a + b) / 2, by, 0.04, b - a, dy + 1.35 - by, 0.12);
      for (let k = 0; k < 7; k++) box(r, "#A89D8A", (a + b) / 2, dy - 0.45 + k * 0.28, 0.105, b - a, 0.03, 0.01);
      box(r, "#D9D6D2", (a + b) / 2, dy + 1.35, 0.01, b - a, 1.75, 0.03);
      const n = Math.max(1, Math.floor((b - a) / 1.7));
      for (let k = 0; k < n; k++) {
        const c = a + ((b - a) * (k + 0.5)) / n;
        box(r, "#4C565C", c, dy + 0.35, 0.11, 0.7, 0.62, 0.02);
        for (let j = 0; j < 6; j++) box(r, "#E1E1DC", c - 0.3 + j * 0.12, dy + 0.33, 0.14, 0.02, 0.66, 0.02);
        curtain(r, c - 0.68, c + 0.68, dy + 1.6, dy + 2.95, 0.03, 3, 3, ["#8AA0A8", "#A2B5BB"], "#23292D");
      }
    }
    door(r, uy, dy, 0.04, 1.65, 4, "#4A4F55");
    const bay: Pt[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI;
      bay.push([uy + Math.cos(a) * 1.75, Math.sin(a) * 0.8]);
    }
    prism(r, "#9A5B34", bay, dy + 2.28, dy + 2.36);
    prism(r, "#D8D2C4", bay, dy + 2.36, dy + 2.72);
    const inner = bay.map(([a, o]) => [uy + (a - uy) * 0.9, o * 0.85] as Pt);
    prism(r, "#6E8E92", inner, dy + 2.72, dy + 3.5);
    for (const [a, o] of inner.filter((_, k) => k % 2 === 0)) box(r, "#2A3034", a, dy + 2.72, o, 0.05, 0.78, 0.05);
    prism(r, "#D8D2C4", bay, dy + 3.5, dy + 3.72);
    flush("library");
  }

  // ===== 미카엘관 (3988·3989): 기둥 회랑 위로 나온 꼭대기 층 =====
  if (polys.michael) {
    const p = ring("michael");
    const top = tops.michael;
    const f = frame(p[2], p[3], [0, 1]);
    const u = f.u(MICHAEL_DOOR.x, -42.3);
    const y = g0(f, u) + MICHAEL_DOOR.lift;
    const under = top - F * 1.05;
    box(f, "#E3DBD5", f.len / 2, under, 0.6, f.len + 0.1, F * 1.05 + 0.14, 1.25);
    box(f, "#C9BFB8", f.len / 2, under - 0.05, 0.6, f.len, 0.06, 1.2);
    curtain(f, 0.5, f.len - 0.5, under + 0.42, under + 0.95, 1.22, 12, 1, ["#6F8C8B", "#84A09D"], "#D9D1CB");
    for (let k = 0; k <= 6; k++) {
      const c = 0.3 + ((f.len - 0.6) * k) / 6;
      if (Math.abs(c - u) < 0.75) continue;
      const gy = ground(...f.world(c, 0.95));
      box(f, "#E9E2DC", c, gy - 0.2, 0.95, 0.42, under - gy + 0.2, 0.42);
      solid(f, c - 0.21, c + 0.21, 0.74, 1.16);
    }
    box(f, "#2F3C3D", u, y, 0.03, 3.6, 2.7, 0.05);
    door(f, u, y, 0.06, 2.04, 4, "#5B6668");
    flush("michael");
  }
  if (polys["michael-lab"]) {
    const p = ring("michael-lab");
    const top = tops["michael-lab"];
    // 꼭대기의 틀 모양 지붕
    const inner = grow(p, -1.2);
    inner.forEach(([x, z]) => {
      const g = new THREE.BoxGeometry(0.35, 1.1, 0.35);
      g.translate(x, top + 0.55, z);
      put("#E3DBD5", g);
    });
    const edge = grow(p, -0.6);
    const hole = grow(p, -2);
    skirt("#EFE8E2", edge, top + 1.1, edge, top + 1.4);
    skirt("#EFE8E2", edge, top + 1.4, hole, top + 1.4);
    skirt("#CFC6BF", edge, top + 1.1, hole, top + 1.1);
    skirt("#EFE8E2", hole, top + 1.1, hole, top + 1.4);
    // 정면 세로 유리
    const f = frame(p[0], p[1], [0, 1]);
    curtain(f, 1.2, 4.4, top - F * 5, top - 0.35, 0.03, 4, 10, ["#6F8C8B", "#84A09D", "#5F7C7C"], "#D9D1CB");
    flush("michael-lab");
  }

  // ===== 다솔관 (3999·4004) =====
  if (polys.dasol) {
    const top = tops.dasol;
    const brick = "#B4694E";
    const light = "#D9A07C";
    // 메인 입구: 모서리에서 앞으로 나온 벽, 학교 마크, 둥근 기둥, 돌계단
    const k = Math.SQRT1_2;
    const c: Pt = [-14.14, -16.79];
    const f = frame([c[0] - k * 2.4, c[1] + k * 2.4], [c[0] + k * 2.4, c[1] - k * 2.4], [1, 1]);
    const u = f.len / 2;
    const g = ground(-13.2, -15.9);
    const y = g + 0.36; // 돌계단 다섯 단 위 (사진 4156)
    const plan = (s: number, o: number): Pt[] => [[u - 2.7 * s, -1.6], [u - 1.7 * s, o], [u + 1.7 * s, o], [u + 2.7 * s, -1.6]];
    const b0 = g + 2.5;
    const b1 = g + 5.2;
    prism(f, brick, plan(1, 1), b0, b1);
    prism(f, "#3A3432", plan(0.95, 0.6), b1, b1 + 0.5);
    prism(f, brick, plan(1, 1), b1 + 0.5, top + 0.55);
    for (const s of [b0 + 0.2, b0 + 0.9, b0 + 1.35, b0 + 1.8, b1 - 0.2, b1 + 0.62, top - 0.35, top + 0.4]) prism(f, light, plan(1.004, 1.015), s, s + 0.05);
    disc(f, light, u, b0 + 1.6, 1.02, 0.74);
    disc(f, "#EDEAE2", u, b0 + 1.6, 1.05, 0.62);
    const mark = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.68),
      new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load("/assets/cuk-emblem.png"), transparent: true }),
    );
    (mark.material.map as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    const [mx, mz] = f.world(u, 1.09);
    mark.position.set(mx, b0 + 1.6, mz);
    mark.rotation.y = f.yaw;
    signs.push(mark);
    sign(f, "9 다솔관", u, b0 + 0.56, 1.05, 0.46, "#F1ECE0");
    for (let j = -2; j <= 2; j++) box(f, "#5B6B74", u + j * 0.36, top - 0.95, 1.01, 0.12, 0.62, 0.03);
    box(f, "#8A4B38", u, g - 0.3, -0.75, 3.7, 2.85, 1.6);
    solid(f, u - 1.85, u + 1.85, -1.55, 0.05);
    door(f, u, y + 0.02, 0.08, 1.72, 4, "#6E7579");
    for (const s of [-1, 1]) {
      post(f, "#D5D3CD", u + s * 1.85, g - 0.1, 0.75, 0.2, 2.62, 14);
      solid(f, u + s * 1.85 - 0.18, u + s * 1.85 + 0.18, 0.57, 0.93);
    }
    // 문 앞 참과 돌계단, 이름을 단 벽돌 옆벽
    const strip = (a: number, b: number, o0: number, o1: number, lift: number, step: boolean) => {
      ctx.platforms.push({ poly: [f.world(a, o0), f.world(b, o0), f.world(b, o1), f.world(a, o1)], lift, step });
      box(f, step ? "#B7B5AE" : "#A9A79F", (a + b) / 2, g - 0.4, (o0 + o1) / 2, b - a, 0.4 + lift, o1 - o0);
    };
    const [s0, s1] = [u - 1.55, u + 0.85];
    strip(s0, s1, 0.02, 0.62, 0.36, false);
    for (let j = 0; j < 4; j++) strip(s0, s1, 0.62 + j * 0.2, 0.82 + j * 0.2, 0.288 - j * 0.072, true);
    for (const [a, b] of [[u - 1.8, s0], [s1, u + 1.1]] as Pt[]) {
      box(f, "#9C4F3C", (a + b) / 2, g - 0.3, 0.7, b - a, 0.82, 1.36);
      box(f, "#C9C6BE", (a + b) / 2, g + 0.52, 0.7, b - a + 0.05, 0.06, 1.42);
      solid(f, a, b, 0.02, 1.38);
    }
    // 이름과 파란 주차금지 판은 길을 좁히지 않게 벽 쪽에 붙여요
    sign(f, "다솔관", u - 2.35, g + 1.1, 0.12, 0.3, "#D9B45A");
    for (const [x, t] of [[-17.3, "주차"], [-16.85, "금지"]] as [number, string][]) {
      const b = frame([x - 0.17, -15.95], [x + 0.17, -15.95], [0, 1]);
      box(b, "#2A5BC4", 0.17, ground(x, -15.95), 0, 0.34, 0.8, 0.06);
      sign(b, t, 0.17, ground(x, -15.95) + 0.55, 0.04, 0.17, "#FFFFFF");
      solid(b, 0, 0.34, -0.05, 0.05);
    }
    ctx.label("다솔관 2층 출입구 · 돌계단", new THREE.Vector3(...([f.world(u, 1.2)[0], g + 2.1, f.world(u, 1.2)[1]] as [number, number, number])));
    // 옆면 위쪽 글자(사진 4004 왼쪽)
    const p = ring("dasol");
    const side = frame(p[32], p[37], [0, 1]);
    [..."가톨릭대학교"].forEach((ch, i) => sign(side, ch, side.len * 0.12 + i * 1.5, top - 0.28, 0.24, 0.8, "#F1ECE0"));
    // 뒤쪽(언덕 위) 입구: 원통 탑, 이름 달린 차양, 둥근 창
    const [tx, tz, tr] = [-15.75, -36, 2.35];
    const ty = ground(-12.8, -35.5) - 0.6;
    const cyl = (hex: string, r: number, y0: number, y1: number) => {
      const g = new THREE.CylinderGeometry(r, r, y1 - y0, 24);
      g.translate(tx, (y0 + y1) / 2, tz);
      put(hex, g);
    };
    cyl(brick, tr, ty, top + 1.1);
    cyl("#8E5140", tr + 0.05, top + 1.1, top + 1.22);
    for (let j = 1; j < 13; j++) cyl(light, tr + 0.015, ty + j * 0.6, ty + j * 0.6 + 0.04);
    for (const [a, list] of [[0.15, [0.35, -2.6]], [-0.75, [0.35]]] as [number, number[]][]) {
      const w = frame([tx + Math.cos(a) * tr + Math.sin(a), tz + Math.sin(a) * tr - Math.cos(a)], [tx + Math.cos(a) * tr - Math.sin(a), tz + Math.sin(a) * tr + Math.cos(a)], [Math.cos(a), Math.sin(a)]);
      for (const h of list) {
        disc(w, light, 1, top + h, 0.01, 0.42);
        disc(w, "#4F6872", 1, top + h, 0.03, 0.32);
      }
    }
    ctx.props.push(Array.from({ length: 10 }, (_, j) => [tx + Math.cos((j / 10) * Math.PI * 2) * tr, tz + Math.sin((j / 10) * Math.PI * 2) * tr] as Pt));
    const r = frame([-14.13, -33.7], [-14.13, -24], [1, 0]);
    const ru = r.u(-14.13, -32);
    const ry = ground(-13.3, -32);
    door(r, ru, ry, 0.03, 1.41, 3, "#6E7579");
    disc(r, light, ru, ry + 2.72, 0.03, 0.5);
    disc(r, "#3E4A50", ru, ry + 2.72, 0.05, 0.4);
    for (let j = 0; j < 4; j++) {
      const a = (j / 4) * Math.PI;
      const g = new THREE.BoxGeometry(0.8, 0.05, 0.03);
      g.rotateZ(a);
      g.translate(ru, ry + 2.72, 0.09);
      put(light, g, r.m);
    }
    box(r, brick, ru, ry + 3.4, 0.4, 2.3, 0.72, 0.85);
    box(r, "#4B5A57", ru, ry + 3.36, 0.4, 2.2, 0.05, 0.8);
    box(r, light, ru, ry + 4.08, 0.4, 2.34, 0.06, 0.88);
    sign(r, "9 다솔관", ru, ry + 3.76, 0.85, 0.44, "#F1ECE0");
    // 벽을 타는 은색 배기관
    for (const z of [-29.6, -26.4]) box(r, "#C9CED2", r.u(-14.13, z), ry + 0.8, 0.12, 0.16, top - ry - 0.4, 0.16);
    dasolCourt(top);
    flush("dasol");
  }

  // ===== 학생미래인재관 (4005~4009, 4011) =====
  if (polys.sophie) {
    const p = ring("sophie");
    const top = tops.sophie;
    const brick = "#A54733";
    // 다솔관 쪽 뾰족탑
    const f = frame([-10.6, -16.7], [-9.2, -16.3], [-0.3, 1]);
    const y = ground(-9.8, -15.8) - 0.3;
    const H = top + 2.5;
    slab(f, brick, [[-0.6, y], [1.5, y], [1.5, top + 0.6], [0.45, H], [-0.6, top + 0.6]], -1.7, 0.3);
    slab(f, "#2C2F33", [[0.12, y + 1.4], [0.78, y + 1.4], [0.78, top + 0.55], [0.45, top + 1.35], [0.12, top + 0.55]], 0.3, 0.34);
    for (let k = 0; k < 9; k++) box(f, "#8E9AA0", 0.45, y + 1.7 + k * 0.42, 0.35, 0.66, 0.04, 0.03);
    solid(f, -0.6, 1.5, -1.7, 0.3);
    // 탑 옆 밝은 유리 계단실
    const g1 = frame(p[12], p[13], [-1, 1]);
    curtain(g1, 0.5, 1.7, g0(g1, 1) + 0.3, top - 0.2, 0.05, 2, 9, ["#D3DCE0", "#B9C8CF", "#E5EAEC"], "#5A6268");
    // 1층 유리벽(다솜길 쪽 두 면). 대각선 벽(9~10)은 아래에서 문과 함께 만들어요
    for (const [i, j, a, b] of [[11, 12, 0.6, 5.7]] as [number, number, number, number][]) {
      const w = frame(p[i], p[j], [0, 1]);
      const e = Math.min(b, w.len - 0.2);
      const by = Math.min(g0(w, a), g0(w, e));
      curtain(w, a, e, by + 0.12, by + 1.12, 0.03, Math.max(2, Math.round((e - a) / 0.65)), 2, ["#4E5E67", "#5E7079", "#43525A"], "#23282C");
      box(w, brick, (a + e) / 2, by + 1.12, 0.06, e - a, 0.2, 0.12);
    }
    // 정문 (4278·4279·4281): 벽돌 계단을 다 올라오면 정면에 이름이 보이게, 남서쪽 모서리에서 계단과 마주 봐요.
    // 왼쪽 벽돌 탑과 세로 유리창, 위층이 튀어나온 처마와 그 아래 뾰족한 유리창, 기둥 두 개로 받친 차양
    {
      const w = frame(p[6], p[7], [0, 1]);
      const uc = 0.55;
      const gy = Math.max(...[-1, 0, 1].map((k) => ground(...w.world(uc + k, 0.6))));
      const L = 0.14; // 낮은 돌계단 두 단 위
      const dy = gy + L;
      const F0 = 1.15; // 튀어나온 앞면
      const cap = top + 0.9;
      const glass = ["#4E5E67", "#6B7E87", "#5E7079"];
      // 왼쪽 벽돌 탑
      slab(w, brick, [[-2.75, gy - 0.4], [-1.3, gy - 0.4], [-1.3, cap + 0.3], [-2.75, cap + 0.7]], -1.7, F0 + 0.1);
      curtain(w, -2.3, -1.75, gy + 0.5, cap, F0 + 0.12, 2, 11, glass, "#8B5A4A");
      solid(w, -2.75, -1.3, -1.7, F0 + 0.1);
      // 위층: 앞으로 나온 벽돌 띠와 어두운 처마 밑면
      const eave = top - 0.45;
      box(w, brick, 0.7, eave, (F0 - 0.3) / 2, 4, cap - eave, F0 + 0.3);
      box(w, "#4C4E50", 0.7, eave - 0.05, (F0 - 0.3) / 2, 3.98, 0.05, F0 + 0.28);
      box(w, "#5A5651", 0.7, cap, (F0 - 0.3) / 2, 4.08, 0.08, F0 + 0.38);
      // 차양 위 움푹한 벽, 뾰족하게 나온 유리창과 오른쪽 띠창
      const c0 = dy + DOOR_H + 0.12;
      const c1 = c0 + 0.62;
      box(w, brick, 0.7, gy - 0.3, 0.02, 4, eave - gy + 0.3, 0.08);
      prism(w, "#5E7079", [[uc - 0.8, 0], [uc, 0.85], [uc + 0.8, 0]], c1, eave);
      for (const s of [-1, 1]) {
        const g = frame(w.world(uc + s * 0.8, 0), w.world(uc, 0.85), [w.world(uc + s, 1)[0] - w.world(uc, 0)[0], w.world(uc + s, 1)[1] - w.world(uc, 0)[1]]);
        curtain(g, 0, g.len, c1, eave, 0.02, 2, 3, ["#8497A0", "#A9B7BD", "#6B7E87"], "#7E3B2E");
      }
      curtain(w, uc + 1, uc + 1.95, eave - 0.45, eave - 0.05, 0.08, 3, 1, glass, "#23282C");
      // 차양: 모서리를 비스듬히 자른 벽돌 띠, 짙은 윗선, 밑면
      const canopy = (d: number): Pt[] => [[uc - 1.85 - d, 0], [uc - 1.85 - d, 0.7], [uc - 1.35 - d / 2, 1.3 + d], [uc + 1.35 + d / 2, 1.3 + d], [uc + 1.85 + d, 0.7], [uc + 1.85 + d, 0]];
      prism(w, "#B4543C", canopy(0), c0, c1);
      prism(w, "#4A4A48", canopy(0.03), c1, c1 + 0.06);
      prism(w, "#8A6A3E", canopy(-0.05), c0 - 0.04, c0);
      sign(w, "학생미래인재관", uc, (c0 + c1) / 2, 1.33, 0.44, "#FFFFFF");
      door(w, uc, dy, 0.06, 1.72, 4, "#3B4247");
      for (const s of [-1, 1]) {
        box(w, "#CDB9A6", uc + s * 1.22, gy - 0.2, 1.12, 0.22, c0 - gy + 0.18, 0.22);
        solid(w, uc + s * 1.22 - 0.06, uc + s * 1.22 + 0.06, 1.1, 1.2);
      }
      // 문 앞 참과 낮은 돌계단
      const strip = (a: number, b: number, o0: number, o1: number, lift: number, step: boolean) => {
        ctx.platforms.push({ poly: [w.world(a, o0), w.world(b, o0), w.world(b, o1), w.world(a, o1)], lift, step });
        box(w, step ? "#A9A8A2" : "#B9B7B0", (a + b) / 2, gy - 0.4, (o0 + o1) / 2, b - a, 0.4 + lift, o1 - o0);
      };
      strip(-1.3, 2.4, 0, 1.25, L, false);
      strip(-1.3, 2.4, 1.25, 1.45, L / 2, true);
      // 계단 오른쪽, 벽을 따라 놓인 경사로와 스테인리스 난간 (4281)
      const [r0, r1, ro, rh] = [2.4, 3.7, 0.74, 0.46];
      ctx.walkways.push({ pts: [w.world(r1, ro), w.world(r0, ro)], half: rh, lift: 0.02, liftTo: L });
      const n = 8;
      for (let k = 0; k < n; k++) {
        const u = r1 - ((r1 - r0) * (k + 0.5)) / n;
        box(w, "#C9C8C2", u, gy - 0.4, ro, (r1 - r0) / n + 0.005, 0.42 + (L - 0.02) * ((k + 0.5) / n), rh * 2);
      }
      for (const o of [ro - rh - 0.03, ro + rh + 0.03]) {
        for (let k = 0; k <= 4; k++) box(w, "#C8CDD0", r0 + 0.05 + ((r1 - r0 - 0.05) * k) / 4, gy - 0.1, o, 0.035, 0.72, 0.035);
        for (const h of [0.34, 0.6]) box(w, "#D5D9DB", (r0 + r1) / 2, gy + h, o, r1 - r0, 0.035, 0.035);
        if (o > ro) solid(w, r0, r1, o - 0.02, o + 0.02); // 안쪽 난간은 벽에 붙어 있어 따로 막지 않아요
      }
      const [lx, lz] = w.world(uc, 1.5);
      ctx.label("학생미래인재관 정문 · 낮은 계단 오른쪽에 경사로", new THREE.Vector3(lx, gy + 3.4, lz));
    }
    // 입구 A: 붉은 바깥 계단 옆 오목한 벽. 왼쪽은 짙은 유리문, 나머지는 바닥까지 내려온 유리벽 (4006·4007)
    {
      const a = frame(p[9], p[10], [-1, 1]);
      const ay = g0(a, a.len / 2);
      box(a, "#3A302B", a.len / 2, ay - 0.1, 0.02, a.len - 0.5, DOOR_H + 0.4, 0.06);
      curtain(a, 1.8, a.len - 0.95, ay + 0.02, ay + DOOR_H + 0.15, 0.06, 2, 3, ["#4E5E67", "#5E7079", "#43525A"], "#23282C");
      door(a, 1.1, ay, 0.06, 1.1, 2, "#3B4247");
      box(a, brick, a.len / 2, ay + DOOR_H + 0.2, 0.3, a.len - 0.3, 0.3, 0.6);
      ctx.label("학생미래인재관 출입구 · 바깥 계단 옆 유리문", new THREE.Vector3(...([a.world(1.1, 0.8)[0], ay + 2.7, a.world(1.1, 0.8)[1]] as [number, number, number])));
      // 서쪽 동 모서리의 붉은 바깥 계단: 벽을 따라 위층 테라스로. 위는 보이기만 해요
      const s = frame(p[11], p[12], [0, 1]);
      const sy = g0(s, s.len - 1);
      for (let k = 0; k < 10; k++) box(s, k % 2 ? "#A9503B" : "#9C4733", s.len - 0.25 - k * 0.26, sy - 0.2, 0.5, 0.27, 0.32 + k * 0.125, 0.9);
      box(s, "#9C4733", s.len - 3.2, sy - 0.2, 0.5, 0.9, 1.6, 0.9);
      for (const h of [0.35, 0.6]) {
        const g = new THREE.BoxGeometry(Math.hypot(2.6, 1.25), 0.045, 0.045);
        g.rotateZ(-Math.atan2(1.25, 2.6));
        g.translate(s.len - 0.12 - 1.3, sy + 0.12 + 0.56 + h, 0.92);
        put("#ECEAE4", g, s.m);
      }
      for (let k = 0; k < 10; k += 3) box(s, "#ECEAE4", s.len - 0.25 - k * 0.26, sy + 0.1 + k * 0.125, 0.92, 0.045, 0.62, 0.045);
      solid(s, s.len - 3.7, s.len - 0.1, 0, 0.95);
    }
    // 입구 B: 장애인 주차면 끝, 벽이 꺾이는 모서리에 안으로 들어간 문 (4011·4281)
    {
      const b = frame(p[4], p[5], [0, 1]);
      const bu = 1.2;
      const by = g0(b, bu);
      box(b, "#1E2225", bu, by - 0.1, 0.02, 1.2, DOOR_H + 0.3, 0.05);
      door(b, bu, by, 0.04, 0.86, 2, "#565C60");
      box(b, brick, bu, by + DOOR_H + 0.17, 0.28, 1.6, 0.34, 0.6);
      box(b, brick, bu + 0.7, by - 0.1, 0.28, 0.2, DOOR_H + 0.35, 0.6);
      box(b, brick, bu - 0.7, by - 0.1, 0.28, 0.2, DOOR_H + 0.35, 0.6);
      solid(b, bu - 0.8, bu - 0.6, 0, 0.58);
      solid(b, bu + 0.6, bu + 0.8, 0, 0.58);
      ctx.label("학생미래인재관 출입구 · 장애인 주차구역 옆", new THREE.Vector3(...([b.world(bu, 0.8)[0], by + 2.7, b.world(bu, 0.8)[1]] as [number, number, number])));
    }
    // 정문 오른쪽 벽: 세로로 긴 유리창, 1층 짙은 창, 생울타리와 파란 장애인 주차면·표지 (4281)
    {
      const b = frame(p[6], p[7], [0, 1]);
      const by = g0(b, 4.8);
      curtain(b, 2.96, 3.28, by + 0.3, by + 2.1, 0.03, 1, 4, ["#4E5E67", "#5E7079"], "#23282C");
      for (const u of [3.75, 4.5, 5.2]) curtain(b, u, u + 0.6, by + 0.55, by + 1.15, 0.03, 3, 1, ["#3F4E57", "#4E5E67"], "#23282C");
      box(b, "#66804A", 4.8, by - 0.1, 0.13, 2.1, 0.42, 0.22);
      solid(b, 3.85, 5.75, 0, 0.18);
      // 장애인 주차면 네 면, 표지도 네 개 (4281)
      for (const u of [4.1, 4.75, 5.4, 6.05]) {
        const g = new THREE.PlaneGeometry(0.6, 1, 3, 3);
        g.rotateX(-Math.PI / 2);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const [x, z] = b.world(u + pos.getX(i), 1.12 + pos.getZ(i));
          pos.setXYZ(i, x, ground(x, z) + 0.05, z);
        }
        put("#2F74C8", g);
        const [sx, sz] = b.world(u, 0.42);
        const f = frame([sx - 0.2, sz], [sx + 0.2, sz], [0, 1]);
        box(f, "#A9AFB3", 0.2, by, 0, 0.04, 1, 0.04);
        box(f, "#1F5FC0", 0.2, by + 0.72, 0.02, 0.32, 0.36, 0.04);
        sign(f, "P", 0.2, by + 0.9, 0.05, 0.24, "#FFFFFF");
      }
    }
    // 이 벽의 창은 띠로 이어지지 않고 벽돌로 나뉜 세 묶음이에요 (4281)
    {
      const b = frame(p[6], p[7], [0, 1]);
      const by = g0(b, b.len / 2);
      for (const [u, w] of [[2.78, 0.28], [3.46, 0.3], [4.42, 0.22], [5.2, 0.22], [5.75, 0.3]]) box(b, brick, u, by + 1.3, 0.03, w, top - by - 1.5, 0.07);
    }
    // 2층 쪽문 (시설조사 사진 3-1-1의 8·9): 횡단보도에서 내려온 길 끝. 벽돌 위층 아래로 들어간 은색 틀 유리문이에요
    {
      const n = frame([19.52, -14.09], [21.79, -14.04], [0, -1]);
      const [ul, ur] = [n.u(21.95, -14.1), n.u(17.9, -14.1)]; // 밖에서 볼 때 왼쪽 끝과 오른쪽 끝
      const ud = n.u(20.1, -14.1);
      const O = 1;
      const y = SIDE_DOOR_Y;
      const eave = y + DOOR_H + 0.35;
      const w = ur - ul;
      const c = (ul + ur) / 2;
      box(n, "#7E3527", c, y - 1.2, 0.05, w, eave - y + 1.2, 0.08); // 그늘진 안쪽 벽
      box(n, brick, c, eave, O / 2, w, top - eave - 0.05, O);
      box(n, "#5A5651", c, top - 0.06, O / 2, w + 0.1, 0.12, O + 0.1);
      box(n, "#4C4E50", c, eave - 0.04, O / 2, w - 0.04, 0.04, O - 0.04);
      if (top - eave > 0.9) curtain(n, ul + 0.35, ur - 0.35, eave + 0.45, Math.min(top - 0.35, eave + 1.1), O + 0.02, 6, 1, ["#C6D3D6", "#AFC0C4", "#D7DFE0"], "#23282C");
      for (const u of [ul + 0.1, ur - 0.1]) {
        box(n, brick, u, y - 1.2, O / 2, 0.2, eave - y + 1.2, O);
        solid(n, u - 0.1, u + 0.1, 0, O);
      }
      box(n, "#ABA9A2", c, y - 1.2, (O + 0.15) / 2, w - 0.4, 1.2, O + 0.15);
      ctx.flats.push({ poly: [n.world(ul + 0.2, 0), n.world(ur - 0.2, 0), n.world(ur - 0.2, O + 0.15), n.world(ul + 0.2, O + 0.15)], y });
      door(n, ud, y, 0.08, 1.18, 3, "#C5CACD", null);
      curtain(n, ud + 1.05, ud + 1.5, y + 0.75, y + 1.5, 0.1, 1, 1, ["#3F4E57"], "#23282C");
      // 길 끝 양쪽의 낮은 벽돌담. 왼쪽 담 위에는 난간이 이어져요
      const wall = (u0: number, u1: number, o: number, rail: boolean) => {
        box(n, brick, (u0 + u1) / 2, y - 1.2, o, u1 - u0, 1.45, 0.16);
        solid(n, u0, u1, o - 0.08, o + 0.08);
        if (!rail) return;
        box(n, "#C8CDD0", (u0 + u1) / 2, y + 0.55, o, u1 - u0, 0.04, 0.04);
        for (let u = u0 + 0.04; u <= u1; u += 0.2) box(n, "#C8CDD0", u, y + 0.25, o, 0.03, 0.3, 0.03);
      };
      wall(ul + 0.2, n.u(20.85, -15.1), O + 0.1, true);
      wall(n.u(18.85, -15.1), ur - 0.2, O + 0.1, false);
      const [lx, lz] = n.world(ud, 1.6);
      ctx.label("학생미래인재관 2층 쪽문 · 내리막 끝 유리문", new THREE.Vector3(lx, y + 2.7, lz));
    }
    // 동쪽 벽 위 이름 (4011)
    const e = frame(p[5], p[6], [0, 1]);
    const n = frame(p[4], p[5], [0, 1]);
    sign(n.len > e.len ? n : e, "11 소피이바라관", 3, top - 0.27, 0.06, 0.36, "#F4F0E6");
    flush("sophie");
  }

  // 쪽문으로 내려가는 길: 왼쪽 스테인리스 난간, 오른쪽 경계석 (3994, 시설조사 사진 3-1-1의 8·9)
  {
    const [a, b] = SIDE_PATH;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const side = (t: number, o: number): Pt => [a[0] + dx * t + dz * o, a[1] + dz * t - dx * o]; // o가 양수면 동쪽
    const n = 22;
    const lay = (x: number, z: number) => sidePathY(x, z, ground);
    const HALF = 0.88;
    const RAIL0 = 0.2; // 난간이 시작되는 곳. 길 옆면이 땅보다 높아서, 길 끝까지 이어야 휠체어가 옆으로 들어오다 턱에 걸리지 않아요
    for (let k = 0; k < n; k++) {
      const [t0, t1] = [RAIL0 + ((len - RAIL0) * k) / n, RAIL0 + ((len - RAIL0) * (k + 1)) / n];
      const bar = (hex: string, o: number, y: number, h: number, d: number) => {
        const [p, q] = [side(t0, o), side(t1, o)];
        const [yp, yq] = [lay(...p) + y, lay(...q) + y];
        const g = new THREE.BoxGeometry(d, h, Math.hypot(q[0] - p[0], yq - yp, q[1] - p[1]) + 0.02);
        g.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(q[0], yq, q[1]), new THREE.Vector3(p[0], yp, p[1]), new THREE.Vector3(0, 1, 0)));
        g.translate((p[0] + q[0]) / 2, (yp + yq) / 2, (p[1] + q[1]) / 2);
        put(hex, g);
      };
      bar("#C8CDD0", 0.95, 0.36, 0.045, 0.045);
      bar("#BDBAB1", -0.92, 0.04, 0.1, 0.1);
      const [px, pz] = side(t0, 0.95);
      cube("#C8CDD0", px, lay(px, pz) - 0.05, pz, 0.035, 0.42, 0.035);
    }
    // 길 바닥: 급경사 표시 그대로 노란색이고, 땅보다 높은 옆면은 회색 옹벽이에요
    {
      const top: number[] = [];
      const wall: number[] = [];
      const m = 28;
      const rows = 4;
      const end = len + 0.5;
      const at = (i: number, j: number) => {
        const [x, z] = side((end * i) / m, -HALF + (2 * HALF * j) / rows);
        return [x, lay(x, z) + 0.05, z];
      };
      const face = (to: number[], a: number[], b: number[], c: number[], d: number[]) => to.push(...a, ...b, ...c, ...a, ...c, ...d);
      const foot = ([x, , z]: number[]) => [x, ground(x, z) - 0.3, z];
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < rows; j++) face(top, at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
        for (const j of [0, rows]) {
          const [a, b] = [at(i, j), at(i + 1, j)];
          face(wall, a, b, foot(b), foot(a));
          face(wall, b, a, foot(a), foot(b)); // 양쪽에서 보이게 두 면
        }
      }
      for (const [hex, list] of [["#F2C531", top], ["#B7B4AB", wall]] as const) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
        put(hex, g);
      }
      ctx.flats.push({ poly: [side(0, -HALF), side(0, HALF), side(end, HALF), side(end, -HALF)], y: lay });
    }
    ctx.props.push([side(RAIL0, 0.92), side(len, 0.92), side(len, 0.98), side(RAIL0, 0.98)]);
    flush("lot");
  }
  // 숲 바닥: 윤곽을 잘게 잘라 땅을 따라 깔아요
  for (const poly of GROVE_FLOOR) {
    const cut = (z: number) => {
      const xs: number[] = [];
      poly.forEach(([ax, az], i) => {
        const [bx, bz] = poly[(i + 1) % poly.length];
        if (az > z !== bz > z) xs.push(ax + ((bx - ax) * (z - az)) / (bz - az));
      });
      return [Math.min(...xs), Math.max(...xs)];
    };
    const zs = poly.map((q) => q[1]);
    const [z0, z1] = [Math.min(...zs) + 0.01, Math.max(...zs) - 0.01];
    const rows = Math.round((z1 - z0) / 0.45);
    const cols = 36;
    const at = (r: number, c: number) => {
      const z = z0 + ((z1 - z0) * r) / rows;
      const [x0, x1] = cut(z);
      const x = x0 + ((x1 - x0) * c) / cols;
      return [x, ground(x, z) + 0.05, z];
    };
    const arr: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) arr.push(...at(r, c), ...at(r + 1, c), ...at(r + 1, c + 1), ...at(r, c), ...at(r + 1, c + 1), ...at(r, c + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    put("#8E9A5C", g);
  }
  flush("lot");
  // 숲의 소나무와 전나무
  GROVE_PINES.forEach(([x, z, s], i) => {
    const y = ground(x, z);
    const trunk = new THREE.CylinderGeometry(0.08 * s, 0.16 * s, 2.6 * s, 6);
    trunk.translate(x, y + 1.3 * s, z);
    put("#7A5641", trunk);
    const hex = ["#4F7A4A", "#5A8550", "#456F48"][i % 3];
    for (const [h, r, ry] of [[1.55, 1.05, 0.55], [2.3, 0.8, 0.5], [2.95, 0.5, 0.5]]) ctx.needles.push({ at: [x, y + h * s, z], r: r * s, ry: ry * s, yaw: i + h, hex, tree: 1300 + i });
    ctx.post(x, z, ctx.tree(0.16 * s, 1.55 * s, 1.05 * s, 0.55 * s));
  });
  flush(null);

  // ===== 첨단학과클러스터 (3996·3997, 시설조사 사진 3-1-1의 16~20): 벽돌 단층, 짙은 지붕선, 굴뚝, 1m쯤 높은 주차장 =====
  if (polys.cluster) {
    const p = ring("cluster");
    const top = tops.cluster;
    const f = frame(p[1], p[2], [0, -1]);
    const Y = LOT.y;
    const D = Y + 0.18; // 문 앞 타일 바닥(계단 두 단 위)
    const dx = -2.6; // 문 가운데
    const du = f.u(dx, -27.3);
    door(f, du, D, 0.05, 1.18, 2, "#33373D");
    // 앞으로 내려온 검은 차양과 벽의 이름
    slab(f, "#23272C", [[du - 0.9, D + DOOR_H + 0.02], [du + 0.9, D + DOOR_H + 0.02], [du + 0.9, D + DOOR_H + 0.2], [du - 0.9, D + DOOR_H + 0.2]], 0, 0.85);
    sign(f, "첨단학과클러스터", du, D + DOOR_H + 0.11, 0.88, 0.17, "#F1ECE0"); // 실제로는 차양 위 벽에 있어요. 지붕이 낮아 차양 앞에 붙여요
    for (const c of [f.u(-6.9, -27.4), f.u(-5, -27.3), f.u(-0.3, -27.2), f.u(1.5, -27.2)]) {
      curtain(f, c - 0.55, c + 0.55, Y + 0.6, Y + 1.4, 0.04, 2, 1, ["#6C7D85", "#8397A0"], "#2A2F33");
      box(f, "#D9CFC2", c, Y + 0.5, 0.08, 1.2, 0.08, 0.12);
    }
    const s = frame(p[4], p[5], [1, 0]);
    curtain(s, s.len * 0.3, s.len * 0.7, top - 1.35, top - 0.5, 0.04, 3, 1, ["#6C7D85", "#8397A0"], "#2A2F33");
    // 계단을 올라오면 보이는 움푹한 벽돌 처마 자리 (17·18번)
    const r = frame(p[3], p[4], [0, -1]);
    const ru = r.u(3.4, -25.3);
    box(r, "#3A2A26", ru, Y, 0.02, 1.2, 1.75, 0.05);
    box(r, "#EDE9E0", ru, Y + 1.7, 0.03, 1.2, 0.08, 0.06);
    const chimney = new THREE.BoxGeometry(0.8, 1.1, 0.8);
    chimney.translate(0.4, top + 0.5, -25.2);
    put("#9A4331", chimney);
    const cap = new THREE.BoxGeometry(1, 0.14, 1);
    cap.translate(0.4, top + 1.1, -25.2);
    put("#4C4A46", cap);
    flush("cluster");

    // --- 돋운 주차장 ---
    const low = 10.6;
    const quad = (x0: number, x1: number, z0: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const [[lx0, lx1], [lz0]] = [LOT.x, LOT.z];
    const [[gx0, gx1], [gz0, gz1]] = [LOT_DRIVE.x, LOT_DRIVE.z];
    const [[wx0, wx1], [wz0, wz1]] = [LOT_WALK.x, LOT_WALK.z];
    const wallZ = (x: number) => -27.47 + ((x + 8.07) / 10.61) * 0.35;
    plate("#B7B4AB", [[lx0, lz0], [lx1, lz0], [lx1, wallZ(lx1)], [lx0, wallZ(lx0)]], low, Y - 0.04);
    plate("#7B7F87", [[lx0 + 0.12, lz0 + 0.12], [lx1, lz0 + 0.12], [lx1, wallZ(lx1)], [lx0 + 0.12, wallZ(lx0)]], Y - 0.04, Y);
    // 벽을 따라가는 붉은 길과 계단 위 돌바닥
    plate("#B7B4AB", [[wx0, wz0], [wx1, wz0], [wx1, -25.36], [2.72, -25.36], [2.55, wz1], [wx0, wallZ(wx0)]], low, Y);
    plate("#8E5A54", [[wx0, wz0 + 0.1], [2, wz0 + 0.1], [2, -27.14], [wx0, wallZ(wx0)]], Y, Y + 0.012);
    // 올라오는 찻길. 급경사라 캠퍼스맵처럼 노란색이에요
    {
      const g = new THREE.PlaneGeometry(1, 1, 14, 3);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = gx0 + (pos.getX(i) + 0.5) * (gx1 - gx0);
        const z = gz0 + (0.5 - pos.getY(i)) * (gz1 - gz0);
        pos.setXYZ(i, x, lotDriveY(x, ground, z) + 0.005, z);
      }
      put("#F2C531", g);
      const m = 12;
      for (let k = 0; k < m; k++) {
        const x = gx0 + ((gx1 - gx0) * (k + 0.5)) / m;
        const y = lotDriveY(x, ground, gz0);
        if (y - ground(x, gz0) > 0.04) cube("#B7B4AB", x, low, gz0 - 0.06, (gx1 - gx0) / m, y + 0.05 - low, 0.12);
      }
    }
    // 문 앞: 주차장 쪽으로 내려가는 타일 계단 두 단, 옆으로 난간 있는 경사로 (16·20번)
    const tile = "#E3DACB";
    const [tx0, tx1] = [dx - 0.95, dx + 0.85];
    const tz = -28.55; // 경사로 바깥 난간
    const lz = -28.24; // 문 앞 바닥 끝
    const sz = -28.6; // 아랫단 끝
    const rx = tx0 - 1.75;
    plate(tile, [[tx0, lz], [tx1, lz], [tx1, wallZ(tx1)], [tx0, wallZ(tx0)]], Y, D);
    plate(tile, [[tx0, sz], [tx1, sz], [tx1, lz], [tx0, lz]], Y, Y + 0.09);
    for (const [y, z] of [[D, lz], [Y + 0.09, sz]]) {
      cube("#8F8676", (tx0 + tx1) / 2, y - 0.09, z - 0.004, tx1 - tx0, 0.08, 0.01); // 그늘진 챌면
      cube("#5E584D", (tx0 + tx1) / 2, y, z + 0.03, tx1 - tx0, 0.006, 0.05); // 단 끝 줄
    }
    slab(frame([rx, tz], [tx0, tz], [0, 1]), tile, [[0, Y], [tx0 - rx, Y], [tx0 - rx, D], [0, Y + 0.01]], 0, 0.95);
    ctx.flats.push(
      { poly: quad(tx0, tx1, sz, lz), y: Y + 0.09, step: true },
      { poly: quad(tx1, tx1 + 0.16, sz, -27.2), y: Y, step: true }, // 옆면의 턱: 휠체어는 경사로로 돌아가요
      { poly: quad(tx0, tx1, lz, -27.2), y: D },
      { poly: quad(rx, tx0, tz, -27.2), y: (x) => Y + (D - Y) * Math.max(0, Math.min(1, (x - rx) / (tx0 - rx))) },
    );
    const rail = (a: Pt, b: Pt, y: number, h = 0.36, block = true) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const fr = frame(a, b, [-(b[1] - a[1]), b[0] - a[0]]);
      const n = Math.max(1, Math.round(len / 0.28));
      for (let k = 0; k <= n; k++) box(fr, "#C8CDD0", (len * k) / n, y, 0, 0.035, h, 0.035);
      for (const v of [h * 0.72, h]) box(fr, "#D5D9DB", len / 2, y + v, 0, len, 0.035, 0.035);
      if (block) solid(fr, 0, len, -0.03, 0.03);
    };
    rail([rx + 0.05, tz], [tx0 - 0.03, tz], D - 0.02);
    rail([tx0 - 0.03, tz], [tx0 - 0.03, lz], D - 0.02, 0.36, false); // 계단과 경사로 사이
    rail([rx + 0.05, -27.6], [tx0 - 0.1, -27.6], D - 0.02, 0.36, false); // 벽 쪽 손잡이
    // 난간: 벽 쪽 길과 찻길 사이, 계단 위 바깥쪽, 주차장 북쪽과 서쪽
    rail([lx1 + 0.05, wz0 + 0.04], [wx1 - 0.04, wz0 + 0.04], Y);
    rail([wx1 - 0.04, wz0 + 0.04], [wx1 - 0.04, -26.95], Y);
    rail([lx0 + 0.06, lz0 + 0.06], [lx1, lz0 + 0.06], Y);
    rail([lx0 + 0.06, lz0 + 0.06], [lx0 + 0.06, -27.5], Y);
    rail([lx1, lz0 + 0.06], [lx1, gz0 - 0.06], Y);
    ctx.props.push(quad(gx0, gx1 - 0.7, gz0 - 0.12, gz0));
    // 길가 산울타리와 난간 앞 나무 화분 (19번)
    const bush = (x: number, z: number, y: number, w: number, h: number, d: number) => cube(["#66804A", "#5C7544"][Math.round(x * 3) & 1], x, y, z, w, h, d);
    for (let x = gx0 + 0.4; x < gx1 - 0.9; x += 0.55) bush(x, gz0 - 0.36, ground(x, gz0 - 0.4) - 0.1, 0.56, 0.62 + (gx1 - x) * 0.05, 0.42);
    ctx.props.push(quad(gx0 + 0.1, gx1 - 0.8, gz0 - 0.58, gz0 - 0.12));
    for (const x of [2.6, 3.25]) {
      cube("#5B4A3C", x, Y, wz0 + 0.18, 0.56, 0.16, 0.18);
      bush(x, wz0 + 0.18, Y + 0.16, 0.54, 0.2, 0.2);
    }
    // 벽 앞 둥근 관목 (16번)
    for (const [x, rr] of [[-5.7, 0.24], [-6.3, 0.27], [-7, 0.24]]) {
      const g = new THREE.IcosahedronGeometry(rr, 1);
      g.translate(x, Y + rr * 0.9, -27.62);
      put("#6F8A4B", g);
    }
    // 주차 구획선과 세워 둔 차: 나무 쪽 한 줄
    const bay = 0.92;
    for (let k = 0; k <= 7; k++) cube("#F2F2EE", lx0 + 0.3 + k * bay, Y, lz0 + 0.95, 0.05, 0.012, 1.5);
    const cars: [number, string][] = [[0, "#4B5563"], [1, "#E8EAEF"], [3, "#D1D5DB"], [4, "#F3F4F6"], [6, "#3F4A5A"]];
    for (const [k, hex] of cars) {
      const [x, z] = [lx0 + 0.3 + (k + 0.5) * bay, lz0 + 0.98];
      cube(hex, x, Y + 0.1, z, 0.62, 0.3, 1.35);
      cube("#DCE4EE", x, Y + 0.4, z - 0.05, 0.54, 0.22, 0.75);
      for (const [ox, oz] of [[-0.28, -0.42], [0.28, -0.42], [-0.28, 0.42], [0.28, 0.42]]) cube("#2B2E33", x + ox, Y, z + oz, 0.1, 0.2, 0.22);
      ctx.props.push(quad(x - 0.32, x + 0.32, z - 0.7, z + 0.7));
    }
    ctx.flats.push(
      { poly: [[wx0, wz0], [wx1, wz0], [wx1, -25.3], [2.4, -25.3], [2.4, -27], [wx0, -27]], y: Y },
      { poly: quad(lx0, lx1, lz0, -27), y: Y },
      { poly: quad(gx0, gx1, gz0, gz1), y: (x, z) => lotDriveY(x, ground, z) },
    );
    ctx.label("첨단학과클러스터 앞 주차장 · 1m쯤 높아요", new THREE.Vector3(-5.6, Y + 2, -29.6));
    ctx.label("첨단학과클러스터 출입구 · 문 앞 경사로", new THREE.Vector3(dx, D + 2.6, -28));
    flush("lot");
  }

  // ===== 정진석 약학관 (3981·3982): 모서리 벽돌 기둥, 푸른 유리벽, 콘크리트 단과 계단 =====
  if (polys.pharmacy) {
    const p = ring("pharmacy");
    const top = tops.pharmacy;
    const f = frame(p[5], p[0], [-1, 0]);
    const u = (z: number) => f.u(33, z);
    const deck = ground(32.4, -67) + 0.45;
    const glass = ["#6FA3BC", "#86B7CB", "#5C8EA9", "#9AC6D6"];
    curtain(f, u(-67.6), u(-60.7), deck, top - 0.7, 0.06, 9, 7, glass, "#3D5561");
    const lo = ground(32.6, -59.8);
    box(f, "#B25039", u(-59.95), lo + 0.5, 0.08, 1.4, top - lo - 0.5, 0.35);
    box(f, "#D6CDB8", u(-59.95), lo - 0.4, 0.12, 1.55, 0.95, 0.42);
    // 검은 틀 창
    const pu = u(-66.4);
    const py = deck + 2.6;
    box(f, "#1F2326", pu, py, 0.4, 1.9, 0.16, 0.75);
    box(f, "#1F2326", pu, py + 2.2, 0.4, 1.9, 0.16, 0.75);
    for (const s of [-1, 1]) box(f, "#1F2326", pu + s * 0.88, py, 0.4, 0.16, 2.3, 0.75);
    // 콘크리트 단·계단·난간
    box(f, "#D8CEB4", u(-64.4), lo - 0.5, 0.62, 6.4, deck - lo + 0.5, 1.15);
    for (let k = 0; k < 6; k++) box(f, "#C4BEB0", u(-61.05) + k * 0.24, lo - 0.4, 0.62, 0.26, ((deck - lo) * (6 - k)) / 6.5 + 0.4, 1.15);
    for (let k = 0; k <= 8; k++) box(f, "#AEB6BB", u(-67.5) + (6.4 * k) / 8, deck, 1.15, 0.04, 0.6, 0.04);
    for (const h of [0.2, 0.4, 0.6]) box(f, "#AEB6BB", u(-64.3), deck + h, 1.15, 6.4, 0.035, 0.035);
    solid(f, u(-67.6), u(-59.5), 0, 1.2);
    // 남쪽 모서리 유리
    const s = frame(p[0], p[1], [0, 1]);
    curtain(s, 1.2, 4.2, g0(s, 2.5) + 0.6, top - 0.7, 0.05, 4, 8, glass, "#3D5561");
    box(s, "#B25039", 0.5, g0(s, 0.5) + 0.5, 0.06, 1.2, top - g0(s, 0.5) - 0.5, 0.3);
    // 주출입구: 남동쪽으로 튀어나온 부분에서 전기차 충전 주차장을 바라봐요 (3972)
    const e = frame(p[1], p[2], [1, 0]);
    const eu = e.u(45, -62.4);
    const ey = g0(e, eu);
    door(e, eu, ey, 0.03, 2.04, 4, "#4A4F55");
    box(e, "#33383C", eu, ey + DOOR_H + 0.14, 0.6, 3.4, 0.16, 1.2);
    curtain(e, eu - 1.7, eu + 1.7, ey + DOOR_H + 0.4, ey + F * 4, 0.05, 4, 6, glass, "#3D5561");
    // 보도블록 바닥: 문 앞은 회색, 주차장은 갈색
    const drape = (hex: string, x0: number, x1: number, z0: number, z1: number, lift: number) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 0.4), Math.ceil((z1 - z0) / 0.4));
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)) + lift);
      put(hex, g);
    };
    drape("#A9ADAE", 45.05, 47.6, -65.4, -56.9, 0.05);
    drape("#B79F86", 47.6, 54.9, -65.4, -56.9, 0.05);
    // 주차장 끝 자연석 옹벽과 난간
    for (const [z0, z1] of [[-77.6, -59.75], [-57.7, -56.6]] as Pt[]) {
      const lo2 = Math.min(ground(54.4, z0), ground(54.4, z1)) - 0.2;
      const hi = Math.max(ground(56.2, z0), ground(56.2, z1)) + 0.12;
      const w = frame([55.1, z0], [55.1, z1], [-1, 0]);
      box(w, "#B7A98E", w.len / 2, lo2, -0.25, w.len, hi - lo2, 0.7);
      for (let i = 0; i < w.len / 0.5; i++)
        for (let j = 0; j < 3; j++) if ((i * 7 + j * 5) % 3) box(w, (i + j) % 2 ? "#CDBF9F" : "#9F917A", Math.min(w.len - 0.25, 0.25 + i * 0.5), lo2 + 0.25 + j * 0.42, 0.11, 0.4, 0.32, 0.04);
      for (let i = 0; i <= w.len / 1.2; i++) box(w, "#C4CACD", Math.min(w.len, i * 1.2), hi, 0, 0.05, 0.62, 0.05);
      for (const h of [0.2, 0.42, 0.6]) box(w, "#C4CACD", w.len / 2, hi + h, 0, w.len, 0.035, 0.035);
      solid(w, 0, w.len, -0.6, 0.12);
    }
    // 전기차 충전 구역: 검은 지붕, 유리 뒷벽, 충전기, 초록 바닥
    const charge = (a: Pt, b: Pt, out: Pt) => {
      const w = frame(a, b, out);
      const y = Math.max(g0(w, 0.3), g0(w, w.len - 0.3));
      box(w, "#3B3F44", w.len / 2, y + 1.95, 0.3, w.len + 0.5, 0.24, 1.5);
      const n = Math.round(w.len / 2.2);
      for (let i = 0; i <= n; i++) box(w, "#33373B", (w.len * i) / n, y - 0.2, 0, i === 0 || i === n ? 0.7 : 0.45, 2.2, 0.5);
      curtain(w, 0.3, w.len - 0.3, y + 0.35, y + 1.95, -0.05, n, 1, ["#3E5052", "#48605F"], "#2A2E31");
      box(w, "#3B3F44", w.len / 2, y - 0.2, 0, w.len, 0.56, 0.3);
      for (let i = 0; i < n * 2 - 1; i++) {
        const u = (w.len * (i + 1)) / (n * 2);
        box(w, "#22262A", u, y, 0.55, 0.09, 0.75, 0.09);
        box(w, "#1E3F7A", u, y + 0.72, 0.55, 0.26, 0.4, 0.16);
        box(w, "#BFD6E4", u, y + 0.88, 0.64, 0.16, 0.14, 0.02);
      }
      for (let i = 0; i < n * 2; i++) {
        const u = (w.len * (i + 0.5)) / (n * 2);
        const hw = w.len / (n * 2) / 2 - 0.05;
        const [ax, az] = w.world(u - hw, 0.9);
        const [bx, bz] = w.world(u + hw, 2.9);
        drape("#4E9E88", Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), 0.09);
      }
      solid(w, -0.3, w.len + 0.3, -0.3, 0.7);
    };
    charge([54.2, -65.1], [54.2, -60.2], [-1, 0]);
    charge([48, -57.4], [52.4, -57.4], [0, -1]);
    for (let k = 0; k < 5; k++) drape("#4E9E88", 47.85 + k * 0.98, 48.75 + k * 0.98, -65.1, -62.9, 0.09);
    // 노란 차단봉 두 개
    for (const [bx, bz] of [[50, -60.6], [50, -62]] as Pt[]) {
      const y = ground(bx, bz);
      cube("#E0B22E", bx, y + 0.5, bz, 0.12, 0.12, 1.2);
      for (const s2 of [-0.45, 0.45]) {
        cube("#E0B22E", bx, y, bz + s2, 0.1, 0.55, 0.1);
        cube("#E0B22E", bx, y, bz + s2, 0.5, 0.08, 0.1);
      }
      ctx.props.push([[bx - 0.1, bz - 0.6], [bx + 0.1, bz - 0.6], [bx + 0.1, bz + 0.6], [bx - 0.1, bz + 0.6]]);
    }
    flush("pharmacy");
  }

  // ===== 니콜스관 (4027·4028): 흰 옥상 벽과 이름 =====
  if (polys.nichols) {
    const top = tops.nichols;
    const f = frame([-9.85, 9.55], [-5.2, 9.6], [0, 1]);
    box(f, "#F4F4F0", f.len / 2, top - 0.1, 0.12, f.len + 0.35, 0.85, 0.5);
    sign(f, "7 니콜스관", f.len / 2, top + 0.34, 0.39, 0.5, "#2B3F93");
    const s = frame([-5.2, 9.6], [-5.6, 4.72], [1, 0]);
    box(s, "#F4F4F0", s.len / 2, top - 0.1, 0.12, s.len + 0.35, 0.85, 0.5);
    flush("nichols");
  }

  // ===== 안드레아관: 옥탑과 글자. 1층은 andrea.ts =====
  if (polys.andrea) {
    // 둥근 끝 위 옥탑(4015·4016)과 정문 쪽 글자(4050)
    const top = tops.andrea;
    const drum = new THREE.CylinderGeometry(1.7, 1.7, 1.2, 20);
    drum.translate(-32.9, top + 0.55, 19.9);
    put("#A9705F", drum);
    cube("#BFCBD0", -25, top, 18, 2, 1.1, 1.6);
    [["THE CATHOLIC", 128], ["UNIVERSITY", 98], ["OF KOREA", 72]].forEach(([word, deg]) => {
      const a = (Number(deg) * Math.PI) / 180;
      const n: Pt = [Math.cos(a), Math.sin(a)];
      const c: Pt = [-32.9 + n[0] * 5.42, 19.9 + n[1] * 5.42];
      const w = frame([c[0] - n[1], c[1] + n[0]], [c[0] + n[1], c[1] - n[0]], n);
      sign(w, String(word), 1, top - 0.28, 0, 0.46, "#F1ECE6");
    });
    const tail = frame([-25.87, 21.19], [-20.23, 21.05], [0, 1]);
    sign(tail, "가톨릭대학교", tail.len / 2 + 0.6, top - 0.28, 0.45, 0.5, "#F1ECE6");
    flush("andrea");
  }

  // ===== 김수환관과 동관 (3902·3903·4050) =====
  if (polys.kimsuhwan && polys.convention) {
    const top = tops.kimsuhwan;
    const P = ground(-44, 47.8);
    const dark = "#4A4F54";
    const S0: Pt = [-57.5, 43.95];
    const S1: Pt = [-45.5, 44.3];
    const f = frame(S0, S1, [0, 1]);
    const L = f.len;
    // 광장 쪽 1~3층은 안으로 들어간 유리 로비, 그 위로 주황 탑
    const lobby = P + F * 3.1;
    curtain(f, 0.2, L - 2.7, P - 0.2, lobby, 0.05, 10, 5, ["#53646A", "#60747A", "#45555B"], "#A9B1B3");
    box(f, "#9C4B39", L - 2.6, P - 0.2, 0.08, 0.5, lobby - P + 0.2, 0.16);
    box(f, "#A8532F", L / 2, lobby, 0.12, L + 0.1, 0.16, 0.26);
    // 자동문이 있는 유리 현관
    const du = L - 4.6;
    box(f, "#8C979B", du, P + DOOR_H + 0.12, 0.62, 2.3, 0.42, 1.25);
    for (const s of [-1, 1]) curtain(f, du + s * 1.1 - 0.05, du + s * 1.1 + 0.05, P, P + DOOR_H + 0.12, 0.62, 1, 1, ["#7F9AA0"], "#8C979B");
    for (const s of [-1, 1]) box(f, "#8FAAB0", du + s * 1.1, P, 0.62, 0.05, DOOR_H + 0.12, 1.2);
    door(f, du, P, 1.18, 2.04, 4, "#8C979B");
    solid(f, du - 1.15, du + 1.15, 0, 1.25);
    // 계단 옆 전 층 유리 계단실
    box(f, "#3F5C66", L - 1.15, P - 0.2, 0.2, 2.1, top - 0.7 - P, 0.36);
    solid(f, L - 2.2, L - 0.1, 0, 0.43);
    curtain(f, L - 2.2, L - 0.1, P, top - 0.5, 0.4, 4, 18, ["#4F7583", "#5E8896", "#446672", "#73A0AD"], "#2E4650");
    // 동쪽 옆면의 어두운 유리
    const e = frame([-45.4, 36.9], S1, [1, 0]);
    curtain(e, e.len - 4.6, e.len - 0.8, P + F * 4.8, top - 0.3, 0.06, 5, 14, ["#3E4E57", "#4A5D67", "#364650"], "#2B343A");
    // 탑 왼쪽 위 푸른 유리 상자
    const bx0 = top - F * 5;
    box(f, "#33596E", 1.4, bx0, 0.15, 3.2, F * 2.5, 0.5);
    curtain(f, -0.2, 3, bx0, bx0 + F * 2.5, 0.43, 5, 5, ["#3F6E87", "#4C7F99", "#366178"], "#274656");
    // 넓은 처마와 교명
    plate(dark, grow([[-57.5, 36.4], [-45.4, 36.9], S1, S0], 0.9), top + 0.1, top + 0.32);
    box(f, "#8A6B5B", 5.9, top - 1.45, 0.1, 6.4, 1.4, 0.08);
    for (let k = 0; k <= 5; k++) box(f, "#E4E2DC", 2.7 + k * 1.28, top - 1.5, 0.2, 0.07, 1.55, 0.14);
    sign(f, "가톨릭대학교", 5.9, top - 0.52, 0.3, 0.9, "#F6F4EE");
    sign(f, "THE CATHOLIC UNIVERSITY OF KOREA", 5.9, top - 1.18, 0.3, 0.34, "#F6F4EE");
    // 기둥 위에 뜬 흰 콘크리트 창 블록
    const w = frame([-59, 46.9], [-47.3, 47.3], [0, 1]);
    const b0 = P + 2.6;
    const b1 = P + 6.3;
    plate("#D9D8D3", [w.world(0, 0), w.world(w.len, 0), [-47.3, 44.1], [-59, 43.8]], b0, b1);
    const n = 4;
    for (let k = 0; k < n; k++) {
      const u0 = (w.len * k) / n;
      const u1 = u0 + w.len / n;
      prism(w, "#D9D8D3", [[u0, -0.1], [u0, 0.62], [u1 - 0.1, 0.05], [u1, -0.1]], b0, b1);
      const s = frame(w.world(u0 + 0.12, 0.61), w.world(u1 - 0.12, 0.07), [0, 1]);
      curtain(s, 0.2, s.len - 0.1, b0 + 0.35, b1 - 0.25, 0.03, 4, 4, ["#7C9A98", "#8FAFAD", "#A9C0BE", "#6C8987"], "#8E9698");
      const pu = u0 + 1.6;
      const [px, pz] = w.world(pu, -0.7);
      const foot = Math.min(ground(px, pz), P - 0.3); // 서쪽 끝 비탈은 오려 내고 평평한 바닥을 깔아요 (cafes.ts)
      post(w, "#E9E7E1", pu, foot - 0.2, -0.7, 0.3, b0 - foot + 0.2, 16);
      solid(w, pu - 0.28, pu + 0.28, -0.98, -0.42);
    }
    const side = frame([-47.3, 44.4], [-47.3, 47.2], [1, 0]);
    curtain(side, 0.3, side.len - 0.3, b0 + 0.35, b1 - 0.25, 0.04, 3, 4, ["#7C9A98", "#8FAFAD", "#A9C0BE"], "#8E9698");
    // 예수성심광장 쪽 벽 (4136): 모서리는 둥근 기둥이 선 어두운 필로티, 스테파노기숙사 입구는 발코니 아래
    const h = frame([-63.32, 22.47], [-44.9, 23.29], [0, -1]);
    {
      const [p0, p1] = [h.u(-45.3, 23.27), h.u(-48.4, 23.1)]; // u는 광장에서 볼 때 오른쪽으로 커져요
      const py = g0(h, (p0 + p1) / 2);
      box(h, "#23272A", (p0 + p1) / 2, py - 0.1, 0.03, p1 - p0, 1.4, 0.06);
      post(h, "#D9D6CC", p0 + 0.45, py - 0.2, 0.3, 0.24, 1.5, 16);
      solid(h, p0 + 0.2, p0 + 0.7, 0.05, 0.55);
      for (let k = 0; k < 8; k++) box(h, "#C4CACD", p0 + 1.1 + k * 0.24, py, 0.12, 0.03, 0.55, 0.03);
      box(h, "#C4CACD", p0 + 1.94, py + 0.55, 0.12, 1.75, 0.04, 0.04);

      const hu = h.u(-58.8, 22.7);
      const hy = g0(h, hu);
      const glass = ["#7F9A9C", "#8FAAAC", "#748F92"];
      // 유리 방풍실과 자동문
      for (const s of [-1, 1]) box(h, "#8FAAB0", hu + s * 1.1, hy, 0.32, 0.05, DOOR_H + 0.1, 0.64);
      curtain(h, hu - 1.1, hu + 1.1, hy, hy + DOOR_H + 0.1, 0.62, 4, 2, glass, "#6E777A");
      door(h, hu, hy, 0.66, 1.18, 2, "#8C979B");
      solid(h, hu - 1.15, hu + 1.15, 0, 0.72);
      // 콘크리트 지붕과 오른쪽 끝 두 갈래 벽
      const [c0, c1] = [h.u(-57.2, 22.75), h.u(-61.5, 22.55)];
      box(h, "#BDB9AE", (c0 + c1) / 2, hy + DOOR_H + 0.12, 0.8, c1 - c0, 0.3, 1.6);
      for (const [o, d] of [[0.2, 0.4], [1.35, 0.5]] as Pt[]) {
        box(h, "#CBC7BC", c1 - 0.12, hy - 0.2, o, 0.24, DOOR_H + 0.62, d);
        solid(h, c1 - 0.24, c1, o - d / 2, o + d / 2);
      }
      sign(h, "스테파노기숙사", hu, hy + DOOR_H + 0.27, 1.62, 0.26, "#2B2F33");
      const [lx, lz] = h.world(hu, 1.2);
      ctx.label("김수환관 4층 출입구 · 스테파노기숙사 입구", new THREE.Vector3(lx, hy + 2.7, lz));
    }
    // 파란 안내판
    const t = frame([-46.4, 47.5], [-45.4, 47.5], [0, 1]);
    const ty = ground(-45.9, 47.6);
    box(t, "#2648A8", 0.56, ty, 0, 0.72, 2.2, 0.16);
    box(t, "#B9BCBC", 0.48, ty, 0.1, 0.62, 2, 0.08);
    box(t, "#F4F5F3", 0.48, ty + 1.42, 0.15, 0.56, 0.5, 0.02);
    for (let k = 0; k < 9; k++) box(t, "#2648A8", 0.48, ty + 0.35 + k * 0.115, 0.15, 0.5, 0.07, 0.02);
    solid(t, 0.15, 0.95, -0.12, 0.15);

    // 동관: 짙은 금속판 지붕과 앞으로 나온 처마, 둥근 기둥, 유리 입구
    const ct = tops.convention;
    const c = polys.convention;
    // 정문 쪽만 처마가 나오고 뒤쪽은 벽돌 벽 위에서 끝나요 (4141)
    const [wide, trim] = [grow(c, 0.7), grow(c, 0.08)];
    plate(dark, c.map((p, i) => (p[1] > 43 ? wide[i] : trim[i])), ct, ct + 0.3);
    const hang: Pt[] = [[-42.7, 44.6], [-31, 44.6], [-31.2, 47.6], [-33.2, 48.7], [-41.8, 48.5]];
    plate(dark, hang, P + 2.62, P + 4.5);
    skirt("#555B60", hang, P + 4.5, [[-42.6, 43], [-31, 43], [-31.6, 45.4], [-33.6, 45.8], [-42, 45.6]], ct);
    for (let k = 1; k < 5; k++) plate("#3B4044", grow(hang, 0.02), P + 2.62 + k * 0.38, P + 2.64 + k * 0.38);
    const d = frame([-42.1, 46.3], [-31.4, 46.3], [0, 1]);
    curtain(d, 1.6, d.len - 0.2, P - 0.1, P + 2.6, 0.04, 9, 3, ["#5D6D70", "#6D7F82", "#52615F"], "#A7AEB0");
    box(d, "#A9533D", 0.75, P - 0.2, 0.05, 1.6, 2.8, 0.1);
    door(d, d.u(-37.5, 46.3), P + 0.02, 0.07, 2.04, 4, "#A7AEB0"); // 구유(season-events.ts) 울타리와 겹치지 않는 자리
    for (const x of [-41.65, -35.6, -32.4]) {
      const [u, o] = [d.u(x, 46.3), 1.55];
      post(d, "#E9E7E1", u, P - 0.2, o, 0.27, 2.9, 16);
      solid(d, u - 0.25, u + 0.25, o - 0.25, o + 0.25);
    }
    const v = frame([-42.65, 37.8], [-42.55, 45], [-1, 0]);
    box(v, "#A9533D", v.len / 2, P - 0.2, 0.02, v.len, 2.7, 0.08);
    slab(v, dark, [[v.len, P + 2.62], [v.len, ct], [v.len - 4.6, ct]], 0, 0.22);
    // 신데렐라 계단 가운데 돌 수로
    const [z0, z1] = [46.6, 38.4];
    const y0 = ground(-43.85, 46.8);
    const y1 = ground(-43.85, 37.6) + 0.06;
    const run = Math.hypot(z0 - z1, y1 - y0);
    for (const [dx, wd, hex, up] of [[-0.24, 0.09, "#3C4043", 0.16], [0.24, 0.09, "#3C4043", 0.16], [0, 0.4, "#5F6468", 0.1]] as [number, number, string, number][]) {
      const g = new THREE.BoxGeometry(wd, 0.14, run);
      g.rotateX(Math.atan2(y1 - y0, z0 - z1));
      g.translate(-43.85 + dx, (y0 + y1) / 2 + up, (z0 + z1) / 2);
      put(hex, g);
    }
    cube("#34383B", -43.85, y0 - 0.1, 46.85, 0.62, 0.34, 0.5);
    flush("kimsuhwan");
  }

  // ===== 창업보육센터 (4050): 정문 쪽 이름 =====
  if (polys.changup) {
    const p = ring("changup");
    const top = tops.changup;
    const f = frame(p[1], p[2], [0, 1]);
    const y = g0(f, f.len / 2) - 0.3;
    box(f, "#F0F0EC", f.len / 2, y, 0.03, f.len, top - y, 0.08);
    for (let k = 1; k < 9; k++) box(f, "#CFCFCA", f.len / 2, y + ((top - y) * k) / 9, 0.08, f.len, 0.025, 0.01);
    sign(f, "가톨릭대학교", f.len / 2, top - 0.42, 0.1, 0.48, "#C48A92");
    sign(f, "2 창업보육센터", f.len / 2, top - 0.92, 0.1, 0.36, "#2B3F93");
    flush("changup");
  }

  // ===== 콘서트홀 (거리뷰 2026-05, 항공사진) =====
  if (polys.concert) {
    const top = tops.concert;
    // 파란 팔각 지붕(위성사진에서 읽은 윤곽)
    const oct: Pt[] = [[72, -46.7], [75.3, -49], [81.3, -48.7], [83.2, -47.4], [83.2, -43.7], [77.3, -37.6], [73.3, -37.8], [71.9, -39.8]];
    skirt("#3F78A8", oct, top - 0.1, oct, top + 0.5);
    const ridge: Pt[] = oct.map(([x, z]) => [77.6 + (x - 77.6) * 0.12, -43.4 + (z + 43.4) * 0.12]);
    skirt("#5C9BC9", oct, top + 0.5, ridge, top + 1.35);
    plate("#5C9BC9", ridge, top + 1.33, top + 1.36);
    // 정면(남서쪽 주차장 쪽)
    const f = frame([66.05, -41.17], [73.07, -33.44], [-0.73, 0.69]);
    // 정문 앞 포장된 마당
    const yard = new THREE.PlaneGeometry(f.len + 1, 5, 20, 10);
    yard.rotateX(-Math.PI / 2);
    yard.translate(f.len / 2 + 0.3, 0, 2.55);
    const yp = yard.attributes.position;
    for (let i = 0; i < yp.count; i++) yp.setY(i, ground(...f.world(yp.getX(i), yp.getZ(i))) + 0.05);
    put("#B3AFA6", yard, f.m);
    curtain(f, 1.1, f.len - 0.4, top - 1.75, top - 0.75, 0.05, 11, 2, ["#5D6A66", "#74827D", "#4F5B58"], "#3A3F3E");
    box(f, "#E3E0D8", f.len / 2 + 0.35, top - 0.73, 0.08, f.len - 1.3, 0.09, 0.16);
    sign(f, "18 콘서트홀", 2.5, top - 0.32, 0.06, 0.46, "#C9CFD0");
    const u = f.u(69.2, -37.9);
    const dy = g0(f, u);
    // 뾰족 지붕 모양 유리창
    for (const c of [u - 2.7, u + 2.6]) {
      if (c < 1.1 || c > f.len - 1.1) continue;
      slab(f, "#4A5653", [[c - 1.05, dy], [c + 1.05, dy], [c + 1.05, dy + 0.85], [c, dy + 1.55], [c - 1.05, dy + 0.85]], 0, 0.05);
      for (const k of [-0.5, 0, 0.5]) box(f, "#C9C6BD", c + k, dy, 0.06, 0.05, 1.5 - Math.abs(k) * 0.65, 0.04);
      box(f, "#C9C6BD", c, dy + 0.83, 0.06, 2.1, 0.05, 0.04);
    }
    door(f, u, dy, 0.03, 1.72, 4, "#5B4A40");
    for (const s of [-1, 1]) box(f, "#8E3F33", u + s * 1.35, dy - 0.1, 0.9, 0.3, DOOR_H + 0.25, 0.3);
    for (const s of [-1, 1]) solid(f, u + s * 1.35 - 0.15, u + s * 1.35 + 0.15, 0.75, 1.05);
    const hood: Pt[] = [[u - 1.75, 0]];
    for (let k = 0; k <= 10; k++) hood.push([u - 1.75 * Math.cos((k / 10) * Math.PI), 0.9 + Math.sin((k / 10) * Math.PI) * 1.1]);
    hood.push([u + 1.75, 0]);
    prism(f, "#F2F1ED", hood, dy + DOOR_H + 0.12, dy + DOOR_H + 0.62);
    // 오른쪽으로 나온 날개
    const w = frame([71.24, -31.73], [75.75, -26.98], [-0.72, 0.69]);
    curtain(w, 0.5, w.len - 0.4, top - 1.55, top - 0.75, 0.05, 6, 2, ["#5D6A66", "#74827D"], "#3A3F3E");
    const wy = g0(w, 2);
    for (const c of [3.6, 5.2]) if (c < w.len - 0.5) curtain(w, c - 0.6, c + 0.6, wy + 1.6, wy + 2.2, 0.05, 3, 1, ["#6A7672"], "#3A3F3E");
    box(w, "#F2F1ED", w.len - 2, wy + 1.35 + 0.65, 0.45, 2.6, 0.42, 0.95);
    // 서쪽 큰길 쪽 벽의 띠창
    const v = frame([66.05, -41.17], [71.61, -46.46], [-0.69, -0.73]);
    curtain(v, 0.6, v.len - 0.5, top - 1.75, top - 0.75, 0.05, 9, 2, ["#5D6A66", "#74827D", "#4F5B58"], "#3A3F3E");
    flush("concert");
  }

  // ===== 성심관 (3972): 밝은 처마와 세로 초록 유리 =====
  if (polys.seongsim) {
    const p = ring("seongsim");
    const top = tops.seongsim;
    const eave = grow(p, 0.55);
    skirt("#CFC3AE", grow(p, 0.05), top, eave, top + 0.08);
    skirt("#E4DAC6", eave, top + 0.08, eave, top + 0.34);
    // 초록 모임지붕과 가운데 벽돌 계단실 (항공사진)
    const c = [0, 1, 2, 3].map((i) => eave[i]);
    const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const r0 = mix(mix(c[1], c[2], 0.5), mix(c[3], c[0], 0.5), 0.16);
    const r1 = mix(mix(c[1], c[2], 0.5), mix(c[3], c[0], 0.5), 0.84);
    skirt("#5B8A79", c, top + 0.34, [r1, r0, r0, r1], top + 1.7);
    const mid = mix(r0, r1, 0.46);
    cube("#8F4A3B", mid[0] + 0.5, top, mid[1], 6.2, 2, 1.5);
    const f = frame(p[2], p[3], [-1, 0]);
    const u = f.u(62.4, -68);
    curtain(f, u - 0.45, u + 0.45, g0(f, u) + 0.4, top - 0.7, 0.05, 2, 14, ["#6E9489", "#86AB9F"], "#D8D2C4");
    const south = frame(p[1], p[2], [0, 1]);
    sign(south, "16 성심관", south.len * 0.4, top - 0.75, 0.06, 0.42, "#EFE9DC");
    flush("seongsim");
  }

  buildAccessDetails({ ctx, put, flush, frame, box, post, disc, solid, door, curtain, sign, cube, ring, plate });
}
export type FacadeKit = {
  ctx: FacadeContext;
  put: (hex: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) => void;
  flush: (id: string | null) => void;
  frame: (p: Pt, q: Pt, out: Pt) => Frame;
  box: (f: Frame, hex: string, u: number, y: number, o: number, w: number, h: number, d: number) => void;
  post: (f: Frame, hex: string, u: number, y: number, o: number, r: number, h: number, seg?: number) => void;
  disc: (f: Frame, hex: string, u: number, y: number, o: number, r: number, d?: number) => void;
  solid: (f: Frame, u0: number, u1: number, o0: number, o1: number) => void;
  door: (f: Frame, u: number, y: number, o: number, w: number, bays?: number, metal?: string, band?: string | null) => void;
  curtain: (f: Frame, u0: number, u1: number, y0: number, y1: number, o: number, cols: number, rows: number, glass: string[], metal: string) => void;
  sign: (f: Frame, text: string, u: number, y: number, o: number, h: number, color: string) => void;
  cube: (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => void;
  ring: (id: string) => Pt[];
  plate: (hex: string, poly: Pt[], y0: number, y1: number) => void;
};
