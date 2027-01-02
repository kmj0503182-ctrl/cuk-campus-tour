// 실제 지리 기반 로우폴리 성심교정 3D 장면. 브라우저 전용 모듈이라 useEffect 안에서 동적으로 불러옵니다.
import * as THREE from "three";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import geoJson from "../../lib/campus-geo.json";
import { INDOOR_ENTRIES } from "../../lib/indoor-plan";
import type { OutfitId } from "../../lib/departments";
import { CHAR_HEIGHT, CHAR_SCALE, FIT, NO_MODEL_NOTICE, disposeRig, type CharacterId, type Ride, type Rig } from "./characters";
import { tryLoadCharacterGlb } from "./glb-loader";
import { PICK_LAYER, batchStatic } from "./static-batch";
import { DOOR_H, buildFacades, photoFacade, type Needle } from "./facades";
import { CHURCH_SQUARE } from "./access-details";
import { onCobble } from "./access-details";
import { ANDREA_GAP, DECK_BENCHES, SUNKEN_CUTS, andreaClear, forecourtDrop } from "./andrea";
import { SeasonEvents } from "./season-events";
import { Cats } from "./cats";
import { BRIDGE } from "./glass-bridge";
import { buildNeedles, DASOL_BAR, dasolSideY, gateRoadY, pinewoodClear, steepWalk, woodsGreen } from "./pinewood";
import { Grove, type Plant } from "./grove";
import { LOOKS, Seasons, markSnow } from "./seasons";
import type { RouteGuide } from "../../lib/route-guides";
import type { Season } from "../../lib/season";
import { CameraRig, OUTDOOR } from "./camera-rig";
import { LabelFit } from "./label-fit";
import { snapFrame } from "./photo";
import { SeeThrough, TriGrid } from "./see-through";
import { FIELD, WALK_CUT, fieldPt, fieldWalkClear, fieldWalkY } from "./field-details";
import { HILL_TREES_CLEAR, hillPathClear, onYardSlope } from "./maria-hill";
import { BARRIER_AT, BARRIER_LINE, HALL_AT, HALL_CEIL, RAMP_WAY, SOFFIT, brickBox, barrierArmY, brickMaterial, buildBarrierArm, mariaBase, rampStage, underpassClear } from "./underpass";
import { PILOTI_CUT, onPiloti } from "./cafes";
import { rotcLotClear } from "./rotc-lot";
import { LANE_CUTS, cutGround } from "./virtus-stairs";
import { GROVE_TREES, LOT as CLUSTER_LOT, lotDriveY, lotSteep } from "./library-side";
import { bushShape, hedgeBox, lightShapes, shrubMesh } from "./shrubs";
import { buildRoads, onSteepRoad } from "./roads";
import {
  BRICK_STAIRS,
  BUILDINGS,
  ELEVATORS,
  FLOOR_HEIGHT_M,
  LIBRARY_RAMP,
  MEMO_BUILDING,
  NO_AUTO_ROUTE,
  SMOKING_AREA,
  SMOKING_CLEAR,
  STAIRS,
  STEEP_DRIVE,
  NICHOLS_DOORS,
  SIDE_HILL,
  STEEP_HILL,
  UNDERPASS,
  UPHILL_PATH,
  type Building,
  type FacadeKind,
  type Lift,
  type Stair,
} from "../../lib/campus-data";

export type Caution = "steep" | "cobble" | "barrier" | null;

// '가는 길 보기'를 3D로 따라가는 중. paused: 직접 움직이거나 다른 곳을 눌러 멈춤
export type GuideState = { id: string; step: number; phase: "walking" | "paused" | "arrived" };

export type SceneCallbacks = {
  onGuide: (state: GuideState | null) => void;
  onBuilding: (id: string) => void;
  onElevator: (liftId: string, dir: "up" | "down") => void;
  onPass: (doorId: string, next: string | null) => void; // 니콜스관 1층 통과 문에 닿았을 때. next: 가던 길에 맞는 문
  onEnter: (planId: string) => void; // 실내를 둘러볼 수 있는 건물의 초록 동그라미에 닿았을 때
  onNotice: (text: string) => void; // 잠깐 보여 줄 안내
  onDressing: (busy: boolean) => void; // 고른 캐릭터나 옷의 모델을 기다리는 중인지
  onCaution: (kind: Caution) => void; // 휠체어로 노란 급경사로나 울퉁불퉁한 돌길에 있을 때
};

type Pt = [number, number];
type Geo = {
  unitMeters: number;
  ground: { min: Pt; max: Pt; texture: string };
  elev: {
    grid: number[][];
    min: Pt;
    max: Pt;
    levels: { low: number; high: number; top: number };
    trendM?: { a: number; bx: number; bz: number };
  };
  wings?: Record<string, Pt[][] | Pt[]>;
  buildings: Record<string, Pt[]>;
  context: Pt[][];
  plaza: Pt;
  map: { href: string; width: number; height: number; origin: Pt; pxPerUnit: number };
  gate: [Pt, Pt];
  trees: [number, number, number][];
  forest?: [number, number, number][]; // 숲(언덕·녹지) 나무: 바닥 그림의 녹지에서 길·포장면과 떨어진 곳만
};
const GEO = geoJson as unknown as Geo;
// 1칸 = unitMeters(3m). 한 층 높이를 투어 기본 층고(3.7m)에 맞춰요.
const FLOOR = FLOOR_HEIGHT_M / GEO.unitMeters;
// campus-geo.json의 지형 단(0 / 3.3 / 6.6)은 층고 3.3m(1.1칸) 기준으로 '김수환관 1층 → 4층', '니콜스관 1층 → 4층'
// 높이 차이를 맞춘 값이에요. 층고를 바꾸면 출입구 높이가 계속 맞도록 지형도 같은 비율로 늘려요.
// 걸을 수 있는 기울기 기준도 같은 비율로 늘려 길찾기 결과가 그대로 유지돼요.
const ELEV_SCALE = FLOOR / 1.1;

const ENTRY_R = 0.8; // 실내로 들어가는 초록 동그라미의 반지름
const dormDoor = (x: number, z: number) => x > -62.5 && x < -56 && z > 18.5 && z < 23; // 스테파노기숙사 입구 앞에는 나무를 심지 않아요
const PASS_R = 0.6; // 니콜스관 1층을 지나가는 보라색 동그라미의 반지름
const LIFT_R = 0.9; // 엘리베이터 파란 동그라미의 반지름. 이 안에 들어서야 탈지 물어요
const BAR_MID = (DASOL_BAR.from + DASOL_BAR.to) / 2;
const DASOL_LINE: Pt[] = [[DASOL_BAR.x - 0.03, DASOL_BAR.to], [DASOL_BAR.x + 0.03, DASOL_BAR.to], [DASOL_BAR.x + 0.03, DASOL_BAR.from], [DASOL_BAR.x - 0.03, DASOL_BAR.from]];
const LIFT_REARM = LIFT_R + 0.6; // 이만큼 벗어났다가 다시 오면 또 물어요

// 윤곽에서 x가 edge보다 큰 쪽(side 1)이나 작은 쪽(side -1)만 남겨요
function clipX(poly: Pt[], edge: number, side: number): Pt[] {
  const out: Pt[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [ka, kb] = [(a[0] - edge) * side >= 0, (b[0] - edge) * side >= 0];
    if (ka) out.push(a);
    if (ka !== kb) out.push([edge, a[1] + ((b[1] - a[1]) * (edge - a[0])) / (b[0] - a[0])]);
  });
  return out;
}

function storey(b: Building) {
  return (b.floorHeight ?? FLOOR_HEIGHT_M) / GEO.unitMeters;
}

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...extra });
}

// 월드 좌표 → 전체 캠퍼스맵 이미지에서의 비율(0~1)
export function toMapRatio(x: number, z: number) {
  const m = GEO.map;
  return { left: (m.origin[0] + x * m.pxPerUnit) / m.width, top: (m.origin[1] + z * m.pxPerUnit) / m.height };
}

// 출입구 층 관계로 만든 계단식 단 높이(칸). 높이 단계(levelAt) 판정은 이 값으로 해요.
function tierY(x: number, z: number) {
  const { grid, min, max } = GEO.elev;
  const rows = grid.length - 1;
  const cols = grid[0].length - 1;
  const u = Math.min(cols, Math.max(0, ((x - min[0]) / (max[0] - min[0])) * cols));
  const v = Math.min(rows, Math.max(0, ((z - min[1]) / (max[1] - min[1])) * rows));
  const c0 = Math.min(cols - 1, Math.floor(u));
  const r0 = Math.min(rows - 1, Math.floor(v));
  const fu = u - c0;
  const fv = v - r0;
  const a = grid[r0][c0] * (1 - fu) + grid[r0][c0 + 1] * fu;
  const b = grid[r0 + 1][c0] * (1 - fu) + grid[r0 + 1][c0 + 1] * fu;
  return (a * (1 - fv) + b * fv) * ELEV_SCALE;
}

// 실제 지반고의 큰 흐름(정문 쪽이 낮고 북쪽 성심관·약학관 쪽이 높음)을 단 높이에 더해요.
// trendM은 AWS Terrain Tiles(SRTM 기반) 고도를 건물 밖 지점에서 비교해 맞춘 완만한 평면(m, 정문 = 0)이에요.
// 30m 해상도 지표면 모델이라 지붕 높이가 섞이므로 큰 흐름만 쓰고, 출입구 사이 높이 차이는 단 높이를 그대로 따라요.
function trendY(x: number, z: number) {
  const t = GEO.elev.trendM;
  return t ? (t.a + t.bx * x + t.bz * z) / GEO.unitMeters : 0;
}

const rawY = (x: number, z: number) => tierY(x, z) + trendY(x, z);

function baseY(x: number, z: number) {
  return gateRoadY(x, z, dasolSideY(x, z, rawY(x, z), rawY), rawY);
}

// 대운동장 주차장은 남서쪽 스탠드 맨 윗단과 같은 높이예요 (2026-12-29 사용자 확인).
// 언덕 위쪽 끝(t0)은 원래 땅 높이와 만나 진입로가 되고, t1부터 평평해요
const LOT = { s0: -9.6, s1: -2.5, t0: -1.8, t1: 1.8, t2: 13 };
const LOT_STAND = { s0: -2.5, s1: -0.2, t0: 0.2, t1: 11.2, rise: 0.88 }; // 주차장 옆 스탠드
const LOT_POLY: Pt[] = [fieldPt(LOT.s0, LOT.t0), fieldPt(LOT.s1, LOT.t0), fieldPt(LOT.s1, LOT.t2), fieldPt(LOT.s0, LOT.t2)];
const LOT_Y = baseY(...fieldPt((LOT_STAND.s0 + LOT_STAND.s1) / 2, (LOT_STAND.t0 + LOT_STAND.t1) / 2)) + LOT_STAND.rise;

// 돋운 주차장의 바닥 높이. 주차장 밖이면 null
function lotY(x: number, z: number) {
  const [dx, dz] = [x - FIELD.x, z - FIELD.z];
  const s = dx * FIELD.ux + dz * FIELD.uz;
  const t = dx * FIELD.vx + dz * FIELD.vz;
  if (s < LOT.s0 || s > LOT.s1 || t < LOT.t0 || t > LOT.t2) return null;
  if (t >= LOT.t1) return LOT_Y;
  const k = (t - LOT.t0) / (LOT.t1 - LOT.t0);
  return Math.max(baseY(x, z), baseY(...fieldPt(s, LOT.t0)) * (1 - k) + LOT_Y * k);
}

export function terrainY(x: number, z: number) {
  return lotY(x, z) ?? fieldWalkY(x, z, baseY) ?? baseY(x, z);
}

// 땅 그림은 격자를 삼각형 둘로 나눠 그려서, 걷는 높이(terrainY)보다 조금 솟는 자리가 있어요.
// 길과 포장은 둘 중 높은 쪽에 맞춰 깔아야 땅이 뚫고 나오지 않아요
const meshHeights = new Map<number, number>();
export function paveY(x: number, z: number) {
  const walk = lotY(x, z) ?? fieldWalkY(x, z, baseY);
  if (walk !== null && walk !== undefined) return walk;
  const { min, max } = GEO.ground;
  const [cols, rows] = [GEO.elev.grid[0].length - 1, GEO.elev.grid.length - 1];
  const [dx, dz] = [(max[0] - min[0]) / cols, (max[1] - min[1]) / rows];
  const [u, v] = [(x - min[0]) / dx, (z - min[1]) / dz];
  const y = baseY(x, z);
  if (u < 0 || v < 0 || u >= cols || v >= rows) return y;
  const [c, r] = [Math.floor(u), Math.floor(v)];
  const at = (i: number, j: number) => {
    const key = j * (cols + 1) + i;
    let h = meshHeights.get(key);
    if (h === undefined) meshHeights.set(key, (h = baseY(min[0] + i * dx, min[1] + j * dz)));
    return h;
  };
  const [fu, fv] = [u - c, v - r];
  const [right, down] = [at(c + 1, r), at(c, r + 1)];
  const near = fu + fv <= 1 ? at(c, r) : at(c + 1, r + 1);
  return Math.max(y, fu + fv <= 1 ? near + (right - near) * fu + (down - near) * fv : near + (down - near) * (1 - fu) + (right - near) * (1 - fv));
}

// 0 아래(정문 광장) / 1 가운데(김수환관 4층 높이) / 2 위(니콜스관 4층 높이)
export function levelAt(x: number, z: number) {
  if (onPiloti(x, z)) return 0; // 김수환관 필로티는 비탈을 오려 낸 1층 바닥이에요
  const { levels } = GEO.elev;
  const [low, high, top] = [levels.low, levels.high, levels.top].map((v) => v * ELEV_SCALE);
  const y = tierY(x, z);
  return y < (low + high) / 2 ? 0 : y < (high + top) / 2 ? 1 : 2;
}

function inside(poly: Pt[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

type Post = { x: number; z: number; r: number };

function edgeDist(poly: Pt[], x: number, z: number) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

function centroid(poly: Pt[]): Pt {
  let x = 0;
  let z = 0;
  for (const p of poly) {
    x += p[0];
    z += p[1];
  }
  return [x / poly.length, z / poly.length];
}

function bboxSize(poly: Pt[]) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
}

const gateMid: Pt = [(GEO.gate[0][0] + GEO.gate[1][0]) / 2, (GEO.gate[0][1] + GEO.gate[1][1]) / 2];
// 정문 바깥쪽(캠퍼스 반대) 방향
const gateOut = (() => {
  const vx = GEO.gate[1][0] - GEO.gate[0][0];
  const vz = GEO.gate[1][1] - GEO.gate[0][1];
  const l = Math.hypot(vx, vz) || 1;
  let nx = vz / l;
  let nz = -vx / l;
  if (nx * -gateMid[0] + nz * -gateMid[1] > 0) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, nz] as Pt;
})();

// 건물 중심에서 target 방향으로 나가 건물 밖 첫 지점
function exitToward(poly: Pt[], target: Pt): THREE.Vector3 {
  const [cx, cz] = centroid(poly);
  const dx = target[0] - cx;
  const dz = target[1] - cz;
  const l = Math.hypot(dx, dz) || 1;
  for (let r = 0.5; r < 80; r += 0.4) {
    const x = cx + (dx / l) * r;
    const z = cz + (dz / l) * r;
    if (!inside(poly, x, z) && edgeDist(poly, x, z) > 1.6) return new THREE.Vector3(x, terrainY(x, z), z);
  }
  return new THREE.Vector3(cx, terrainY(cx, cz), cz);
}

export function frontPoint(b: Building): THREE.Vector3 {
  if (b.id === "gate") {
    const x = gateMid[0] + gateOut[0] * 7;
    const z = gateMid[1] + gateOut[1] * 7;
    return new THREE.Vector3(x, terrainY(x, z), z);
  }
  if (b.front) return new THREE.Vector3(b.front[0], terrainY(...b.front), b.front[1]);
  const poly = GEO.buildings[b.id];
  if (!poly) return new THREE.Vector3();
  const [cx, cz] = centroid(poly);
  const lv = levelAt(cx, cz);
  let best: Pt = [cx, cz];
  let bestR = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    for (let r = 1; r < 60; r += 0.5) {
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (!inside(poly, x, z) && edgeDist(poly, x, z) > 1.6) {
        if (levelAt(x, z) !== lv) break;
        if (r < bestR) {
          bestR = r;
          best = [x, z];
        }
        break;
      }
    }
  }
  return new THREE.Vector3(best[0], terrainY(best[0], best[1]), best[1]);
}

// 캐릭터를 볼 때 카메라가 바라보는 높이(발에서). 키를 1.7m로 보면 1.8m, 머리 바로 위예요
const LOOK_Y = (1.8 / 1.7) * CHAR_HEIGHT * CHAR_SCALE;
// 최대로 당기면 캐릭터 몸 가운데가 화면 가운데에 와요
const CLOSE_UP = { near: OUTDOOR.zoom.min, far: 12, drop: LOOK_Y - (CHAR_HEIGHT * CHAR_SCALE) / 2 };
// 벤치 앉는 높이(칸)
const SEAT_H = 0.4 * FIT;
// 4인용 탁자: 상판 길이의 반, 가운데에서 의자까지 거리, 자리 사이 간격의 반
const TABLE = { half: 0.8 * FIT, bench: 0.64 * FIT, seat: 0.4 * FIT, top: 0.68 * FIT };
// 평지에서 걷는 속도(1초에 몇 칸). 발이 미끄러져 보이지 않는 빠르기예요. auto: 목적지까지 자동 이동, free: 직접 이동
const WALK = { auto: 3, free: 2.3 };
// 노란 급경사로에서의 빠르기(평지 = 1)
const STEEP_PACE = { walk: 0.62, alone: 0.28, together: 0.45, power: 0.5 }; // 휠체어는 다니는 방식(Ride)마다 달라요

const STEP_NOTICE = "이쪽은 계단이나 턱으로 막혀 있어요. 경사로나 엘리베이터가 있는 길을 이용해 주세요";

// 경사가 심해 휠체어로 갈 수 없는 곳
const tooSteep = (x: number, z: number) => [STEEP_HILL, SIDE_HILL].find((h) => inside(h.area, x, z));
const stepNotice = (x: number, z: number) => tooSteep(x, z)?.notice ?? STEP_NOTICE;
// 다솔관·학생미래인재관 사이 오르막에 깔린 노란 띠(반폭 0.8칸) 위인지
const onUphill = (x: number, z: number) => UPHILL_PATH.points.some((b, i, all) => i > 0 && edgeDist([all[i - 1], b], x, z) < 0.8);
const dasolFront = (x: number, z: number) => Math.hypot(x + 11.2, z + 13.4) < 3; // 다솔관 앞 네거리에는 나무를 심지 않아요 (사용자 확인, 2026-12-30)

// 하늘색 이름표가 보이기 시작하는 거리(1칸 = 3m)
const PLACE_LABEL_RANGE = 9;

export type Spot = { x: number; z: number; yaw: number; bridge?: boolean }; // bridge: 유리 다리 지붕 위

export class CampusScene {
  private container: HTMLElement;
  private cb: SceneCallbacks;
  private reduced: boolean;
  private renderer: THREE.WebGLRenderer;
  private labels: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: CameraRig;
  private clock = new THREE.Clock();
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private sunOffset = new THREE.Vector3(60, 90, 40);
  private sideMats: THREE.MeshStandardMaterial[] = [];
  private cornices: THREE.BufferGeometry[] = [];
  private tops: Record<string, number> = {}; // 건물 지붕 높이
  private entryTop = 0; // 니콜스관 1층 출입구 위로 나온 층의 밑면
  private panelTex: THREE.Texture | null = null;
  private lowEnd = false;
  private lampMat = mat("#FFF1CF", { emissive: "#FFB85C", emissiveIntensity: 0.15 });
  private avatar = new THREE.Group();
  private rig: Rig | null = null; // 첫 모델을 다 불러오기 전에는 비어 있어요
  private character: CharacterId;
  private outfit: OutfitId | null; // 학잠이나 과잠
  private meLabel!: CSS2DObject;
  private labelList: CSS2DObject[] = []; // 늘 보이는 건물 이름
  private sight = new THREE.Ray();
  private walls = new TriGrid(); // 이름표를 가리는 건물 벽과 지붕
  private quiet = false; // 건물을 눌러 정보 창을 띄운 채 걸어가는 중. 도착해도 엘리베이터·실내를 묻지 않아요
  private placeLabels: CSS2DObject[] = []; // 가까이 가면 보이는 하늘색 이름표
  private placeLabelTimer = 0;
  private fit: LabelFit;
  private wheelTurn = 0;
  private yellow: { data: Uint8ClampedArray; w: number; h: number } | null = null; // 바닥 그림(노란 길 판정용)
  private caution: Caution = null;
  private cautionHold = 0;
  private noticeAt = -10;
  // 1인칭 시점: 보는 방향(yaw, pitch)과 화면 끌기, 휴대폰 이동 막대
  private fp = false;
  private lookYaw = 0;
  private lookPitch = 0;
  private lookDrag: { id: number; x: number; y: number } | null = null;
  private stick = { x: 0, y: 0 };
  // 걸어서 오르내리는 좁은 길(벽돌 계단·경사로): 꺾은선 가운데줄, 반폭, 바닥 판 높이
  private walkways: { pts: Pt[]; half: number; lift: number; liftTo?: number; tread?: number }[] = [];
  private platforms: { poly: Pt[]; lift: number; step?: boolean }[] = []; // 지면보다 조금 높은 바닥(벽돌 단)
  private flats: { poly: Pt[]; y: number | ((x: number, z: number) => number); step?: boolean }[] = []; // 높이가 일정한 바닥(단상, 운동장 스탠드 단)
  private barrier!: THREE.Group; // 마리아관 앞 주차 차단기의 가로막대
  private dasolBar!: THREE.Group; // 다솔길 차단기의 가로막대
  private standZones: Pt[][] = []; // 자동 길찾기가 지나가지 않는 스탠드
  private seasons!: Seasons;
  private events?: SeasonEvents; // 계절 볼거리(겨울 크리스마스 트리 등)
  private cats!: Cats; // 비르투스관·다솔관 길의 고양이 두 마리
  private grove!: Grove; // 벚나무·소나무·단풍나무
  private needles: Needle[] = []; // 전나무 잎 덩어리
  private seeThrough!: SeeThrough; // 캐릭터를 가리는 건물·나무를 비쳐 보이게 해요
  // 앉는 자리. stand: 앉기 전과 일어난 뒤에 서는 곳, table: 같은 탁자의 자리끼리 같은 번호
  private benches: { x: number; z: number; yaw: number; y: number; stand: Pt; table?: number }[] = [];
  private tables: { x: number; z: number; yaw: number; y: number; wood: string }[] = [];
  private seatGoal = -1; // 눌러서 고른 자리
  private blockedFor = 0; // 걸으려는데 막혀서 나아가지 못한 시간(초)
  private gaitSpeed = 0; // 지금 걷는 속도(1초에 키의 몇 배). 발걸음 빠르기를 맞춰요
  private pace = 1; // 급경사로에서 서서히 느려져요
  private stride = 0;
  private resting: Rig | null = null; // 휠체어에서 벤치로 옮겨 앉은 몸. 휠체어(rig)는 그동안 벤치 옆에 있어요
  private seated: { ready: boolean } | null = null; // ready: 앉은 뒤 이동 키를 한 번 뗐는지
  private leftBench = -1; // 방금 일어난 벤치(충분히 멀어지기 전에는 다시 앉지 않아요)
  private target: THREE.Vector3 | null = null;
  private keys = new Set<string>();
  private keyboardOn = true;
  private pickables: THREE.Object3D[] = [];
  private ground!: THREE.Mesh;
  private solids: Pt[][] = [];
  private marker: THREE.Mesh;
  private markerLife = 0;
  private down = { x: 0, y: 0, t: 0 };
  private resizeObs: ResizeObserver;
  private ray = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private texCache = new Map<string, { map: THREE.Texture; glow: THREE.Texture }>();
  private lifts: { cfg: Lift; low: THREE.Vector3; high: THREE.Vector3; side?: THREE.Vector3; armed: { up: boolean; down: boolean } }[] = [];
  private entries: { id: string; x: number; z: number; armed: boolean }[] = []; // 실내로 들어가는 초록 동그라미
  private stairZones: {
    cfg: Stair;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    ex: number;
    ez: number;
    ux: number;
    uz: number;
    len: number;
    totalLen: number;
    y0: number;
    y1: number;
  }[] = [];
  private pending: THREE.Vector3 | null = null;
  private queue: THREE.Vector3[] = [];
  private walkGrid: Int8Array | null = null;
  private midGrid = new Map<number, boolean>();
  private bounds = new WeakMap<Pt[], [number, number, number, number]>(); // 건물·시설물 자리를 두른 네모(처음 볼 때 한 번 계산)
  private doors: { id: string; at: THREE.Vector3; armed: boolean }[] = []; // 니콜스관 1층을 지나가는 문
  private passTo: string | null = null; // 가던 길에 나올 문
  private stuck = { best: Infinity, time: 0, tries: 0, step: "" }; // 자동으로 걷다가 막혔는지
  private lastPath = { found: false, length: 0 };
  private guide: { route: RouteGuide; step: number; phase: GuideState["phase"] } | null = null; // 따라가는 중인 '가는 길'

  constructor(container: HTMLElement, cb: SceneCallbacks, opts: { reducedMotion: boolean; character: CharacterId; outfit: OutfitId | null }) {
    this.container = container;
    this.cb = cb;
    this.reduced = opts.reducedMotion;
    this.character = opts.character;
    this.outfit = opts.outfit;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const lowEnd = w < 700 || (navigator.hardwareConcurrency ?? 8) <= 4;
    this.lowEnd = lowEnd;
    this.grove = new Grove(lowEnd);
    lightShapes(lowEnd);

    this.renderer = new THREE.WebGLRenderer({ antialias: !lowEnd, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 1.75));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.setSize(w, h);
    const ld = this.labels.domElement;
    ld.style.position = "absolute";
    ld.style.inset = "0";
    ld.style.pointerEvents = "none";
    ld.setAttribute("aria-hidden", "true");
    container.appendChild(ld);
    this.fit = new LabelFit(container, ".ct-brand, .ct-top-actions, .ct-tools button, .ct-legend, .ct-dock button, .ct-card, .ct-caution p, .ct-stick, .ct-foot");

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 900);
    this.controls = new CameraRig(this.camera, this.renderer.domElement, this.reduced, (x, z) => terrainY(x, z) + 0.6, { ...OUTDOOR, close: CLOSE_UP }, (from, to) => this.reach(from, to));

    this.hemi = new THREE.HemisphereLight("#ffffff", "#A8D5A2", 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#FFF4E0", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 400;
    this.sun.shadow.bias = -0.0006;
    // 그림자 지도 한 칸 크기만큼 띄워서, 바닥과 벽이 제 그림자로 줄무늬처럼 우글거리지 않게 해요
    this.sun.shadow.normalBias = (sc.right - sc.left) / this.sun.shadow.mapSize.x + 0.01;
    this.scene.add(this.sun, this.sun.target);

    this.buildGround();
    for (const b of BUILDINGS) this.buildBuilding(b);
    for (const poly of GEO.context) this.walls.add(this.extrude(poly, 3 * FLOOR, "#E6E2DA", "#D2CCC1", false).mesh);
    this.walls.build();
    this.buildCornices();
    this.buildGate();
    for (const cfg of ELEVATORS) this.buildElevator(cfg);
    this.buildStairs();
    this.buildUphillPath();
    this.buildPhotoDetails();
    this.buildLandmarks();
    this.buildUnderpass();
    this.barrier = buildBarrierArm(barrierArmY(terrainY));
    this.dasolBar = buildBarrierArm(terrainY(DASOL_BAR.x, -10.9) + 0.7, DASOL_BAR);
    this.scene.add(this.barrier, this.dasolBar);
    buildFacades({
      scene: this.scene,
      post: (x, z, r) => this.addPost(x, z, r),
      pickables: this.pickables,
      props: this.props,
      polys: GEO.buildings,
      tops: this.tops,
      ground: paveY,
      land: terrainY,
      light: this.lowEnd,
      entryTop: this.entryTop,
      floor: FLOOR,
      platforms: this.platforms,
      walkways: this.walkways,
      flats: this.flats,
      plant: this.plant,
      needles: this.needles,
      label: (text, at) => this.addLabel(text, at, "lift"),
      table: (x, z, yaw, lift, wood) => this.addTable(x, z, yaw, lift, wood),
    });
    for (const [x, z] of [[52.4, -59.6], [59.1, -72.8], [62.2, -57.2]] as Pt[]) this.addLamp(x, z);
    this.buildPlaza();
    this.buildBenches();
    this.buildPlaygroundStructures();
    buildRoads({
      scene: this.scene,
      post: (x, z, r) => this.addPost(x, z, r),
      plant: this.plant,
      props: this.props,
      ground: paveY,
      light: this.lowEnd,
      free: (x, z, gap) =>
        ![...this.solids, ...this.props].some((p) => inside(p, x, z) || edgeDist(p, x, z) < gap) &&
        !this.stairZones.some((s) => Math.hypot(s.ax - x, s.az - z) < 3 || Math.hypot(s.ex - x, s.ez - z) < 3) &&
        !this.walkways.some((w) => w.pts.some(([a, b]) => Math.hypot(a - x, b - z) < 2.2)) &&
        !this.flats.some((f) => inside(f.poly, x, z) || edgeDist(f.poly, x, z) < 1) &&
        !(inside(LOT_POLY, x, z) || edgeDist(LOT_POLY, x, z) < 1) &&
        !inside(SMOKING_CLEAR, x, z) &&
        !andreaClear(x, z) &&
        !underpassClear(x, z) &&
        !hillPathClear(x, z) &&
        !fieldWalkClear(x, z) &&
        !rotcLotClear(x, z),
      yellow: [[-2, 21], [-6, 18], [-9, 16.5], [36, 11.5], [39, 9.5], [19, 0], [15, -4.5], [-26, 50], [-22, 50], [-25.5, 44], [-20, 44], [42, -26], [38, -27]],
    });
    this.buildEntries();
    this.buildTrees();
    this.buildForest();
    this.plantMixed();
    this.grove.build(this.scene);
    buildNeedles(this.scene, this.needles, this.lowEnd);
    this.buildAvatar();
    this.loadYellow();

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.75, 24),
      new THREE.MeshBasicMaterial({ color: "#0B2A6F", transparent: true, opacity: 0, depthTest: false }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.scene.add(this.marker);
    this.events = new SeasonEvents(this.scene, (x, z) => this.surfaceY(x, z), (text, at) => this.addLabel(text, at, "lift"), this.reduced);
    this.seasons = new Seasons(this.scene, lowEnd);
    this.seeThrough = new SeeThrough(this.scene, this.ground, [this.avatar, this.marker]);
    this.seasons.patch();
    batchStatic(this.scene, [this.ground, this.avatar, this.marker, this.barrier, this.dasolBar, ...this.events.groups]);
    this.ray.layers.enable(PICK_LAYER);
    // 움직이는 고양이는 비침 효과와 계절 색을 입힌 뒤에 넣어요(눈이나 잔디색에 물들지 않게)
    this.cats = new Cats(this.scene, (x, z) => this.surfaceY(x, z), this.reduced);

    // 정문 바깥에서 캠퍼스를 바라보며 시작
    const start = frontPoint(BUILDINGS[0]);
    this.avatar.position.copy(start);
    this.avatar.rotation.y = Math.atan2(-gateOut[0], -gateOut[1]);
    const far = w / h < 0.8 ? 1.4 : 1;
    this.controls.target.copy(start).add(new THREE.Vector3(0, LOOK_Y, 0));
    this.camera.position.set(
      start.x + gateOut[0] * 22 * FIT * far,
      start.y + LOOK_Y + 8.5 * FIT * far,
      start.z + gateOut[1] * 22 * FIT * far,
    );
    this.controls.sync();
    this.clearView(true);

    this.setSeason("spring");

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointermove", this.onLook);
    el.addEventListener("pointercancel", this.onCancel);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.renderer.setAnimationLoop(this.tick);
  }

  // ---------- 장면 구성 ----------
  private buildGround() {
    const { min, max, texture } = GEO.ground;
    const W = max[0] - min[0];
    const D = max[1] - min[1];
    // 지형 격자와 같은 간격으로 나눠 걷는 높이와 보이는 땅이 어긋나지 않게 해요
    const geo = new THREE.PlaneGeometry(W, D, GEO.elev.grid[0].length - 1, GEO.elev.grid.length - 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(min[0] + W / 2, 0, min[1] + D / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    // 중정 바닥은 언덕보다 낮을 수 있어요. 땅이 중정 안으로 솟지 않게 그 밑의 땅 면만 내려요(걷는 높이는 그대로)
    const courts = BUILDINGS.flatMap((b) => (b.court ? [b.court as Pt[]] : []));
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      const sunk = courts.some((c) => inside(c, x, z) || edgeDist(c, x, z) < 1.7);
      pos.setY(i, baseY(x, z) - (sunk ? 3 : forecourtDrop(x, z, 1.6))); // 돋운 주차장은 옹벽과 바닥판을 따로 그려요
    }
    geo.computeVertexNormals();
    // 솔숲 바닥은 풀빛으로
    const tint = new Float32Array(pos.count * 3).fill(1);
    const grass = new THREE.Color("#8AA468");
    for (let i = 0; i < pos.count; i++) if (woodsGreen(pos.getX(i), pos.getZ(i))) grass.toArray(tint, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    const tex = new THREE.TextureLoader().load(texture);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, vertexColors: true }));
    cutGround(geo, [...LANE_CUTS, ...SUNKEN_CUTS, PILOTI_CUT]); // 비르투스관 북쪽 골목과 돌계단, 마루광장 옆 꺼진 자리, 김수환관 필로티는 땅보다 낮아요
    ground.receiveShadow = true;
    this.ground = ground;
    this.scene.add(ground);
    this.scene.add(this.buildFieldWalkGround(geo, ground.material));
    // 바깥 녹지
    const skirt = new THREE.Mesh(new THREE.CircleGeometry(420, 48), markSnow(mat("#A9D49B"), 0));
    skirt.rotation.x = -Math.PI / 2;
    const edgeLow = Math.min(...[min, max, [min[0], max[1]], [max[0], min[1]]].map(([x, z]) => trendY(x, z)), 0);
    skirt.position.set(min[0] + W / 2, edgeLow - 0.6, min[1] + D / 2);
    skirt.receiveShadow = true;
    this.scene.add(skirt);
  }

  // 대운동장 스탠드 위 보행로: 비스듬한 네모를 땅에서 오려 내고, 평평한 바닥과 비탈을 다시 깔아요
  private buildFieldWalkGround(geo: THREE.BufferGeometry, material: THREE.Material) {
    const { min, max } = GEO.ground;
    const turn = new THREE.Matrix4().set(FIELD.ux, 0, FIELD.uz, -FIELD.x * FIELD.ux - FIELD.z * FIELD.uz, 0, 1, 0, 0, FIELD.vx, 0, FIELD.vz, -FIELD.x * FIELD.vx - FIELD.z * FIELD.vz, 0, 0, 0, 1);
    geo.applyMatrix4(turn);
    // 이음매에 틈이 보이지 않게, 원래 땅과 만나는 세 변은 조금 겹쳐요
    cutGround(geo, [[WALK_CUT.s0 + 0.06, WALK_CUT.s1 - 0.06, WALK_CUT.t0 + 0.06, WALK_CUT.t1]]);
    geo.applyMatrix4(turn.clone().invert());
    const parts = [[WALK_CUT.t0, WALK_CUT.curb, 5], [WALK_CUT.curb, WALK_CUT.t1, 4]].map(([t0, t1, rows], bank) => {
      const g = new THREE.PlaneGeometry(1, 1, 84, rows);
      const { position: pos, uv } = g.attributes;
      const tint = new Float32Array(pos.count * 3).fill(1);
      for (let i = 0; i < pos.count; i++) {
        const [x, z] = fieldPt(WALK_CUT.s0 + (WALK_CUT.s1 - WALK_CUT.s0) * (pos.getX(i) + 0.5), t0 + (t1 - t0) * (0.5 - pos.getY(i)));
        pos.setXYZ(i, x, fieldWalkY(x, z, baseY, bank === 0) ?? baseY(x, z), z);
        uv.setXY(i, (x - min[0]) / (max[0] - min[0]), 1 - (z - min[1]) / (max[1] - min[1]));
        if (woodsGreen(x, z)) new THREE.Color("#8AA468").toArray(tint, i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(tint, 3));
      g.computeVertexNormals();
      return g;
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts, false)!, material);
    mesh.receiveShadow = true;
    return mesh;
  }

  // 외벽 무늬 한 칸 = 가로 1.5칸 × 한 층. 색·창 모양·벽돌 여부가 같으면 캔버스를 함께 써요.
  private facadeTextures(wall: string, facade: FacadeKind = "grid", brick = false) {
    const key = `${wall}|${facade}|${brick ? 1 : 0}`;
    const hit = this.texCache.get(key);
    if (hit) return hit;
    const photo = photoFacade(facade, wall);
    const S = photo?.size ?? 128;
    const mk = (draw: (c: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement("canvas");
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext("2d")!;
      draw(ctx);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1 / 1.5, 1 / FLOOR);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    // 창 자리 [x, y, w, h] (캔버스 위쪽이 그 층의 천장 쪽)
    const panes: [number, number, number, number][] = photo
      ? photo.panes
      : facade === "vertical"
        ? [
            [18, 18, 26, 92],
            [84, 18, 26, 92],
          ]
        : [[24, 34, 80, 56]];
    const map = mk((c) => {
      if (photo) {
        photo.draw(c);
        return;
      }
      c.fillStyle = wall;
      c.fillRect(0, 0, S, S);
      if (brick) {
        // 옅은 줄눈: 멀리서는 결만 느껴지도록 대비를 낮게
        c.fillStyle = "rgba(255,255,255,0.10)";
        for (let y = 3; y < S; y += 6) c.fillRect(0, y, S, 1);
      }
      // 층 사이 슬래브 띠
      c.fillStyle = "rgba(0,0,0,0.10)";
      c.fillRect(0, S - 7, S, 7);
      for (const [x, y, w, h] of panes) {
        c.fillStyle = "rgba(0,0,0,0.18)"; // 창틀 그늘
        c.fillRect(x - 3, y - 3, w + 6, h + 6);
        c.fillStyle = "#7FA9D6";
        c.fillRect(x, y, w, h);
        c.fillStyle = "rgba(255,255,255,0.32)"; // 위쪽 반사
        c.fillRect(x, y, w, Math.round(h * 0.22));
        c.fillStyle = "rgba(40,55,80,0.55)"; // 창살
        if (w > h) c.fillRect(x + w / 2 - 1.5, y, 3, h);
        else c.fillRect(x, y + h / 2 - 1.5, w, 3);
        c.fillStyle = "rgba(255,255,255,0.55)"; // 창턱
        c.fillRect(x - 4, y + h + 3, w + 8, 3);
      }
    });
    const glow = mk((c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, S, S);
      c.fillStyle = "#fff";
      for (const [x, y, w, h] of panes) c.fillRect(x, y, w, h);
    });
    const out = { map, glow };
    this.texCache.set(key, out);
    return out;
  }

  // 태양광 패널 지붕 무늬 한 장(가로·세로 3칸 반복). 지붕 윗면 UV는 월드 좌표라 건물 크기와 상관없이 같은 크기로 깔려요.
  private panelTexture() {
    if (this.panelTex) return this.panelTex;
    const S = 128;
    const cv = document.createElement("canvas");
    cv.width = S;
    cv.height = S;
    const c = cv.getContext("2d")!;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, S, S);
    for (const y of [10, 70]) {
      c.fillStyle = "#33496E";
      c.fillRect(8, y, S - 16, 46);
      c.fillStyle = "rgba(190,210,235,0.55)";
      for (let x = 8; x < S - 8; x += 19) c.fillRect(x, y, 1.5, 46);
      c.fillRect(8, y + 23, S - 16, 1.5);
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 3, 1 / 3);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.panelTex = t;
    return t;
  }

  // 공유 무늬를 복제(이미지는 GPU에 한 번만 올라가요)해 건물마다 층 경계를 맞춰요.
  // upright: 옆면 v는 위로 갈수록 작아져 그림이 위아래로 뒤집혀요. 창과 벽돌의 위아래가 또렷한 벽은 바로 세워요
  private placedTexture(t: THREE.Texture, wallHeight: number, fh: number, upright = false) {
    const c = t.clone();
    c.repeat.set(1 / 1.5, (upright ? -1 : 1) / fh);
    // 옆면 v = (1 - 깊이) / 층높이. 지붕 높이(깊이 = wallHeight)가 층 경계에 오도록 맞춰요.
    const v = (1 - wallHeight) / fh;
    c.offset.set(0, (upright ? 1 : -1) * (v - Math.floor(v)));
    return c;
  }

  // height: 윤곽 안 가장 높은 지면 위로 올라가는 높이(칸). 낮은 쪽은 지면까지 내려가요.
  private extrude(
    poly: Pt[],
    height: number,
    wall: string,
    roof: string,
    windows = true,
    style: { facade?: FacadeKind; brick?: boolean; fh?: number; roofTop?: string; panels?: boolean; baseAt?: Pt; court?: Pt[]; span?: [number | null, number | null]; open?: boolean; rows?: number; even?: boolean } = {},
  ) {
    const ys = poly.map(([x, z]) => terrainY(x, z));
    // span: 건물의 한 토막만 세울 때의 바닥·꼭대기 높이. open: 아래로 지나갈 수 있는 토막
    const base = style.span?.[0] ?? Math.min(...ys) - 0.4;
    const top = style.span?.[1] ?? (style.baseAt ? terrainY(...style.baseAt) : Math.max(...ys)) + height;
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    if (style.court) {
      // 안쪽 벽이 중정을 보게, 바깥 윤곽과 반대로 도는 순서로 넣어요
      const hole = style.court.map(([x, z]) => new THREE.Vector2(x, -z));
      if (THREE.ShapeUtils.isClockWise(hole) === THREE.ShapeUtils.isClockWise(shape.getPoints())) hole.reverse();
      shape.holes.push(new THREE.Path(hole));
    }
    // 창은 실제 층수만큼만. 언덕 아래로 더 내려가는 벽은 창 없는 기초로 둬요 (층수보다 창 줄이 많아 보이지 않게)
    // even: 창 줄을 가장 낮은 지면까지 고르게 나눠요
    const fh = style.even && style.rows ? (top - Math.min(...ys)) / style.rows : (style.fh ?? FLOOR);
    const foot = windows && style.rows ? Math.max(base, top - style.rows * fh) : base;
    const geo = new THREE.ExtrudeGeometry(shape, { depth: top - foot, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    let side: THREE.Material;
    if (windows) {
      const t = this.facadeTextures(wall, style.facade, style.brick);
      const upright = style.facade === "frame"; // 니콜스관: nichols-wall.ts의 창턱·벽돌 판과 맞아야 해요
      const m = new THREE.MeshStandardMaterial({
        map: this.placedTexture(t.map, top - foot, fh, upright),
        emissive: "#FFC56B",
        emissiveMap: this.placedTexture(t.glow, top - foot, fh, upright),
        emissiveIntensity: 0,
        roughness: 0.85,
      });
      this.sideMats.push(m);
      side = m;
    } else side = mat(wall);
    const roofMat = style.panels
      ? new THREE.MeshStandardMaterial({ color: style.roofTop ?? roof, map: this.panelTexture(), roughness: 0.6 })
      : mat(style.roofTop ?? roof);
    const mesh = new THREE.Mesh(geo, [markSnow(roofMat, style.panels ? 0.45 : 0.9), side]);
    mesh.position.y = foot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (foot > base) {
      const under = new THREE.ExtrudeGeometry(shape, { depth: foot - base, bevelEnabled: false });
      under.rotateX(-Math.PI / 2);
      const wallMat = mat(`#${new THREE.Color(wall).multiplyScalar(0.8).getHexString()}`);
      const footing = new THREE.Mesh(under, wallMat);
      footing.position.y = base - foot;
      footing.castShadow = footing.receiveShadow = true;
      mesh.add(footing);
    }
    this.scene.add(mesh);
    if (!style.open) this.solids.push(poly);
    if (windows && !style.span?.[1]) this.addCornice(poly, top, roof);
    if (style.court) this.addCornice(style.court, top, roof, true);
    return { mesh, top };
  }

  // 지붕 끝선(처마·난간 느낌): 윤곽 둘레의 얇은 띠. 모든 건물 것을 한 덩어리로 합쳐 그려요.
  private addCornice(poly: Pt[], top: number, roof: string, bars = false) {
    const [cx, cz] = centroid(poly);
    const r = Math.max(...poly.map(([x, z]) => Math.hypot(x - cx, z - cz))) || 1;
    const k = 1 + 0.3 / r;
    const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * k, -(cz + (z - cz) * k))));
    // 가운데는 비워 띠 모양으로(지붕 면이 보이도록). 안쪽은 원래 윤곽보다 조금 안으로.
    const ki = 1 - 0.25 / r;
    shape.holes.push(new THREE.Path(poly.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * ki, -(cz + (z - cz) * ki)))));
    // 오목한 윤곽(예: 학생미래인재관)은 줄인 윤곽이 밖으로 나가 지붕을 덮으므로 변마다 띠를 놓아요
    const concave = bars || poly.some(([x, z]) => !inside(poly, cx + (x - cx) * ki, cz + (z - cz) * ki));
    let geo: THREE.BufferGeometry;
    if (concave) {
      const strips = poly.map(([ax, az], i) => {
        const [bx, bz] = poly[(i + 1) % poly.length];
        const bar = new THREE.BoxGeometry(0.4, 0.32, Math.hypot(bx - ax, bz - az) + 0.3);
        bar.rotateY(Math.atan2(bx - ax, bz - az));
        bar.translate((ax + bx) / 2, top + 0.06, (az + bz) / 2);
        return bar;
      });
      geo = mergeGeometries(strips, false) ?? new THREE.BufferGeometry();
      for (const b of strips) b.dispose();
    } else {
      geo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, top - 0.1, 0);
    }
    geo.deleteAttribute("uv");
    const col = new THREE.Color(roof).multiplyScalar(0.82);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.cornices.push(geo.index ? geo.toNonIndexed() : geo);
  }

  private buildCornices() {
    if (!this.cornices.length) return;
    const merged = mergeGeometries(this.cornices, false);
    for (const g of this.cornices) g.dispose();
    this.cornices = [];
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, markSnow(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide }), 0.9));
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildBuilding(b: Building) {
    const poly = GEO.buildings[b.id];
    if (!poly) return;
    const group = new THREE.Group();
    const fh = storey(b);
    const look = { facade: b.facade, brick: b.brick, fh, roofTop: b.roofTop, panels: b.roofPanels, baseAt: b.baseAt, court: b.court, rows: (b.bodyFloors ?? b.floors) + (b.floorsBelow ?? 0), even: b.evenRows };
    // 안드레아관은 가운데 아래가 뚫려 있어, 위 토막과 양쪽 아래 토막으로 나눠 세워요 (사진 4213~4219)
    // 마리아관은 믿음의길 쪽 모서리의 1층이 안으로 물러나 있어요 (사진 4297)
    const gapY = b.id === "andrea" ? Math.max(...poly.map(([x, z]) => terrainY(x, z))) + ANDREA_GAP.floors * fh : b.id === "maria" ? terrainY(...HALL_AT) + HALL_CEIL : null;
    const { mesh, top } = this.extrude(poly, (b.bodyFloors ?? b.floors) * fh, b.wall, b.roof, true, gapY === null ? look : { ...look, span: [gapY, null], open: true });
    this.scene.remove(mesh);
    group.add(mesh);
    if (gapY !== null && b.id === "maria") {
      const part = this.extrude(mariaBase(poly), 0, b.wall, b.roof, true, { ...look, span: [null, gapY] });
      this.scene.remove(part.mesh);
      group.add(part.mesh);
    }
    if (gapY !== null && b.id === "andrea")
      for (const [edge, side] of [[ANDREA_GAP.x[0], -1], [ANDREA_GAP.x[1], 1]]) {
        const part = this.extrude(clipX(poly, edge, side), 0, b.wall, b.roof, true, { ...look, span: [null, gapY], rows: ANDREA_GAP.floors });
        this.scene.remove(part.mesh);
        group.add(part.mesh);
      }
    const ground = top - (b.bodyFloors ?? b.floors) * fh;
    let blockTop = top;
    for (const k of b.blocks ?? []) {
      const own = Math.max(...k.poly.map(([x, z]) => terrainY(x, z)));
      const w = this.extrude(k.poly, ground - own + k.floors * fh, k.wall, k.roof, true, { facade: k.facade, fh, rows: k.floors + (b.floorsBelow ?? 0) });
      this.scene.remove(w.mesh);
      group.add(w.mesh);
      blockTop = Math.max(blockTop, w.top);
    }
    // 같은 건물의 별관(예: 김수환관 동관)
    for (const wing of (GEO.wings?.[b.id] ? [GEO.wings[b.id]] : []) as Pt[][]) {
      const w = this.extrude(wing, (b.wingFloors ?? b.floors) * fh, b.wall, b.roof, true, { ...look, court: undefined, rows: (b.wingFloors ?? b.floors) + (b.floorsBelow ?? 0) });
      this.scene.remove(w.mesh);
      group.add(w.mesh);
    }
    this.tops[b.id] = blockTop;
    let labelY = blockTop;
    const [cx, cz] = centroid(poly);
    const [sx, sz] = bboxSize(poly);
    if (b.tower && b.tower > b.floors) {
      const tw = Math.min(sx, sz) * 0.38;
      const th = (b.tower - b.floors) * fh;
      // 상자 옆면 UV는 0~1이라, 무늬가 늘어나지 않게 탑 크기만큼 반복해요.
      const tt = this.facadeTextures(b.wall, b.facade, b.brick);
      const tmap = tt.map.clone();
      tmap.repeat.set(tw / 1.5, th / fh);
      const tglow = tt.glow.clone();
      tglow.repeat.copy(tmap.repeat);
      const tmat = new THREE.MeshStandardMaterial({
        map: tmap,
        emissive: "#FFC56B",
        emissiveMap: tglow,
        emissiveIntensity: 0,
        roughness: 0.85,
      });
      this.sideMats.push(tmat);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), tmat);
      tower.position.set(cx, top + th / 2, cz);
      tower.castShadow = true;
      group.add(tower);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.3, 0.3, tw + 0.3), mat(b.roof));
      cap.position.set(cx, top + th + 0.15, cz);
      group.add(cap);
      labelY = top + th;
    }
    if (b.dome) {
      const r = Math.min(sx, sz) * 0.46;
      // 낮고 넓은 팔각 지붕 위에 작은 지붕이 하나 더 얹혀요 (2026-12-28 파노라마)
      const rh = r * 0.42;
      const dome = new THREE.Mesh(new THREE.ConeGeometry(r, rh, 8), markSnow(mat(b.roof), 0.9));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, r * 0.11, 8), markSnow(mat(b.roof), 0.9));
      cap.rotation.y = Math.PI / 8;
      cap.position.set(cx, top + rh + r * 0.03, cz);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, r * 0.14, 8), mat("#6E6A5C"));
      neck.position.set(cx, top + rh - r * 0.08, cz);
      group.add(cap, neck);
      dome.rotation.y = Math.PI / 8;
      dome.position.set(cx, top + rh / 2, cz);
      dome.castShadow = true;
      group.add(dome);
      const cross = new THREE.Group();
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.18), mat("#F2E6C9"));
      const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.18), mat("#F2E6C9"));
      hbar.position.y = 0.3;
      cross.add(v, hbar);
      cross.position.set(cx, top + rh + r * 0.07 + 0.8, cz);
      group.add(cross);
      labelY = top + rh + r * 0.07 + 1.6;
    }
    group.traverse((o) => {
      o.userData.buildingId = b.id;
      if (b.id === MEMO_BUILDING) o.userData.memoBuilding = true;
    });
    this.pickables.push(group);
    this.scene.add(group);
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) this.walls.add(o, b.id);
    });
    const kind = b.id === MEMO_BUILDING ? "memo" : "building";
    const label = b.id === MEMO_BUILDING ? `${b.shortName} · 응원 메모` : b.shortName;
    // 중정이 있으면 이름표가 중정을 덮지 않게 남쪽 지붕 위에 둬요
    const south = (p: Pt[]) => Math.max(...p.map(([, z]) => z));
    const lz = b.court ? (south(b.court) + south(poly)) / 2 : cz;
    this.addLabel(label, new THREE.Vector3(cx, labelY + (b.court ? 0.6 : 1.6), lz), kind).userData.of = b.id;
  }

  private gatePanelTexture(withName: boolean) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 760;
    const ctx = c.getContext("2d")!;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const draw = (img?: HTMLImageElement) => {
      ctx.fillStyle = "#22389A";
      ctx.fillRect(0, 0, 128, 760);
      if (!withName) {
        tex.needsUpdate = true;
        return;
      }
      if (img) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(18, 34, 92, 70);
        ctx.drawImage(img, 22, 38, 84, 62);
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 76px 'KoddiUD OnGothic', 'Apple SD Gothic Neo', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      [..."가톨릭대학교"].forEach((ch, i) => ctx.fillText(ch, 64, 180 + i * 94));
      tex.needsUpdate = true;
    };
    draw();
    if (withName) {
      const img = new Image();
      img.onload = () => draw(img);
      img.src = "/assets/cuk-emblem.png";
    }
    return tex;
  }

  // 왼쪽 기둥의 영문 글귀(세로로 눕혀 씀)
  private gateSpiritTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 760;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#22389A";
    ctx.fillRect(0, 0, 128, 760);
    ctx.fillStyle = "#EDEFF5";
    ctx.save();
    ctx.translate(60, 380);
    ctx.rotate(Math.PI / 2);
    ctx.font = "italic 600 50px 'KoddiUD OnGothic', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Far Reaching Spirit", 0, 0);
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildGate() {
    // 바깥에서 볼 때 오른쪽 기둥에만 엠블럼과 교명, 왼쪽은 남색 띠만
    const fwd: Pt = [-gateOut[0], -gateOut[1]];
    const right: Pt = [-fwd[1], fwd[0]];
    const yaw = Math.atan2(gateOut[0], gateOut[1]);
    const stone = mat("#DAD7D0");
    const plainMat = new THREE.MeshStandardMaterial({ map: this.gatePanelTexture(false), roughness: 0.55 });
    const nameMat = new THREE.MeshStandardMaterial({ map: this.gatePanelTexture(true), roughness: 0.55 });
    const spiritMat = new THREE.MeshStandardMaterial({ map: this.gateSpiritTexture(), roughness: 0.55 });
    const gateGroup = new THREE.Group();
    for (const [x, z] of GEO.gate) {
      const isRight = (x - gateMid[0]) * right[0] + (z - gateMid[1]) * right[1] > 0;
      const y = terrainY(x, z);
      if (!isRight) {
        // 왼쪽 기둥 바깥으로 인도를 두고 붉은 벽돌 담장과 생울타리 (사진 4050)
        const len = 5.6;
        // 창업보육센터 앞(길 쪽)으로 살짝 내어 세워요
        const wx = x - right[0] * (len / 2 + 2.4) + gateOut[0] * 1.3;
        const wz = z - right[1] * (len / 2 + 2.4) + gateOut[1] * 1.3;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 0.6), mat("#9A4B3C"));
        const hedge = shrubMesh("#4F7F3B", hedgeBox(0, -0.4, 0, len - 0.2, 0.8, 1.1));
        const wg = new THREE.Group();
        wall.position.y = 0.55;
        hedge.position.set(0, 1.45, 0.25);
        wall.castShadow = hedge.castShadow = true;
        wg.add(wall, hedge);
        wg.position.set(wx, terrainY(wx, wz) - 0.1, wz);
        wg.rotation.y = Math.atan2(-right[1], right[0]);
        this.scene.add(wg);
        const ex = right[0] * (len / 2);
        const ez = right[1] * (len / 2);
        const nx = fwd[0] * 0.5;
        const nz = fwd[1] * 0.5;
        this.solids.push([
          [wx - ex - nx, wz - ez - nz],
          [wx + ex - nx, wz + ez - nz],
          [wx + ex + nx, wz + ez + nz],
          [wx - ex + nx, wz - ez + nz],
        ]);
      } else {
        // 오른쪽 기둥 옆 낮은 기둥과 벽돌 담
        const sx = x + right[0] * 2.7;
        const sz = z + right[1] * 2.7;
        const low = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.5, 0.8), stone);
        post.position.y = 1.25;
        const capS = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 0.92), mat("#C9C5BC"));
        capS.position.y = 2.55;
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.1), mat("#22389A"));
        face.position.set(0, 1.25, 0.41);
        const brick = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 0.5), mat("#9A4B3C"));
        brick.position.set(2.3, 0.6, 0);
        const bush = shrubMesh("#4F7F3B", bushShape(1, 2));
        bush.position.set(2.4, 1.6, -0.9);
        post.castShadow = brick.castShadow = bush.castShadow = true;
        low.add(post, capS, face, brick, bush);
        low.position.set(sx, terrainY(sx, sz) - 0.15, sz);
        low.rotation.y = yaw;
        gateGroup.add(low);
        this.addPost(sx + right[0] * 2.4 + fwd[0] * 0.9, sz + right[1] * 2.4 + fwd[1] * 0.9, 1);
        const q = (u: number, v: number): Pt => [sx + right[0] * u + fwd[0] * v, sz + right[1] * u + fwd[1] * v];
        this.solids.push([q(-0.85, -0.4), q(3.8, -0.4), q(3.8, 0.4), q(-0.85, 0.4)]);
      }
      const g = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.6, 1.1), stone);
      pillar.position.y = 2.3;
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.24), mat("#C9C5BC"));
      cap.position.y = 4.68;
      // 돌을 층층이 쌓은 줄눈
      for (let k = 1; k < 12; k++) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.025, 1.12), mat("#B5B0A6"));
        seam.position.y = k * 0.385;
        g.add(seam);
      }
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 4.2), isRight ? nameMat : spiritMat);
      panel.position.set(0, 2.4, 0.57);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 3.9), plainMat);
      back.position.set(0, 2.45, -0.57);
      back.rotation.y = Math.PI;
      g.add(pillar, cap, panel, back);
      g.position.set(x, y - 0.2, z);
      g.rotation.y = yaw;
      gateGroup.add(g);
      this.solids.push([
        [x - 0.7, z - 0.7],
        [x + 0.7, z - 0.7],
        [x + 0.7, z + 0.7],
        [x - 0.7, z + 0.7],
      ]);
    }
    gateGroup.traverse((o) => {
      o.userData.buildingId = "gate";
    });
    this.pickables.push(gateGroup);
    this.scene.add(gateGroup);
    this.addLabel("정문", new THREE.Vector3(gateMid[0], terrainY(...gateMid) + 6.2, gateMid[1]));
    for (const s of [-1, 1]) {
      const x = gateMid[0] + right[0] * 4 * s + fwd[0] * 2;
      const z = gateMid[1] + right[1] * 4 * s + fwd[1] * 2;
      this.addLamp(x, z);
    }
  }

  // 기준점 둘레에서 원하는 높이 단계에 있는, 막히지 않은 가장 가까운 지점
  private levelExit(from: Pt, level: number): THREE.Vector3 {
    for (let r = 1; r < 40; r += 0.4) {
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const x = from[0] + Math.cos(a) * r;
        const z = from[1] + Math.sin(a) * r;
        if (levelAt(x, z) === level && !this.blocked(x, z) && !this.solids.some((p) => edgeDist(p, x, z) < 1.4)) {
          return new THREE.Vector3(x, terrainY(x, z), z);
        }
      }
    }
    return new THREE.Vector3(from[0], terrainY(from[0], from[1]), from[1]);
  }

  private buildElevator(cfg: Lift) {
    const poly = GEO.buildings[cfg.building];
    if (!poly) return;
    const at = (p: Pt) => new THREE.Vector3(p[0], terrainY(p[0], p[1]), p[1]);
    const anchor: Pt = cfg.shaftAt ?? centroid(poly);
    let high: THREE.Vector3;
    if (cfg.bridge) high = new THREE.Vector3(cfg.highAt![0], BRIDGE.y, cfg.highAt![1]);
    else if (cfg.highAt) high = at(cfg.highAt);
    else if (cfg.id === "kimsuhwan" && GEO.buildings.church && GEO.buildings.andrea) {
      const ca = centroid(GEO.buildings.church);
      const cb = centroid(GEO.buildings.andrea);
      high = exitToward(poly, [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2]);
    } else high = this.levelExit(anchor, cfg.lowLevel + 1);
    const low = cfg.lowAt ? at(cfg.lowAt) : this.levelExit(anchor, cfg.lowLevel);
    const side = cfg.side && at(cfg.side.at);
    this.lifts.push({ cfg, low, high, side, armed: { up: true, down: true } });
    if (cfg.side && side) this.addLabel(cfg.side.label, new THREE.Vector3(side.x, side.y + 2.9, side.z), "lift");

    this.addLabel(cfg.highLabel, new THREE.Vector3(high.x, high.y + 2.6, high.z), "lift");
    if (cfg.bridge) {
      // 높은 탑 안에 있어 지붕 위 승강기 탑 대신 1층 타는 곳에 이름을 붙여요
      this.addLabel(cfg.name, new THREE.Vector3(low.x, low.y + 2.6, low.z), "lift");
      return;
    }

    const glass = new THREE.MeshStandardMaterial({ color: "#8FC4EE", transparent: true, opacity: 0.72, roughness: 0.2, emissive: "#3B78C2", emissiveIntensity: 0.25 });
    let sx: number;
    let sz: number;
    let base: number;
    let h: number;
    {
      // 캠퍼스맵 승강기 자리: 건물 지붕 위로 승강기 탑이 솟아 보여요
      const roof =
        cfg.id === "kimsuhwan"
          ? this.tops.convention // 정문 쪽 승강기는 유리 다리 건너 동관에 있어요
          : this.tops[cfg.building];
      [sx, sz] = anchor;
      base = low.y - 0.3;
      h = roof - base + 1.3;
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.4), glass);
    shaft.position.set(sx, base + h / 2, sz);
    shaft.castShadow = true;
    shaft.userData.buildingId = cfg.building;
    this.scene.add(shaft);
    this.addLabel(cfg.name, new THREE.Vector3(sx, base + h + 1, sz), "lift");
  }

  // 엘리베이터(파랑)와 실내를 둘러볼 수 있는 건물(초록)의 출입문 앞 바닥 표시. 계단 위 높이를 알아야 해서 시설을 다 놓은 뒤에 그려요
  private buildEntries() {
    const pads = this.lifts.flatMap((l) => [{ p: l.low, r: LIFT_R }, { p: l.high, r: LIFT_R }, ...(l.side ? [{ p: l.side, r: l.cfg.side!.r }] : [])]);
    for (const { p, r } of pads) {
      if (!this.onBridge(p)) p.y = this.surfaceY(p.x, p.z);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: "#3B78C2", transparent: true, opacity: 0.45, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(p.x, p.y + 0.11, p.z);
      this.scene.add(pad);
    }
    for (const d of NICHOLS_DOORS) {
      const [x, z] = d.at;
      const y = this.surfaceY(x, z);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(PASS_R, 24), new THREE.MeshBasicMaterial({ color: "#7A4FC2", transparent: true, opacity: 0.55, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, y + 0.08, z);
      this.scene.add(pad);
      this.doors.push({ id: d.id, at: new THREE.Vector3(x, y, z), armed: true });
      if (d.id === "east") this.addLabel("니콜스관 1층 동쪽 옆문 · 안으로 통과", new THREE.Vector3(x, y + 2.1, z), "lift");
    }
    for (const e of INDOOR_ENTRIES) {
      const [x, z] = e.at;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(ENTRY_R, 24), new THREE.MeshBasicMaterial({ color: "#1FA45B", transparent: true, opacity: 0.55, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, this.surfaceY(x, z) + 0.06, z);
      this.scene.add(pad);
      this.entries.push({ id: e.id, x, z, armed: true });
    }
  }

  // 엘리베이터를 타지 않고 걸어서 오르내리는 흰색 야외 계단
  private buildStairs() {
    for (const cfg of STAIRS) {
      const [ax, az] = cfg.from;
      const [bx, bz] = cfg.to;
      const [ex, ez] = cfg.landing ?? cfg.to;
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      const yaw = Math.atan2(dx, dz);
      const totalLen = Math.hypot(ex - ax, ez - az) || len;
      const y0 = terrainY(ax, az);
      const y1 = terrainY(ex, ez) + (cfg.rise ?? 0);
      const base = Math.min(y0, y1 - (cfg.rise ?? 0)) - 0.6;

      this.stairZones.push({ cfg, ax, az, bx, bz, ex, ez, ux, uz, len, totalLen, y0, y1 });

      const stepGeos: THREE.BufferGeometry[] = [];
      const noseGeos: THREE.BufferGeometry[] = []; // 단 끝 줄: 위에서 내려다봐도 비탈이 아니라 계단으로 보이게
      const tread = len / cfg.steps;
      for (let i = 0; i < cfg.steps; i++) {
        const t = (i + 0.5) / cfg.steps;
        const topY = y0 + ((y1 - y0) * (i + 1)) / cfg.steps;
        const h = Math.max(0.2, topY - base);
        const g = new THREE.BoxGeometry(cfg.width, h, tread + 0.04);
        g.rotateY(yaw);
        g.translate(ax + dx * t, base + h / 2, az + dz * t);
        stepGeos.push(g.index ? g.toNonIndexed() : g);
        const nose = new THREE.BoxGeometry(cfg.width, 0.03, 0.07);
        nose.rotateY(yaw);
        const edge = i * tread + 0.02;
        nose.translate(ax + ux * edge, topY, az + uz * edge);
        noseGeos.push(nose);
      }
      if (cfg.landing) {
        const landLen = Math.hypot(ex - bx, ez - bz) + 0.12;
        // 비탈진 땅이 참 한쪽을 비스듬히 덮지 않게 네 귀퉁이 중 높은 땅에 맞춰요. 차이가 크면 그대로 둬요
        const high = Math.max(...[-1, 1].flatMap((d) => [[bx + (ex - bx) * 0.35, bz + (ez - bz) * 0.35], [ex, ez]].map(([px, pz]) => paveY(px - uz * d * (cfg.width / 2), pz + ux * d * (cfg.width / 2)))));
        const lh = Math.max(0.3, (high < y1 + 0.1 ? Math.max(y1, high + 0.02) : y1) - base);
        const lg = new THREE.BoxGeometry(cfg.width, lh, landLen);
        lg.rotateY(yaw);
        lg.translate((bx + ex) / 2, base + lh / 2, (bz + ez) / 2);
        stepGeos.push(lg.index ? lg.toNonIndexed() : lg);
      }
      const mergedSteps = mergeGeometries(stepGeos, false);
      for (const g of stepGeos) g.dispose();

      const railGeos: THREE.BufferGeometry[] = [];
      const railH = 0.42;
      const slopeLen = Math.hypot(len, y1 - y0);
      const pitch = Math.atan2(y1 - y0, len);
      const rx = -uz;
      const rz = ux;
      for (const side of [-1, 1]) {
        const off = side * (cfg.width / 2 + 0.05);
        // 경사 손잡이
        const bar = new THREE.BoxGeometry(0.08, 0.08, slopeLen);
        bar.rotateX(-pitch);
        bar.rotateY(yaw);
        bar.translate(ax + dx * 0.5 + rx * off, (y0 + y1) / 2 + railH, az + dz * 0.5 + rz * off);
        railGeos.push(bar.index ? bar.toNonIndexed() : bar);
        // 난간 기둥
        for (const t of [0.05, 0.35, 0.68, 0.98]) {
          const py = y0 + (y1 - y0) * t;
          const post = new THREE.BoxGeometry(0.08, railH + 0.1, 0.08);
          post.rotateY(yaw);
          post.translate(ax + dx * t + rx * off, py + railH / 2, az + dz * t + rz * off);
          railGeos.push(post.index ? post.toNonIndexed() : post);
        }
      }
      const mergedRails = mergeGeometries(railGeos, false);
      for (const g of railGeos) g.dispose();

      const group = new THREE.Group();
      if (mergedSteps) {
        const mesh = new THREE.Mesh(mergedSteps, mat(cfg.look === "granite" ? "#8F9498" : cfg.look === "brick" ? "#B9714F" : "#F5F4F0", { roughness: 0.78 }));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      const mergedNoses = mergeGeometries(noseGeos, false);
      for (const g of noseGeos) g.dispose();
      if (mergedNoses) {
        const noses = new THREE.Mesh(mergedNoses, mat(cfg.look === "granite" ? "#4A4F53" : cfg.look === "brick" ? "#74402B" : "#A9AFB5", { roughness: 0.85 }));
        noses.receiveShadow = true;
        group.add(noses);
      }
      if (mergedRails) {
        const rail = new THREE.Mesh(mergedRails, mat("#DDE1E6", { roughness: 0.55, metalness: 0.12 }));
        rail.castShadow = true;
        group.add(rail);
      }
      group.traverse((o) => {
        o.userData.stairId = cfg.id;
      });
      this.scene.add(group);
      this.pickables.push(group);
      this.addLabel(cfg.label, new THREE.Vector3(ax + dx * 0.5, (y0 + y1) / 2 + 1.9, az + dz * 0.5), "lift");
    }
  }

  // 2026-12-23 현장 사진으로 더한 것: 벽돌 계단, 급경사 오르막 표시, 도서관 경사로, 클러스터 입구, 야외 테이블, 시계탑, 게양대, 글자 조형물
  private buildPhotoDetails() {
    const parts = new Map<string, THREE.BufferGeometry[]>();
    const put = (hex: string, g: THREE.BufferGeometry) => {
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      const list = parts.get(hex);
      if (list) list.push(flat);
      else parts.set(hex, [flat]);
    };
    // 바닥 위 상자: y는 상자 아랫면
    const box = (hex: string, w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.rotateY(yaw);
      g.translate(x, y + h / 2, z);
      put(hex, g);
    };
    const flush = (setup?: (m: THREE.Mesh) => void) => {
      for (const [hex, list] of parts) {
        const merged = mergeGeometries(list, false);
        for (const g of list) g.dispose();
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mat(hex));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        setup?.(mesh);
        this.scene.add(mesh);
      }
      parts.clear();
    };

    const pts = BRICK_STAIRS.points; // 계단은 maria-hill.ts에서 만들어요
    const [lx, lz] = pts[3];
    this.addLabel(BRICK_STAIRS.label, new THREE.Vector3(lx, terrainY(lx, lz) + 2.2, lz), "lift");

    // 급경사 오르막: 방향 화살표와 안내
    const [[sx, sz], [ex, ez]] = STEEP_DRIVE.points;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = sx + (ex - sx) * t;
      const z = sz + (ez - sz) * t;
      const cone = new THREE.ConeGeometry(0.42, 0.85, 3);
      cone.rotateX(Math.PI / 2);
      cone.rotateY(Math.atan2(ex - sx, ez - sz));
      cone.scale(1, 0.25, 1);
      cone.rotateZ(-Math.atan2(CLUSTER_LOT.y - terrainY(sx, sz), sx - ex)); // 오르막에 눕혀요
      cone.translate(x, lotDriveY(x, terrainY, z) + 0.14, z);
      put("#FFFFFF", cone);
    }
    this.addLabel(STEEP_DRIVE.label, new THREE.Vector3((sx + ex) / 2, terrainY((sx + ex) / 2, sz) + 2, sz), "lift");

    // 도서관 뒤쪽 경사로: 판과 양쪽 난간
    const [rx, rz0] = LIBRARY_RAMP.from;
    const rz1 = LIBRARY_RAMP.to[1];
    const rn = 8;
    this.walkways.push({ pts: [LIBRARY_RAMP.from, LIBRARY_RAMP.to], half: 0.5, lift: 0.03 });
    for (let k = 0; k < rn; k++) {
      const z = rz0 + ((rz1 - rz0) * (k + 0.5)) / rn;
      const y = terrainY(rx, z);
      const d = Math.abs(rz1 - rz0) / rn;
      box("#CFCFC8", 1.04, 0.12, d + 0.02, rx, y - 0.09, z);
      for (const o of [-0.55, 0.55]) {
        box("#9AA3AD", 0.05, 0.05, d + 0.04, rx + o, y + 0.42, z);
        if (k % 2 === 0) box("#9AA3AD", 0.05, 0.45, 0.05, rx + o, y, z);
      }
    }
    // 흡연구역 (사진 3984 오른쪽): 미카엘관 벽에 붙은 지붕, 초록 유리 벽, 재떨이
    const [mx, mz] = SMOKING_AREA.at;
    const my = terrainY(mx, mz);
    box("#6B7178", 1.15, 0.07, 2.4, mx, my + 1.55, mz);
    box("#4C5258", 1.2, 0.05, 2.45, mx, my + 1.62, mz);
    for (const ox of [-0.5, 0.5]) for (const oz of [-1.12, 1.12]) box("#8B9299", 0.06, 1.55, 0.06, mx + ox, my, mz + oz);
    box("#3F8F4E", 0.04, 1.15, 2.18, mx - 0.5, my + 0.3, mz);
    for (const oz of [-1.12, 1.12]) box("#3F8F4E", 0.94, 1.15, 0.04, mx, my + 0.3, mz + oz);
    box("#F4F6F4", 0.02, 0.4, 0.4, mx - 0.46, my + 0.9, mz);
    box("#C8352F", 0.02, 0.07, 0.3, mx - 0.445, my + 1.07, mz);
    box("#A7AEB4", 0.22, 0.62, 0.22, mx + 0.3, my, mz + 1.4);
    box("#3A3F45", 0.24, 0.05, 0.24, mx + 0.3, my + 0.62, mz + 1.4);
    this.props.push([[mx - 0.55, mz - 1.16], [mx + 0.5, mz - 1.16], [mx + 0.5, mz - 1.08], [mx - 0.45, mz - 1.08], [mx - 0.45, mz + 1.08], [mx + 0.5, mz + 1.08], [mx + 0.5, mz + 1.16], [mx - 0.55, mz + 1.16]]);
    this.addPost(mx + 0.3, mz + 1.4, 0.32);
    this.addLabel(SMOKING_AREA.label, new THREE.Vector3(mx, my + 2.7, mz), "lift");
    // 계단 양옆 화단(실제로 지나갈 수 없는 곳이라 막아요)
    this.props.push(
      [[19.2, -43], [20.1, -43], [20.1, -39.8], [19.2, -39.8]],
      [[22.95, -43], [24, -43], [24, -39.9], [22.95, -39.9]],
    );
    for (let k = 0; k < 4; k++) {
      for (const sx of [19.75, 23.35]) {
        const z = -42.8 + k * 0.95;
        const bush = bushShape(0.5, k + sx);
        bush.scale(0.9, 0.85, 1.05);
        bush.translate(sx, terrainY(sx, z) + 0.22, z);
        this.scene.add(shrubMesh(k % 2 ? "#6E9A5B" : "#5C8A52", bush));
      }
    }
    this.addLabel(LIBRARY_RAMP.label, new THREE.Vector3(rx, terrainY(rx, rz1) + 2, rz1), "lift");

    // 다솜길 야외 테이블: 차도 남쪽 난간 안쪽에 세로로 두 줄(4개), 학생미래인재관 정문 건너편 보도 (사진 4008·4011·4012)
    const spots: Pt[] = [[13, -2.2], [15.5, -2.2], [12.7, 0.3], [15.2, 0.3]];
    for (const [x, z] of spots) this.addTable(x, z, Math.PI / 2, 0, "#6B5847");
    for (const [x, z] of [[2.7, -4], [4.7, -4]] as Pt[]) this.addTable(x, z, 0, 0, "#6B5847");

    flush();
  }

  // 북동쪽 스탠드(구간 s 33~35.4, t -0.4~19) 맨 윗단 가운데와 운동장을 바라보는 방향
  private get farStand() {
    const at = (s: number, t: number): Pt => [34.5 + 0.8367 * s + 0.5476 * t, -5 - 0.5476 * s + 0.8367 * t];
    const [x, z] = at(35.2, 9.3);
    return { x, z, y: terrainY(...at(34.2, 9.3)) + 1.05, yaw: Math.atan2(-0.8367, 0.5476) };
  }

  // 사진을 보고 만든 상징물: 플루트 부는 동상, 시계탑, 국기게양대, 두 갈래 가로등, 벤치, 성모동산 단상과 '가톨릭대학교' 글자
  private buildLandmarks() {
    const parts = new Map<string, THREE.BufferGeometry[]>();
    const base = new THREE.Matrix4();
    const place = (x: number, y: number, z: number, yaw = 0) => {
      base.makeRotationY(yaw);
      base.setPosition(x, y, z);
    };
    const put = (hex: string, g: THREE.BufferGeometry) => {
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      flat.deleteAttribute("uv");
      flat.applyMatrix4(base);
      const list = parts.get(hex);
      if (list) list.push(flat);
      else parts.set(hex, [flat]);
    };
    // y는 상자 아랫면
    const box = (hex: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y + h / 2, z);
      put(hex, g);
    };
    const ball = (hex: string, r: number, x: number, y: number, z: number, sy = 1) => {
      const g = new THREE.IcosahedronGeometry(r, 1);
      g.scale(1, sy, 1);
      g.translate(x, y, z);
      put(hex, g);
    };
    const up = new THREE.Vector3(0, 1, 0);
    // 두 점을 잇는 둥근 막대(ra: 시작 굵기, rb: 끝 굵기)
    const rod = (hex: string, a: number[], b: number[], ra: number, rb = ra, seg = 7) => {
      const va = new THREE.Vector3(...(a as [number, number, number]));
      const dir = new THREE.Vector3(...(b as [number, number, number])).sub(va);
      const len = dir.length();
      const g = new THREE.CylinderGeometry(rb, ra, len, seg);
      g.translate(0, len / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
      g.translate(va.x, va.y, va.z);
      put(hex, g);
    };
    const ground = (x: number, z: number) => terrainY(x, z);

    // ① 플루트 부는 동상 (사진 3986·3990): 돌 받침, 긴 치마, 옆으로 든 플루트. 앞 = +z, 멀리서도 보이게 실제보다 조금 크게
    {
      const [x, z] = [23.2, -34.2];
      this.props.push([[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]]);
      const bronze = "#4F8274";
      place(x, ground(x, z), z, Math.PI + 0.2);
      box("#BDBBB3", 0.72, 0.5, 0.62, 0, -0.1, 0);
      box("#CFCDC6", 0.8, 0.07, 0.7, 0, 0.4, 0);
      const lift = new THREE.Matrix4().makeTranslation(0, 0.47, 0);
      base.multiply(lift);
      ball(bronze, 0.27, 0, 0.02, 0, 0.22);
      for (const [fx, fz, kx, kz] of [[-0.09, 0.05, -0.08, 0.02], [0.1, -0.08, 0.07, -0.02]]) {
        rod(bronze, [fx, 0.05, fz], [kx, 0.42, kz], 0.045, 0.07);
        box(bronze, 0.075, 0.05, 0.17, fx, 0.04, fz + 0.04);
      }
      const gown = new THREE.LatheGeometry(
        [[0.0, 0.3], [0.21, 0.3], [0.235, 0.36], [0.2, 0.52], [0.195, 0.72], [0.185, 0.82], [0.125, 0.98], [0.15, 1.1], [0.165, 1.19], [0.12, 1.25], [0.05, 1.28], [0, 1.28]].map(([r, y]) => new THREE.Vector2(r, y)),
        10,
      );
      gown.scale(1, 1, 0.8);
      put(bronze, gown);
      // 바람에 뒤로 날리는 치맛단
      const hem = new THREE.ConeGeometry(0.27, 0.42, 9, 1, true);
      hem.scale(1, 1, 0.75);
      hem.rotateX(0.16);
      hem.translate(0.03, 0.43, -0.05);
      put(bronze, hem);
      rod(bronze, [0, 1.24, 0], [0, 1.36, 0.02], 0.05, 0.045);
      ball(bronze, 0.105, 0, 1.44, 0.03, 1.2);
      ball(bronze, 0.115, 0, 1.48, -0.015, 0.95);
      ball(bronze, 0.055, 0, 1.46, -0.13);
      // 오른팔·왼팔(팔꿈치에서 꺾어 플루트를 받쳐요)
      rod(bronze, [-0.16, 1.18, 0], [-0.38, 1.08, 0.12], 0.05, 0.042);
      rod(bronze, [-0.38, 1.08, 0.12], [-0.45, 1.37, 0.2], 0.042, 0.03);
      ball(bronze, 0.045, -0.45, 1.39, 0.2);
      rod(bronze, [0.16, 1.18, 0], [0.2, 1.02, 0.2], 0.05, 0.042);
      rod(bronze, [0.2, 1.02, 0.2], [-0.12, 1.34, 0.19], 0.042, 0.03);
      ball(bronze, 0.045, -0.13, 1.36, 0.19);
      rod("#3F6C60", [0.13, 1.37, 0.14], [-0.68, 1.46, 0.23], 0.02);
    }

    // ② 시계탑 (사진 3992): 돌 받침, 홈이 있는 금속 기둥, 네 면 시계
    {
      const [x, z] = [36, -30.8];
      this.props.push([[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]]);
      place(x, ground(x, z), z, 0.25);
      box("#C4C2BA", 0.95, 0.3, 0.95, 0, -0.12, 0);
      box("#D8D6CF", 0.8, 0.07, 0.8, 0, 0.18, 0);
      box("#7E858A", 0.3, 3.3, 0.3, 0, 0.25, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("#B9BEC1", 0.12, 3.3, 0.12, sx * 0.14, 0.25, sz * 0.14);
      box("#D9DBD8", 0.36, 0.14, 0.03, 0, 1.95, 0.2);
      box("#A9AEB0", 0.66, 0.06, 0.66, 0, 2.42, 0);
      box("#D7D7CF", 0.6, 0.62, 0.6, 0, 2.48, 0);
      box("#A9AEB0", 0.66, 0.06, 0.66, 0, 3.1, 0);
      box("#D7D7CF", 0.42, 0.05, 0.42, 0, 3.55, 0);
      const turned = base.clone();
      for (let f = 0; f < 4; f++) {
        base.copy(turned).multiply(new THREE.Matrix4().makeRotationY((f * Math.PI) / 2));
        box("#8E9496", 0.56, 0.56, 0.03, 0, 2.51, 0.305);
        box("#FBFAF4", 0.5, 0.5, 0.03, 0, 2.54, 0.315);
        for (let h = 0; h < 12; h++) {
          const a = (h / 12) * Math.PI * 2;
          const big = h % 3 === 0;
          const s = big ? 0.045 : 0.025;
          box("#33373D", s, s, 0.012, Math.sin(a) * 0.2, 2.79 + Math.cos(a) * 0.2 - s / 2, 0.334);
        }
        for (const [a, len, w] of [[(2.57 / 12) * Math.PI * 2, 0.11, 0.02], [(34 / 60) * Math.PI * 2, 0.17, 0.013]]) {
          rod("#1F2329", [0, 2.79, 0.34], [Math.sin(a) * len, 2.79 + Math.cos(a) * len, 0.34], w, w * 0.6, 4);
        }
        ball("#1F2329", 0.022, 0, 2.79, 0.342);
      }
      // 옆 안내판과 노란 차단대
      place(x - 1, ground(x - 1, z + 0.7), z + 0.7, 0.25);
      box("#8D959D", 0.26, 1.1, 0.1, 0, 0, 0);
      box("#2F5FB3", 0.28, 0.22, 0.12, 0, 0.95, 0);
      box("#F3F5F7", 0.2, 0.26, 0.13, 0, 0.64, 0);
      place(x + 1.2, ground(x + 1.2, z + 1.1), z + 1.1, 0.1);
      box("#F0B92B", 1, 0.09, 0.09, 0, 0.32, 0);
      box("#F0B92B", 0.09, 0.32, 0.09, 0.32, 0, 0);
      this.addPost(x - 1, z + 0.7, 0.33);
      this.props.push([[x + 0.7, z + 1.1], [x + 1.7, z + 1], [x + 1.7, z + 1.1], [x + 0.7, z + 1.2]]);
    }

    // ③ 국기게양대 (사진 3993): 위로 가늘어지는 깃대, 둥근 꼭지, 늘어진 깃발
    ["#F2F3F4", "#F2F3F4", "#27356B"].forEach((flag, k) => {
      const x = 24.6 + k * 1.15;
      const z = -31.4;
      const h = 4.4 + k * 0.35;
      place(x, ground(x, z), z, 0.4);
      rod("#C4C2BA", [0, -0.1, 0], [0, 0.12, 0], 0.17, 0.15, 8);
      rod("#D3D7DB", [0, 0.1, 0], [0, h, 0], 0.05, 0.028, 8);
      ball("#B99A4B", 0.065, 0, h + 0.05, 0);
      this.addPost(x, z, 0.35);
      const cloth = new THREE.BufferGeometry();
      const t = h - 0.12;
      const v = [[0.03, t, 0], [0.22, t - 0.28, 0.07], [0.03, t - 0.62, 0], [0.34, t - 0.92, -0.04], [0.12, t - 1.12, 0.05]];
      const tri = [[0, 2, 1], [2, 3, 1], [2, 4, 3]];
      const arr: number[] = [];
      for (const [a, b, c] of tri) arr.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[b]);
      cloth.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
      cloth.computeVertexNormals();
      put(flag, cloth);
    });

    // ④ 두 갈래 가로등 (사진 3991)과 광장 벤치·돌 볼라드
    const globes: THREE.BufferGeometry[] = [];
    for (const [x, z, yaw] of [[27.8, -30.6, 0.2], [37, -35.3, -0.1], [18.6, -34.5, 1.4]]) {
      place(x, ground(x, z), z, yaw);
      base.scale(new THREE.Vector3(FIT, FIT, FIT));
      const iron = "#5A4236";
      rod(iron, [0, 0, 0], [0, 0.35, 0], 0.13, 0.08, 8);
      this.addPost(x, z, 0.33);
      rod(iron, [0, 0.35, 0], [0, 1.75, 0], 0.055, 0.045, 8);
      rod(iron, [0, 1.72, 0], [0, 1.86, 0], 0.1, 0.05, 8);
      rod(iron, [0, 1.86, 0], [0, 2.25, 0], 0.035, 0.02, 6);
      rod(iron, [-0.42, 2.12, 0], [0.42, 2.12, 0], 0.022, 0.022, 5);
      for (const s of [-1, 1]) {
        rod(iron, [s * 0.4, 1.98, 0], [s * 0.4, 2.12, 0], 0.09, 0.03, 8);
        const g = new THREE.IcosahedronGeometry(0.16, 1);
        g.translate(s * 0.4, 1.87, 0);
        g.applyMatrix4(base);
        globes.push(g);
      }
    }
    const bulbs = mergeGeometries(globes, false);
    for (const g of globes) g.dispose();
    if (bulbs) this.scene.add(new THREE.Mesh(bulbs, this.lampMat));
    this.addBench(21.8, -32.9, -Math.PI / 2);
    this.addBench(28.8, -31.9, 0);
    this.addBench(36.3, -33.4, -Math.PI / 2);
    this.addBench(17.4, -36.2, Math.PI / 2);
    for (let x = 29; x <= 34; x += 1) {
      const z = -29.4;
      place(x, ground(x, z), z);
      box("#CBC8BF", 0.3, 0.27, 0.3, 0, 0, 0);
      this.addPost(x, z, 0.35);
    }

    // ⑤ 성모동산 단상 (캠퍼스맵 회색 자리, 사진 4015·4016): 앞이 언덕 쪽(+z)인 나무 무대, 뒤쪽 X자 난간, 흰 글자
    {
      const yaw = Math.atan2(0.359, -0.933);
      const corners: Pt[] = [[2.7, 14.3], [9.2, 16.8], [10.8, 12.7], [4.2, 10.3]];
      const [cx, cz] = centroid(corners);
      const ys = corners.map(([x, z]) => ground(x, z));
      const top = Math.max(...ys) + 0.05;
      const drop = top - Math.min(...ys) + 0.3;
      place(cx, top, cz, yaw);
      const W = 6.9;
      const D = 4.2;
      // 앞쪽이 완만하게 휜 무대 판
      const outline = new THREE.Shape();
      outline.moveTo(-W / 2, D / 2);
      outline.lineTo(W / 2, D / 2);
      outline.lineTo(W / 2 - 0.1, -D / 2 + 0.35);
      outline.quadraticCurveTo(0, -D / 2 - 0.35, -W / 2 + 0.1, -D / 2 + 0.35);
      const deck = new THREE.ExtrudeGeometry(outline, { depth: drop, bevelEnabled: false, curveSegments: 10 });
      deck.rotateX(-Math.PI / 2);
      deck.translate(0, -drop, 0);
      put("#5B4A41", deck);
      // 판자 줄눈
      for (let k = 1; k < 9; k++) box("#46382F", W - 0.3, 0.012, 0.03, 0, 0.002, -D / 2 + 0.2 + k * 0.4);
      // 뒤·옆 난간
      const wood = "#4A3A31";
      const rail = (ax: number, az: number, bx: number, bz: number) => {
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.75));
        rod(wood, [ax, 0.42, az], [bx, 0.42, bz], 0.028, 0.028, 5);
        rod(wood, [ax, 0.06, az], [bx, 0.06, bz], 0.022, 0.022, 5);
        for (let k = 0; k <= n; k++) {
          const px = ax + ((bx - ax) * k) / n;
          const pz = az + ((bz - az) * k) / n;
          box(wood, 0.07, 0.5, 0.07, px, 0, pz);
          if (k === n) break;
          const qx = ax + ((bx - ax) * (k + 1)) / n;
          const qz = az + ((bz - az) * (k + 1)) / n;
          rod(wood, [px, 0.07, pz], [qx, 0.41, qz], 0.018, 0.018, 4);
          rod(wood, [px, 0.41, pz], [qx, 0.07, qz], 0.018, 0.018, 4);
        }
      };
      rail(-W / 2 + 0.1, -D / 2 + 0.1, W / 2 - 0.1, -D / 2 + 0.1);
      rail(-W / 2 + 0.1, -D / 2 + 0.1, -W / 2 + 0.1, 0.2);
      rail(W / 2 - 0.1, -D / 2 + 0.1, W / 2 - 0.1, 0.2);
      // 글자: 한 칸(가로·세로 0~1) 안의 획 [왼쪽, 아래, 오른쪽, 위]
      const glyphs: [number, number, number, number][][] = [
        [[0.02, 0.76, 0.54, 0.92], [0.38, 0.14, 0.54, 0.92], [0.66, 0, 0.82, 1], [0.82, 0.44, 1, 0.6]],
        [[0.12, 0.93, 0.88, 1], [0.12, 0.8, 0.88, 0.87], [0.12, 0.66, 0.88, 0.74], [0.12, 0.66, 0.25, 1], [0.43, 0.5, 0.57, 0.62], [0, 0.42, 1, 0.51], [0.12, 0.28, 0.88, 0.35], [0.75, 0.14, 0.88, 0.35], [0.12, 0.14, 0.88, 0.21], [0.12, 0, 0.25, 0.21], [0.12, 0, 0.9, 0.07]],
        [[0.02, 0.89, 0.62, 1], [0.48, 0.68, 0.62, 1], [0.02, 0.68, 0.62, 0.78], [0.02, 0.46, 0.16, 0.78], [0.02, 0.46, 0.64, 0.56], [0.76, 0.42, 0.92, 1], [0.14, 0.22, 0.92, 0.35], [0.76, 0, 0.92, 0.35]],
        [[0.02, 0.78, 0.44, 0.93], [0.02, 0.1, 0.17, 0.93], [0.02, 0.1, 0.46, 0.25], [0.52, 0.02, 0.66, 0.98], [0.66, 0.44, 0.8, 0.58], [0.8, 0, 0.95, 1]],
        [[0.2, 0.92, 0.46, 1], [0.02, 0.81, 0.64, 0.89], [0.1, 0.68, 0.56, 0.76], [0.1, 0.44, 0.56, 0.52], [0.1, 0.44, 0.22, 0.76], [0.44, 0.44, 0.56, 0.76], [0.7, 0.42, 0.85, 1], [0.85, 0.64, 1, 0.77], [0.14, 0.22, 0.85, 0.35], [0.7, 0, 0.85, 0.35]],
        [[0.12, 0.84, 0.88, 0.99], [0.72, 0.42, 0.88, 0.99], [0.28, 0.12, 0.42, 0.52], [0.54, 0.12, 0.68, 0.42], [0, 0, 1, 0.15]],
      ];
      // 글자 줄: size = 글자 높이(칸), y·z는 지금 놓인 자리 기준
      const letters = (size: number, y: number, z: number) => {
        const S = 0.78 * size;
        const step = 0.86 * size;
        glyphs.forEach((strokes, i) => {
          const ox = (i - glyphs.length / 2) * step + (step - S) / 2;
          for (const [x0, y0, x1, y1] of strokes) {
            box("#FBFCFC", (x1 - x0) * S, (y1 - y0) * size, 0.14 * size, ox + ((x0 + x1) / 2) * S, y + 0.14 * size + y0 * size, z);
          }
        });
        box("#8B8F92", glyphs.length * step, 0.14 * size, 0.1 * size, 0, y, z);
      };
      letters(1, 0, -D / 2 + 0.5);
      // 단상 위를 걸을 수 있게: 판, 앞쪽 낮은 두 단, 난간과 글자 자리
      const at = (u: number, v: number): Pt => [cx + u * Math.cos(yaw) + v * Math.sin(yaw), cz - u * Math.sin(yaw) + v * Math.cos(yaw)];
      const rect = (u0: number, v0: number, u1: number, v1: number): Pt[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
      this.flats.push({ poly: rect(-W / 2, -D / 2, W / 2, D / 2 - 0.3), y: top, step: true });
      // 낮은 두 단도 무대 앞선을 따라 휘어요
      const front = (v: number, u: number) => v - 0.35 + 0.35 * (1 - (u / (W / 2)) ** 2);
      for (const k of [1, 2]) {
        const v = D / 2 + k * 0.36;
        const us = Array.from({ length: 11 }, (_, i) => (i / 5 - 1) * (W / 2 - 0.3));
        const edge = us.map((u): Pt => [u, front(v, u)]);
        const back = us.map((u): Pt => [u, front(v - 0.38, u)]).reverse();
        const shape = new THREE.Shape([...edge, ...back].map(([u, w]) => new THREE.Vector2(u, -w)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: drop - k * 0.18, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        g.translate(0, -drop, 0);
        put("#6B584D", g);
        this.flats.push({ poly: [...edge, ...back].map(([u, w]) => at(u, w)), y: top - k * 0.18, step: true });
      }
      // 양 끝 난간이 끊긴 자리에서 땅으로 내려가는 나무 계단 (사진 4015·4016·4181·4182). 단 수는 땅 높이에 맞춘 어림이에요
      for (const s of [-1, 1]) {
        const [run, v0, v1] = [0.15, 0.35, 1.45];
        const vm = (v0 + v1) / 2;
        const n = Math.max(3, Math.round((top - ground(...at(s * (W / 2 + 1), vm))) / 0.056));
        const low = ground(...at(s * (W / 2 + (n - 1) * run), vm)) + 0.02;
        for (let k = 1; k < n; k++) {
          const u = W / 2 + (k - 0.5) * run;
          const y = ((low - top) * k) / n;
          box("#6B584D", run + 0.01, 0.05, v1 - v0, s * u, y - 0.05, vm);
          box("#46382F", 0.03, (top - low) / n + 0.02, v1 - v0, s * (u - run / 2), y - 0.02, vm);
          for (const v of [v0 - 0.03, v1 + 0.03]) box("#46382F", run + 0.01, 0.24, 0.06, s * u, y - 0.2, v);
          this.flats.push({ poly: rect(s * (u - run / 2), v0, s * (u + run / 2), v1), y: top + y, step: true });
        }
      }
      this.props.push(
        rect(-W / 2, -D / 2, W / 2, -D / 2 + 0.6),
        rect(-W / 2, -D / 2, -W / 2 + 0.12, 0.2),
        rect(W / 2 - 0.12, -D / 2, W / 2, 0.2),
      );
      // 대운동장: 입구(남서쪽 주차장)에서 가장 먼 북동쪽 스탠드 맨 윗단에도 같은 글자. 운동장을 바라봐요
      const field = this.farStand;
      place(field.x, field.y, field.z, field.yaw);
      letters(1.55, 0.02, 0);
      const row = (u: number, v: number): Pt => [field.x + u * Math.cos(field.yaw) + v * Math.sin(field.yaw), field.z - u * Math.sin(field.yaw) + v * Math.cos(field.yaw)];
      this.props.push([row(-4, -0.11), row(4, -0.11), row(4, 0.11), row(-4, 0.11)]);
      this.addLabel("가톨릭대학교 조형물", new THREE.Vector3(field.x, field.y + 2.7, field.z), "lift");
      this.addLabel("성모동산(스동) 단상", new THREE.Vector3(cx, top + 2, cz), "lift");
    }

    // 그늘에서도 색이 보이도록 살짝 밝게
    const glow: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
      "#FBFCFC": { emissive: "#FFFFFF", emissiveIntensity: 0.45 },
      "#4F8274": { emissive: "#4F8274", emissiveIntensity: 0.28, roughness: 0.6 },
    };
    for (const [hex, list] of parts) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat(hex, glow[hex] ?? {}));
      if (hex === "#5B4A41" || hex === "#6B584D") {
        mesh.userData.deck = true;
        this.pickables.push(mesh);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  // 마리아관이 믿음의길 위로 지나는 연결부(3~4층)와 벽돌 기둥, 니콜스관 앞 벽돌 단, 출입 통제 시설
  private buildUnderpass() {
    const b = BUILDINGS.find((v) => v.id === "maria");
    const poly = GEO.buildings.maria;
    if (!b || !poly) return;
    const fh = storey(b);
    const top = Math.max(...poly.map(([x, z]) => terrainY(x, z))) + b.floors * fh;
    const { x: [x0, x1], z: [z0, z1] } = UNDERPASS.bridge;
    const w = x1 - x0;
    const d = z1 - z0;
    const bottom = top - fh * 2;
    const road = bottom + SOFFIT.road; // 차가 다니는 쪽 천장
    this.entryTop = bottom;
    const walk = bottom + SOFFIT.walk; // 니콜스관 쪽 보행로 천장
    const h = top - road;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const tex = this.facadeTextures(b.wall, b.facade, b.brick);
    const map = tex.map.clone();
    map.repeat.set(w / 1.5, h / fh);
    map.offset.y = 2 - h / fh; // 층 경계를 지붕에 맞춰요
    const glow = tex.glow.clone();
    glow.repeat.copy(map.repeat);
    glow.offset.copy(map.offset);
    const side = new THREE.MeshStandardMaterial({ map, emissive: "#FFC56B", emissiveMap: glow, emissiveIntensity: 0, roughness: 0.85 });
    this.sideMats.push(side);
    const roof = mat(b.roofTop ?? b.roof);
    const ceiling = mat("#E9E9E5", { emissive: "#EDE4DF", emissiveIntensity: 0.45 }); // 그늘에서도 흰 천장으로 보이게
    const trim = mat(b.roof);
    const trimLine = mat("#C9C9C4");
    const bricks = brickMaterial();
    const group = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roof, ceiling, side, side]);
    block.position.set(cx, road + h / 2, cz);
    group.add(block);
    for (const ex of [x0, x1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, d), trim);
      edge.position.set(ex, top + 0.06, cz);
      // 창 띠 아래는 창 없는 벽돌 벽이에요
      const face = new THREE.Mesh(brickBox(0.06, top - fh + 0.02 - road, d, ex, road, cz), bricks);
      group.add(edge, face);
    }
    // 니콜스관 쪽 보행로 위는 한 층 높이까지 벽돌 벽이 내려와요
    const lowD = SOFFIT.split - z0;
    const low = new THREE.Mesh(brickBox(w + 0.06, road - walk + 0.02, lowD, cx, walk, z0 + lowD / 2), bricks);
    const lowCeil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.03, lowD - 0.1), ceiling);
    lowCeil.position.set(cx, walk - 0.012, z0 + lowD / 2);
    group.add(low, lowCeil);
    // 천장의 가는 줄
    for (let z = SOFFIT.split + 0.3; z < z1; z += 0.3) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, 0.015), trimLine);
      rib.position.set(cx, road - 0.004, z);
      group.add(rib);
    }
    group.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.buildingId = "maria";
    });
    this.scene.add(group);
    this.pickables.push(group);

    const parts = new Map<string, THREE.BufferGeometry[]>();
    const put = (hex: string, g: THREE.BufferGeometry) => {
      const flat = g.index ? g.toNonIndexed() : g;
      const list = parts.get(hex);
      if (list) list.push(flat);
      else parts.set(hex, [flat]);
    };
    const box = (hex: string, bw: number, bh: number, bd: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(bw, bh, bd);
      g.translate(x, y + bh / 2, z);
      put(hex, g);
    };
    // 니콜스관 출입구의 흰 기둥. 벽돌 기둥과 마리아관 쪽은 underpass.ts
    const column = (hex: string, x: number, z: number, s: number) => {
      const y = terrainY(x, z) - 0.2;
      box(hex, s, bottom - y + 0.05, s, x, y, z);
      this.props.push([[x - s / 2, z - s / 2], [x + s / 2, z - s / 2], [x + s / 2, z + s / 2], [x - s / 2, z + s / 2]]);
    };

    // ---- 니콜스관 1층 출입구 (사진 4031~4033) ----
    const [e0, e1] = UNDERPASS.entrance.x;
    const [q0, q1] = UNDERPASS.entrance.z;
    const nic = BUILDINGS.find((v) => v.id === "nichols");
    const nicPoly = GEO.buildings.nichols;
    if (nic && nicPoly) {
      // 출입구 위층은 원래 벽 선까지 나와 있어요
      const nTop = this.tops.nichols;
      const nh = nTop - bottom;
      const nt = this.facadeTextures(nic.wall, nic.facade, nic.brick);
      const nMap = nt.map.clone();
      nMap.repeat.set((e1 - e0) / 1.5, (nh * nic.floors) / (nTop - Math.min(...nicPoly.map(([x, z]) => terrainY(x, z))))); // 본체와 같은 창 줄 높이
      const nGlow = nt.glow.clone();
      nMap.offset.y = Math.ceil(nMap.repeat.y) - nMap.repeat.y; // 층 경계를 지붕에 맞춰요
      nGlow.repeat.copy(nMap.repeat);
      nGlow.offset.copy(nMap.offset);
      const nSide = new THREE.MeshStandardMaterial({ map: nMap, emissive: "#FFC56B", emissiveMap: nGlow, emissiveIntensity: 0, roughness: 0.85 });
      this.sideMats.push(nSide);
      const nRoof = mat(nic.roof);
      const soffit = ceiling;
      const over = new THREE.Mesh(new THREE.BoxGeometry(e1 - e0, nh, 9.55 - q0), [nSide, nSide, nRoof, soffit, nSide, nSide]);
      over.position.set((e0 + e1) / 2, bottom + nh / 2, (q0 + 9.55) / 2);
      over.castShadow = true;
      over.userData.buildingId = "nichols";
      this.scene.add(over);
      this.pickables.push(over);
    }
    const floor = (hex: string, a0: number, a1: number, c0: number, c1: number, lift: number, walk = true) => {
      const g = new THREE.PlaneGeometry(a1 - a0, c1 - c0, 6, 2);
      g.rotateX(-Math.PI / 2);
      g.translate((a0 + a1) / 2, 0, (c0 + c1) / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, terrainY(pos.getX(i), pos.getZ(i)) + lift);
      g.computeVertexNormals();
      put(hex, g);
      if (walk) this.platforms.push({ poly: [[a0, c0], [a1, c0], [a1, c1], [a0, c1]], lift, step: lift > 0.05 && lift < LAND });
    };
    const LAND = 0.24; // 출입문 앞 단 높이(칸)
    const s0 = -13.6; // 계단 왼쪽 끝(그 왼쪽은 경사로)
    // 문 앞 참과 세 단짜리 낮은 돌계단, 그 앞 보도블록
    floor("#B9B6AE", e0, e1, q0, 9.6, LAND);
    floor("#B9B6AE", s0, e1, 9.6, 9.82, LAND * 0.67);
    floor("#ADA9A0", s0, e1, 9.82, 10.04, LAND * 0.34);
    [[9.6, LAND], [9.82, LAND * 0.67], [10.04, LAND * 0.34]].forEach(([z, top2]) => {
      for (let x = s0; x < e1 - 0.01; x += 0.75) {
        const m = Math.min(x + 0.375, e1 - 0.375);
        box("#8F8C84", 0.76, top2 + 0.05, 0.03, m, terrainY(m, z) - 0.055, z);
      }
    });
    // 경사로: 길에서 문 앞 참까지, 양쪽 흰 턱과 난간
    const rx = -14.6;
    const ramp = { z0: q1 - 0.1, z1: 9.6, half: 0.5 };
    this.walkways.push({ pts: [[rx, ramp.z0], [rx, ramp.z1]], half: ramp.half, lift: 0.03, liftTo: LAND });
    const rn = 8;
    for (let k = 0; k < rn; k++) {
      const u = (k + 0.5) / rn;
      const z = ramp.z0 + (ramp.z1 - ramp.z0) * u;
      const len = Math.abs(ramp.z1 - ramp.z0) / rn;
      const y = terrainY(rx, z) + 0.03 + (LAND - 0.03) * u;
      box("#C4AD97", ramp.half * 2, 0.3, len + 0.02, rx, y - 0.3, z);
      for (const o of [-1, 1]) {
        const ex = rx + o * (ramp.half + 0.05);
        box("#F0F0EC", 0.08, 0.38, len + 0.02, ex, y - 0.3, z);
        box("#8B8078", 0.045, 0.045, len + 0.03, ex, y + 0.52, z);
        box("#8B8078", 0.03, 0.03, len + 0.03, ex, y + 0.3, z);
        if (k % 2 === 0 || k === rn - 1) box("#8B8078", 0.04, 0.46, 0.04, ex, y + 0.07, z);
      }
    }
    // 유리 출입문: 여섯 칸, 파란 띠, 가운데 두 칸이 문
    const g0 = -14.1;
    const g1 = -10.7;
    const doorY = terrainY((g0 + g1) / 2, q0) + LAND;
    const doorH = DOOR_H;
    box("#3A2F29", g1 - g0 + 0.3, 0.16, 1.1, (g0 + g1) / 2, doorY + doorH, q0 + 0.55);
    box("#8A8074", g1 - g0 + 0.12, 0.07, 0.1, (g0 + g1) / 2, doorY + doorH - 0.07, q0 + 0.05);
    box("#8A8074", g1 - g0 + 0.12, 0.05, 0.1, (g0 + g1) / 2, doorY + doorH - 0.34, q0 + 0.05);
    const mid = (g0 + g1) / 2;
    const bars = [g0, (g0 + mid - 0.44) / 2, mid - 0.44, mid, mid + 0.44, (g1 + mid + 0.44) / 2, g1];
    for (const x of bars) box("#8A8074", 0.055, doorH, 0.1, x, doorY, q0 + 0.05);
    for (let k = 0; k < 6; k++) {
      const x = (bars[k] + bars[k + 1]) / 2;
      const bw = bars[k + 1] - bars[k] - 0.05;
      box("#9CC3D2", bw, doorH, 0.03, x, doorY, q0 + 0.03);
      box("#1F4E9E", bw, 0.07, 0.035, x, doorY + doorH * 0.46, q0 + 0.045);
      if (k === 2 || k === 3) box("#23272C", 0.03, doorH * 0.27, 0.05, x + (k === 2 ? 0.14 : -0.14), doorY + doorH * 0.33, q0 + 0.08);
    }
    // 문 앞 노란 점형블록
    const ty = terrainY(-12.4, 8.95) + LAND;
    box("#E9B32C", 1.1, 0.02, 0.24, -12.4, ty, 8.95);
    // 기둥: 길가 흰 기둥·벽돌 기둥 둘, 안쪽 흰 기둥·벽돌 기둥
    column("#EFEFEB", e0 + 0.25, 11.25, 0.34);

    column("#EFEFEB", e0 + 0.2, 9.3, 0.26);
    column("#EFEFEB", -10.75, 9.3, 0.26);
    // 흰 보
    const by = walk - 0.2;
    box("#F1F1ED", -11.35 - e0 - 0.4, 0.22, 0.2, (e0 + -11.35) / 2, by, 11.25);
    box("#F1F1ED", 0.2, 0.22, 2, e0 + 0.25, by, 10.25);
    box("#F1F1ED", 0.2, 0.22, 2, -11.35, by, 10.2);
    // 금색 현판과 실외기
    const py = terrainY(-11.35, 11.4);
    box("#C9A24A", 0.28, 0.2, 0.02, -11.3, py + 0.85, 11.65);
    const ay = terrainY(e0 + 0.3, 8.7) + LAND;
    box("#E8E8E4", 0.4, 0.42, 0.2, e0 + 0.28, ay, 8.55);
    // '믿음의길' 표지판
    this.addWallSign("믿음의길", e0 + 0.25, terrainY(e0 + 0.25, 11.25) + 1.45, 11.44);
    this.addLabel("니콜스관 1층 출입구 · 경사로", new THREE.Vector3(-12.4, doorY + 1.5, 10.2), "lift");

    // 길가 벽돌 화단과 노란 제설함
    const [fx, fz] = [-1.7, 12.1];
    const fy = terrainY(fx, fz);
    box("#A34B36", 2.2, 0.5, 1.5, fx, fy - 0.1, fz);
    box("#7A5B45", 1.96, 0.04, 1.26, fx, fy + 0.4, fz);
    for (const [ox, oz, r] of [[-0.6, 0.1, 0.38], [0.15, -0.15, 0.46], [0.7, 0.2, 0.34]]) {
      const bush = bushShape(r, ox * 9);
      bush.translate(fx + ox, fy + 0.6, fz + oz);
      this.scene.add(shrubMesh("#6E8F5A", bush));
    }
    this.props.push([[fx - 1.1, fz - 0.75], [fx + 1.1, fz - 0.75], [fx + 1.1, fz + 0.75], [fx - 1.1, fz + 0.75]]);
    box("#EDB92E", 0.6, 0.32, 0.4, fx - 1.7, terrainY(fx - 1.7, fz + 0.9), fz + 0.9);
    this.props.push([[fx - 2.03, fz + 0.67], [fx - 1.37, fz + 0.67], [fx - 1.37, fz + 1.13], [fx - 2.03, fz + 1.13]]);
    box("#D9A51F", 0.66, 0.08, 0.46, fx - 1.7, terrainY(fx - 1.7, fz + 0.9) + 0.32, fz + 0.9);

    for (const [hex, list] of parts) {
      for (const g of list) g.deleteAttribute("uv");
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat(hex));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    this.addLabel(UNDERPASS.label, new THREE.Vector3(x1 + 1, terrainY(x1, cz) + 2.75, cz), "lift");
  }

  // 벽에 붙는 파란 길 이름 표지판 (앞 = +z)
  private addWallSign(text: string, x: number, y: number, z: number) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 96;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#23418F";
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 80);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 50px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 51);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(x, y, z);
    this.scene.add(sign);
  }

  private addBench(x: number, z: number, yaw: number) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    this.benches.push({ x, z, yaw, y: terrainY(x, z), stand: [x + s * 0.62, z + c * 0.62] });
    this.props.push(([[-0.78, -0.3], [0.78, -0.3], [0.78, 0.26], [-0.78, 0.26]] as Pt[]).map(([a, b]) => [a * FIT, b * FIT]).map(([u, v]) => [x + u * c + v * s, z - u * s + v * c] as Pt));
  }

  // 두 명씩 마주 앉는 4인용 탁자. 긴 쪽 = x
  private addTable(x: number, z: number, yaw: number, lift = 0, wood = "#8A6A4C") {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const at = (u: number, v: number): Pt => [x + u * c + v * s, z - u * s + v * c];
    const y = terrainY(x, z) + lift;
    const table = this.tables.length;
    this.tables.push({ x, z, yaw, y, wood });
    for (const side of [1, -1]) {
      for (const u of [-TABLE.seat, TABLE.seat]) {
        const [sx, sz] = at(u, side * TABLE.bench);
        this.benches.push({ x: sx, z: sz, yaw: side > 0 ? yaw + Math.PI : yaw, y, stand: at(u, side * (TABLE.bench + 0.52)), table });
      }
    }
    const [h, d] = [TABLE.half, TABLE.bench + 0.14 * FIT];
    this.props.push([at(-h, -d), at(h, -d), at(h, d), at(-h, d)]);
  }

  // 사진 3987·3988·3990의 벤치: 팔걸이 없이, 곧은 나무 널 등받이·좌판과 S자 무쇠 옆다리. 앞 = +z
  private buildBenches() {
    // 아래 치수는 FIT을 곱하기 전 값이에요(행렬에서 한꺼번에 줄여요)
    const seat = SEAT_H / FIT;
    const T = { half: TABLE.half / FIT, bench: TABLE.bench / FIT, top: TABLE.top / FIT };
    const wood: THREE.BufferGeometry[] = [];
    const iron: THREE.BufferGeometry[] = [];
    // 옆에서 본 모양 [앞뒤 z, 높이 y]: 등받이 기둥, 좌판 받침, 앞다리, 뒷다리, 아래 아치
    const lines: [number, number][][] = [
      [[-0.36, 0.98], [-0.33, 0.93], [-0.28, 0.7], [-0.23, 0.48], [-0.17, 0.38]],
      [[-0.17, 0.38], [0.05, 0.36], [0.2, 0.37], [0.28, 0.36]],
      [[0.28, 0.36], [0.29, 0.3], [0.22, 0.18], [0.21, 0.08], [0.27, 0.0]],
      [[-0.2, 0.42], [-0.23, 0.25], [-0.24, 0.1], [-0.3, 0.0]],
      [[-0.235, 0.12], [-0.1, 0.2], [0.05, 0.21], [0.215, 0.12]],
    ];
    for (const b of this.benches) {
      if (b.table !== undefined) continue;
      const m = new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, b.y, b.z).scale(new THREE.Vector3(FIT, FIT, FIT));
      const add = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry) => {
        g.applyMatrix4(m);
        list.push(g);
      };
      for (let k = 0; k < 4; k++) {
        const g = new THREE.BoxGeometry(1.5, 0.04, 0.105);
        g.translate(0, seat, -0.13 + k * 0.115);
        add(wood, g);
      }
      for (let k = 0; k < 5; k++) {
        const g = new THREE.BoxGeometry(1.5, 0.095, 0.035);
        g.rotateX(-0.2);
        g.translate(0, seat + 0.09 + k * 0.105, -0.2 - k * 0.0215);
        add(wood, g);
      }
      for (const side of [-0.72, 0.72]) {
        for (const line of lines) {
          for (let k = 0; k < line.length - 1; k++) {
            const [z0, y0] = line[k];
            const [z1, y1] = line[k + 1];
            const g = new THREE.BoxGeometry(0.06, 0.05, Math.hypot(z1 - z0, y1 - y0) + 0.03);
            g.rotateX(-Math.atan2(y1 - y0, z1 - z0));
            g.translate(side, (y0 + y1) / 2, (z0 + z1) / 2);
            add(iron, g);
          }
        }
      }
      const bar = new THREE.BoxGeometry(1.44, 0.03, 0.03);
      bar.translate(0, 0.2, -0.02);
      add(iron, bar);
    }
    // 4인용 탁자: 널 상판, 양쪽 긴 의자, A자 다리와 가로대
    const tableWood = new Map<string, THREE.BufferGeometry[]>();
    for (const t of this.tables) {
      const m = new THREE.Matrix4().makeRotationY(t.yaw).setPosition(t.x, t.y, t.z).scale(new THREE.Vector3(FIT, FIT, FIT));
      const list = tableWood.get(t.wood) ?? [];
      tableWood.set(t.wood, list);
      const plank = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => {
        const g = new THREE.BoxGeometry(w, h, d);
        g.rotateX(tilt);
        g.translate(x, y, z);
        g.applyMatrix4(m);
        list.push(g);
      };
      for (const z of [-0.24, -0.08, 0.08, 0.24]) plank(T.half * 2, 0.05, 0.145, 0, T.top, z);
      for (const side of [-1, 1]) for (const o of [-0.07, 0.07]) plank(T.half * 2, 0.045, 0.125, 0, seat, side * (T.bench + o));
      for (const x of [-0.6, 0.6]) {
        plank(0.07, 0.07, 0.6, x, T.top - 0.06, 0);
        plank(0.07, 0.07, T.bench * 2 + 0.24, x, seat - 0.06, 0);
        // 비탈에서도 뜨지 않게 다리를 땅속까지 내려요
        for (const side of [-1, 1]) plank(0.07, 1.02, 0.09, x, T.top - 0.55, side * 0.42, -side * 0.42);
      }
    }
    for (const [list, hex] of [[wood, "#DDAA6B"], [iron, "#1F2327"], ...[...tableWood].map(([h, l]) => [l, h] as const)] as const) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat(hex));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.bench = true;
      this.scene.add(mesh);
      this.pickables.push(mesh);
    }
  }

  // 벽돌 계단을 누르면 가까운 끝에서 반대쪽 끝까지 걸어가요
  private walkBrickStairs() {
    if (this.onWheels) {
      this.notice(STEP_NOTICE);
      return;
    }
    const way = BRICK_STAIRS.points.map(([x, z]) => new THREE.Vector3(x, terrainY(x, z), z));
    const ap = this.avatar.position;
    const last = way[way.length - 1];
    if (Math.hypot(ap.x - last.x, ap.z - last.z) < Math.hypot(ap.x - way[0].x, ap.z - way[0].z)) way.reverse();
    this.pending = null;
    if (this.level(ap) !== this.level(way[0])) {
      this.routeTo(way[0]);
      return;
    }
    this.walkPath([...this.findPath(ap, way[0]), ...way.slice(1)]);
  }

  // 계단·경사로 위의 발 디딜 높이. 계단은 단마다 딱 디딤판 높이를 돌려줘요.
  private stairSurfaceY(x: number, z: number): number | null {
    for (const s of this.stairZones) {
      const rx = x - s.ax;
      const rz = z - s.az;
      const along = rx * s.ux + rz * s.uz;
      const across = Math.abs(rx * -s.uz + rz * s.ux);
      if (along >= 0 && along <= s.totalLen + 0.1 && across <= s.cfg.width / 2 + 0.05) {
        const k = Math.min(s.cfg.steps, Math.floor((along / s.len) * s.cfg.steps) + 1);
        return s.y0 + ((s.y1 - s.y0) * k) / s.cfg.steps;
      }
    }
    for (const w of this.walkways) {
      const hit = this.onWalkway(w, x, z);
      if (hit) return hit.y;
    }
    for (const f of this.flats) if (inside(f.poly, x, z)) return typeof f.y === "number" ? Math.max(terrainY(x, z), f.y) : f.y(x, z);
    for (const f of this.platforms) if (inside(f.poly, x, z)) return terrainY(x, z) + f.lift;
    return null;
  }

  private onWalkway(w: { pts: Pt[]; half: number; lift: number; liftTo?: number; tread?: number }, x: number, z: number) {
    for (let i = 0; i < w.pts.length - 1; i++) {
      const [ax, az] = w.pts[i];
      const [bx, bz] = w.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len);
      if (t < 0 || t > 1) continue;
      const off = Math.abs(((x - ax) * (bz - az) - (z - az) * (bx - ax)) / len);
      if (off > w.half) continue;
      let u = t;
      if (w.tread) {
        const n = Math.max(2, Math.round(len / w.tread));
        u = (Math.min(n - 1, Math.floor(t * n)) + 0.5) / n;
      }
      // 경사로는 폭이 넓을 수 있어 서 있는 자리의 지면을, 계단은 단마다 같은 높이를 써요
      const ground = w.tread ? terrainY(ax + (bx - ax) * u, az + (bz - az) * u) : terrainY(x, z);
      return { y: ground + w.lift + ((w.liftTo ?? w.lift) - w.lift) * u };
    }
    // 꺾이는 곳의 참
    for (let i = 1; i < w.pts.length - 1; i++) {
      const [px, pz] = w.pts[i];
      if (Math.hypot(x - px, z - pz) <= w.half) return { y: terrainY(px, pz) + w.lift };
    }
    return null;
  }

  // 계단 난간과 벽돌 담은 옆으로 뚫고 지나갈 수 없어요
  private railed(x: number, z: number) {
    for (const s of this.stairZones) {
      const rx = x - s.ax;
      const rz = z - s.az;
      const along = rx * s.ux + rz * s.uz;
      const across = Math.abs(rx * -s.uz + rz * s.ux) - s.cfg.width / 2;
      if (along > 0.15 && along < s.len - 0.05 && across > 0 && across < 0.32) return true;
    }
    for (const w of this.walkways) {
      if (this.onWalkway(w, x, z)) continue;
      for (let i = 0; i < w.pts.length - 1; i++) {
        const [ax, az] = w.pts[i];
        const [bx, bz] = w.pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len);
        const off = Math.abs(((x - ax) * (bz - az) - (z - az) * (bx - ax)) / len) - w.half;
        if (t > 0.03 && t < 0.97 && off > 0 && off < 0.32) return true;
      }
    }
    return false;
  }

  // 휠체어가 지나갈 수 없는 계단·턱·가파른 언덕
  private stepAt(x: number, z: number) {
    if ([STEEP_HILL, SIDE_HILL].some((h) => this.near(h.area, x, z) && inside(h.area, x, z))) return true;
    for (const s of this.stairZones) {
      const rx = x - s.ax;
      const rz = z - s.az;
      const along = rx * s.ux + rz * s.uz;
      const across = Math.abs(rx * -s.uz + rz * s.ux);
      if (along > -0.1 && along < s.totalLen + 0.1 && across <= s.cfg.width / 2 + 0.05) return true;
    }
    if (this.walkways.some((w) => w.tread && this.onWalkway(w, x, z))) return true;
    if (this.flats.some((f) => f.step && this.near(f.poly, x, z) && inside(f.poly, x, z))) return true;
    return this.platforms.some((f) => f.step && this.near(f.poly, x, z) && inside(f.poly, x, z));
  }

  private notice(text: string) {
    if (this.clock.elapsedTime - this.noticeAt < 3) return;
    this.noticeAt = this.clock.elapsedTime;
    this.cb.onNotice(text);
  }

  // 자동으로 걷다가 목적지에 가까워지지 않으면 지금 자리에서 길을 다시 찾아요
  private checkStuck(dt: number, moved: boolean) {
    const p = this.avatar.position;
    const goal = this.queue.length ? this.queue[this.queue.length - 1] : this.target;
    if (!this.target || !goal) return;
    let left = Math.hypot(this.target.x - p.x, this.target.z - p.z);
    for (let i = 0, a = this.target; i < this.queue.length; a = this.queue[i++]) left += Math.hypot(this.queue[i].x - a.x, this.queue[i].z - a.z);
    const st = this.stuck;
    if (left < st.best - 0.1) {
      st.best = left;
      st.time = 0;
      return;
    }
    st.time += dt;
    if (moved && st.time < 0.7) return;
    if (!moved && st.time < 0.1) return;
    if (st.tries >= 4) {
      if (st.step) this.notice(tooSteep(goal.x, goal.z)?.notice ?? st.step);
      this.target = null;
      this.queue = [];
      return;
    }
    const { step } = st;
    const tries = st.tries + 1;
    this.walkPath(this.findPath(p, goal.clone()));
    this.stuck.tries = tries;
    this.stuck.step = step;
  }

  // ---------- 노란 급경사로 판정: 바닥 그림의 색을 읽어요 ----------
  private loadYellow() {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 700;
      c.height = Math.round((700 * img.height) / img.width);
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      this.yellow = { data: ctx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
    };
    img.src = GEO.ground.texture;
  }

  private isYellow(x: number, z: number) {
    const lot = lotSteep(x, z);
    if (lot !== null) return lot;
    if (onSteepRoad(x, z) || steepWalk(x, z) || onYardSlope(x, z) || onUphill(x, z)) return true;
    if (!this.yellow) return false;
    const { min, max } = GEO.ground;
    const { data, w, h } = this.yellow;
    const c = Math.floor(((x - min[0]) / (max[0] - min[0])) * w);
    const r = Math.floor(((z - min[1]) / (max[1] - min[1])) * h);
    if (c < 0 || r < 0 || c >= w || r >= h) return false;
    const i = (r * w + c) * 4;
    return data[i] > 215 && data[i + 1] > 165 && data[i + 1] < 235 && data[i + 2] < 125;
  }

  // 그 길에서 노란 급경사로를 지나는 거리
  private yellowLength(from: { x: number; z: number }, path: THREE.Vector3[]) {
    let a = from;
    let sum = 0;
    for (const b of path) {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(d));
      for (let k = 0; k < n; k++) if (this.isYellow(a.x + ((b.x - a.x) * (k + 0.5)) / n, a.z + ((b.z - a.z) * (k + 0.5)) / n)) sum += d / n;
      a = b;
    }
    return sum;
  }

  private checkCaution(dt: number) {
    const p = this.avatar.position;
    const steep = this.isYellow(p.x, p.z);
    // 예수성심광장의 돌길은 걸을 때는 괜찮지만 휠체어로는 급경사로만큼 느려요
    const rough = this.onWheels && !steep && onCobble(p.x, p.z);
    const pace = steep || rough ? STEEP_PACE[this.onWheels ? this.ride : "walk"] : 1;
    this.pace += (pace - this.pace) * Math.min(1, dt * 5);
    // 다솔길 차단기는 리모컨으로 열 수 없어요. 경사로 주의보다 먼저 알려요
    const shut = this.onWheels && Math.hypot(p.x - DASOL_BAR.x, p.z - BAR_MID) < 4;
    const on = this.onWheels && (steep || rough || shut);
    // 길 가장자리에서 깜빡이지 않게, 벗어난 뒤 잠깐 기다렸다 꺼요
    this.cautionHold = on ? 0.6 : Math.max(0, this.cautionHold - dt);
    const show: Caution = !this.onWheels || this.cautionHold <= 0 ? null : on ? (shut ? "barrier" : steep ? "steep" : "cobble") : this.caution;
    if (show !== this.caution) {
      this.caution = show;
      this.cb.onCaution(show);
    }
  }

  // ---------- 1인칭 시점 ----------
  private get pushing() {
    return this.keys.size > 0 || Math.hypot(this.stick.x, this.stick.y) > 0.05;
  }

  private eyeView(dt: number, walkYaw: number | null) {
    const p = this.avatar.position;
    // 목적지를 눌러 자동으로 걸을 때는 가는 쪽을 바라봐요
    if (walkYaw !== null && !this.pushing && !this.lookDrag) {
      const d = Math.atan2(Math.sin(walkYaw - this.lookYaw), Math.cos(walkYaw - this.lookYaw));
      this.lookYaw += d * Math.min(1, dt * 4);
    }
    const eye = (this.onWheels && !this.seated ? 1.95 : 2.2) * CHAR_SCALE;
    const cp = Math.cos(this.lookPitch);
    const fx = Math.sin(this.lookYaw) * cp;
    const fz = Math.cos(this.lookYaw) * cp;
    this.camera.position.set(p.x, p.y + eye, p.z);
    this.camera.lookAt(p.x + fx, p.y + eye + Math.sin(this.lookPitch), p.z + fz);
    this.controls.target.set(p.x, p.y + LOOK_Y, p.z);
    for (const l of this.labelList) l.visible = l.position.distanceToSquared(this.camera.position) < 38 * 38;
  }

  setFirstPerson(on: boolean) {
    if (on === this.fp) return;
    this.fp = on;
    this.controls.enabled = !on;
    this.avatar.visible = !on;
    this.meLabel.visible = !on;
    this.lookDrag = null;
    this.stick = { x: 0, y: 0 };
    this.camera.fov = on ? 66 : 42;
    this.camera.near = on ? 0.08 : 0.5;
    this.camera.updateProjectionMatrix();
    if (on) {
      this.lookYaw = this.avatar.rotation.y;
      this.lookPitch = 0.02;
      return;
    }
    for (const l of this.labelList) l.visible = true;
    const p = this.avatar.position;
    this.avatar.rotation.y = this.lookYaw;
    this.controls.target.set(p.x, p.y + LOOK_Y, p.z);
    this.camera.position.set(p.x - Math.sin(this.lookYaw) * 14 * FIT, p.y + LOOK_Y + 5.4 * FIT, p.z - Math.cos(this.lookYaw) * 14 * FIT);
    this.controls.sync();
    this.clearView(true);
  }

  // 휴대폰 이동 막대: x 오른쪽 +, y 앞 + (-1~1)
  setStick(x: number, y: number) {
    this.stick = { x, y };
  }

  setCharacter(id: CharacterId) {
    if (id === this.character) return;
    // 앉아 있으면 그대로 앉은 채 휠체어만 옆에 생겨요. 턱 위의 자리에서는 일어나요
    if (id === "wheel" && this.seated && this.stepAt(...this.benches[this.leftBench].stand)) this.standUp();
    if (id === "wheel" && !this.seated) {
      const p = this.avatar.position;
      // 계단이나 단 위에서 바꾸면 갇히지 않게 가까운 평지로 옮겨요
      if (this.stairSurfaceY(p.x, p.z) !== null || this.stepAt(p.x, p.z)) {
        search: for (let r = 0.5; r < 14; r += 0.5) {
          for (let k = 0; k < 16; k++) {
            const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r;
            const z = p.z + Math.sin((k / 16) * Math.PI * 2) * r;
            if (this.stairSurfaceY(x, z) !== null || this.stepAt(x, z) || this.blocked(x, z) || levelAt(x, z) !== levelAt(p.x, p.z)) continue;
            p.set(x, terrainY(x, z), z);
            break search;
          }
        }
      }
    }
    this.target = null;
    this.queue = [];
    this.pending = null;
    this.character = id;
    // 차단기는 휠체어만 지나가서, 갈 수 있는 자리를 다시 재요
    this.walkGrid = null;
    this.midGrid.clear();
    const at = this.avatar.position;
    if (this.atBarrier(at.x, at.z)) at.x = (at.x < -20 ? DASOL_BAR.x : BARRIER_AT[0]) + 0.6;
    this.dressAvatar();
  }

  // 휠체어로 다니는 방식
  setRide(ride: Ride) {
    if (ride === this.ride) return;
    this.ride = ride;
    if (this.onWheels) this.dressAvatar();
  }

  setOutfit(outfit: OutfitId | null) {
    if (outfit === this.outfit) return;
    this.outfit = outfit;
    this.dressAvatar();
  }

  private surfaceY(x: number, z: number) {
    const sy = this.stairSurfaceY(x, z);
    return sy === null ? terrainY(x, z) : sy;
  }

  // 유리 다리 지붕 위에 있는지. 바로 아래에 신데렐라 계단이 지나가서 높이로 갈라요
  private onBridge(p: { x: number; z: number; y?: number }) {
    return p.y !== undefined && p.y > BRIDGE.y - 0.9 && inside(BRIDGE.walk, p.x, p.z);
  }

  private walkStair(id: string) {
    if (this.onWheels) {
      this.notice(STEP_NOTICE);
      return;
    }
    const s = this.stairZones.find((z) => z.cfg.id === id);
    if (!s) return;
    const ap = this.avatar.position;
    const bx = s.ax - s.ux * 1.1;
    const bz = s.az - s.uz * 1.1;
    const tx = s.ex + s.ux * 1.4;
    const tz = s.ez + s.uz * 1.4;
    const bottom = new THREE.Vector3(bx, terrainY(bx, bz), bz);
    // 출입구 앞 참으로 끝나는 계단은 참 위에서 멈춰요
    const top = s.cfg.rise ? new THREE.Vector3(s.ex, s.y1, s.ez) : new THREE.Vector3(tx, terrainY(tx, tz), tz);
    const goUp = Math.hypot(ap.x - bx, ap.z - bz) <= Math.hypot(ap.x - tx, ap.z - tz);
    this.pending = null;
    if (goUp) {
      const approach = this.findPath(ap, bottom);
      this.walkPath([...approach, new THREE.Vector3(s.ax, s.y0, s.az), new THREE.Vector3(s.bx, s.y1, s.bz), top]);
    } else {
      const approach = this.findPath(ap, top);
      this.walkPath([...approach, new THREE.Vector3(s.bx, s.y1, s.bz), new THREE.Vector3(s.ax, s.y0, s.az), bottom]);
    }
  }

  // 니콜스관 4층 출입구에서 다솔관·학생미래인재관 사이로 오르는 길 표시
  private buildUphillPath() {
    const pts = UPHILL_PATH.points;
    const m = mat("#F6C945", { emissive: "#F2B33D", emissiveIntensity: 0.12, side: THREE.DoubleSide });
    // 꺾이는 자리에서 벌어지지 않게 한 줄로 이은 띠를 땅에 맞춰 깔아요
    const line = pts.flatMap(([ax, az], i): Pt[] => {
      if (i === pts.length - 1) return [[ax, az]];
      const [bx, bz] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4));
      return Array.from({ length: n }, (_, k): Pt => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    });
    const strip = new THREE.PlaneGeometry(1, 1, 4, line.length - 1);
    const sp = strip.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const row = Math.floor(i / 5);
      const [a, b] = [line[Math.max(0, row - 1)], line[Math.min(line.length - 1, row + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const o = ((i % 5) / 4 - 0.5) * 1.6;
      const [x, z] = [line[row][0] - ((b[1] - a[1]) / l) * o, line[row][1] + ((b[0] - a[0]) / l) * o];
      sp.setXYZ(i, x, paveY(x, z) + 0.05, z);
    }
    strip.computeVertexNormals();
    const band = new THREE.Mesh(strip, m);
    band.receiveShadow = true;
    this.scene.add(band);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      // 오르막 방향 화살표
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 3), mat("#FFFFFF"));
      arrow.rotation.x = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(arrow);
      holder.position.set(mx, terrainY(mx, mz) + 0.2, mz);
      holder.rotation.y = Math.atan2(bx - ax, bz - az);
      this.scene.add(holder);
    }
    const [lx, lz] = pts[Math.floor(pts.length / 2)];
    this.addLabel(UPHILL_PATH.label, new THREE.Vector3(lx, terrainY(lx, lz) + 2.4, lz), "lift");
  }

  // 벤치에 가까이 가면 저절로 앉아요. 지나가는 길(자동 이동 중 목적지가 멀 때)에는 앉지 않아요.
  private trySit() {
    const p = this.avatar.position;
    const goal = this.queue.length ? this.queue[this.queue.length - 1] : this.target;
    // 눌러서 고른 자리는 그 앞에 닿으면 앉아요
    const want = this.benches[this.seatGoal];
    if (want && goal && Math.hypot(goal.x - want.stand[0], goal.z - want.stand[1]) < 0.1) {
      if (Math.hypot(p.x - goal.x, p.z - goal.z) < 0.35) this.sitOn(this.seatGoal);
      return;
    }
    const left = this.benches[this.leftBench];
    // 방금 일어난 자리에서 충분히 멀어지기 전에는 옆자리에도 저절로 앉지 않아요
    if (left) {
      if (Math.hypot(p.x - left.x, p.z - left.z) <= (left.table === undefined ? 1.7 : 2.3)) return;
      this.leftBench = -1;
    }
    let near = -1;
    let best = 1.05;
    this.benches.forEach((b, i) => {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d > best || (this.onWheels && this.stepAt(...b.stand)) || (goal && Math.hypot(goal.x - b.x, goal.z - b.z) > 1.5)) return;
      best = d;
      near = i;
    });
    if (near >= 0) this.sitOn(near);
  }

  private sitOn(i: number) {
    const b = this.benches[i];
    this.seated = { ready: false };
    this.leftBench = i;
    this.seatGoal = -1;
    this.target = null;
    this.queue = [];
    this.pending = null;
    this.avatar.position.set(b.x + Math.sin(b.yaw) * 0.02, b.y + SEAT_H - 0.58 * CHAR_SCALE, b.z + Math.cos(b.yaw) * 0.02);
    this.avatar.rotation.y = b.yaw;
    this.lookYaw = b.yaw;
    this.sitPose();
  }

  // 휠체어를 세워 둘 자리: 의자 양옆, 막혀 있으면 앞쪽
  private parkSpot(b: { x: number; z: number; yaw: number; y: number; stand: Pt }): Pt {
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    for (const [u, v] of [[1.32, 0.12], [-1.32, 0.12], [1.05, 0.95], [-1.05, 0.95]].map((o) => o.map((v) => v * FIT))) {
      const [x, z] = [b.x + u * c + v * s, b.z - u * s + v * c];
      if (!this.blocked(x, z) && !this.stepAt(x, z) && Math.abs(this.surfaceY(x, z) - b.y) < 0.3) return [x, z];
    }
    return b.stand;
  }

  // 휠체어는 옆에 세워 두고 몸만 옮겨 앉아요
  private leaveChair() {
    const b = this.benches[this.leftBench];
    if (!b) return;
    const chair = this.rig?.group;
    const resting = this.rig?.rest?.();
    if (!chair || !resting) return;
    this.resting = resting;
    this.avatar.add(resting.group);
    this.rig!.person.visible = false;
    const [x, z] = this.parkSpot(b);
    this.scene.add(chair);
    chair.position.set(x, this.surfaceY(x, z), z);
    chair.rotation.y = b.yaw;
    chair.scale.setScalar(CHAR_SCALE);
  }

  private backToChair() {
    if (!this.resting || !this.rig) return;
    this.avatar.remove(this.resting.group);
    disposeRig(this.resting);
    this.resting = null;
    const chair = this.rig.group;
    this.avatar.add(chair);
    chair.position.set(0, 0, 0);
    chair.rotation.y = 0;
    chair.scale.setScalar(1);
    this.rig.person.visible = true;
  }

  private sitPose() {
    if (this.rig?.wheels.length && !this.resting) this.leaveChair();
    (this.resting ?? this.rig)?.pose?.("sit");
  }

  private standUp(step = true) {
    if (!this.seated) return;
    this.seated = null;
    this.backToChair();
    this.rig?.pose?.(null);
    const b = this.benches[this.leftBench];
    if (step && b) {
      const [x, z] = b.stand;
      this.avatar.position.set(x, this.surfaceY(x, z), z);
    }
  }

  private level(p: { x: number; z: number; y?: number }) {
    return this.onBridge(p) ? 1 : levelAt(p.x, p.z);
  }

  // ---------- 길찾기: 1칸(약 3m) 격자 위 A* (건물·급경사는 피해요) ----------
  private cellOf(x: number, z: number): [number, number] {
    const { min } = GEO.ground;
    return [Math.round(x - min[0]), Math.round(z - min[1])];
  }

  private gridSize() {
    const { min, max } = GEO.ground;
    return [Math.floor(max[0] - min[0]) + 1, Math.floor(max[1] - min[1]) + 1];
  }

  private cellFree(c: number, r: number) {
    const [cols, rows] = this.gridSize();
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    if (!this.walkGrid) this.walkGrid = new Int8Array(cols * rows);
    const i = r * cols + c;
    if (this.walkGrid[i] === 0) {
      const { min } = GEO.ground;
      this.walkGrid[i] = this.blocked(min[0] + c, min[1] + r) ? 2 : 1;
    }
    return this.walkGrid[i] === 1;
  }

  // 이웃한 두 격자점 사이도 막히지 않았는지. 대각선은 길어서 얇은 난간이 빠져나가지 않게 네 토막으로 나눠 봐요
  private midFree(c: number, r: number, dc: number, dr: number) {
    for (const q of dc && dr ? [2, 1, 3] : [2]) {
      const [c4, r4] = [c * 4 + dc * q, r * 4 + dr * q];
      const k = r4 * 4096 + c4;
      let ok = this.midGrid.get(k);
      if (ok === undefined) {
        const { min } = GEO.ground;
        ok = !this.blocked(min[0] + c4 / 4, min[1] + r4 / 4);
        this.midGrid.set(k, ok);
      }
      if (!ok) return false;
    }
    return true;
  }

  private segmentOk(a: { x: number; z: number }, b: { x: number; z: number }) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / 0.2));
    let px = a.x;
    let pz = a.z;
    let py = terrainY(px, pz);
    for (let k = 1; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const z = a.z + ((b.z - a.z) * k) / n;
      const y = terrainY(x, z);
      if (Math.abs(y - py) / (Math.hypot(x - px, z - pz) || 1) >= 0.9 * ELEV_SCALE || this.blocked(x, z) || this.avoided(x, z)) return false;
      // 광장 가장자리처럼 폭이 0.15칸인 얇은 턱도 놓치지 않게 사이를 한 번 더 봐요
      if (this.onWheels && this.stepAt((x + px) / 2, (z + pz) / 2)) return false;
      px = x;
      pz = z;
      py = y;
    }
    return true;
  }

  private props: Pt[][] = []; // 벤치·동상처럼 작은 시설물의 바닥 자리
  private posts = new Map<number, Post[]>(); // 나무·가로등·표지판 기둥처럼 둥근 시설물. 2칸 구역별로 나눠 빨리 찾아요
  private avoid: Pt[][] = []; // 이번 길찾기에서 피할 구역
  private avoided(x: number, z: number) {
    return this.avoid.some((p) => inside(p, x, z)) || (this.onWheels && this.stepAt(x, z));
  }

  // 휠체어: 이웃한 두 격자점 사이에 낀 얇은 턱(광장 가장자리 등)도 찾아요
  private stepBetween(ax: number, az: number, bx: number, bz: number) {
    if (!this.onWheels) return false;
    for (let k = 1; k < 10; k++) if (this.stepAt(ax + ((bx - ax) * k) / 10, az + ((bz - az) * k) / 10)) return true;
    return false;
  }

  // 유리 다리 지붕은 돌길 끝으로만 드나들어요. 나머지 길은 땅에서 찾아요
  private findPath(from: { x: number; z: number; y?: number }, to: THREE.Vector3): THREE.Vector3[] {
    const gate = new THREE.Vector3(BRIDGE.gate[0], terrainY(...BRIDGE.gate), BRIDGE.gate[1]);
    // 컨벤션센터 옆문 앞은 좁은 돌길 끝에서 건물 모서리를 돌아 들어가요
    const [out, into] = [inside(BRIDGE.nook, from.x, from.z), inside(BRIDGE.nook, to.x, to.z)];
    if (out !== into) {
      const corner = new THREE.Vector3(BRIDGE.corner[0], terrainY(...BRIDGE.corner), BRIDGE.corner[1]);
      const path = into ? [...this.findPath(from, gate), corner, to] : [corner, gate, ...this.findPath(gate, to)];
      const door = into ? to : from;
      this.lastPath.length += Math.hypot(corner.x - gate.x, corner.z - gate.z) + Math.hypot(door.x - corner.x, door.z - corner.z);
      return path;
    }
    // 마리아관 1층 출입구: 휠체어는 동쪽 경사로로 드나들어요. 걷는 사람도 경사로 위라면 아랫자락으로 가요
    const [sa, sb] = [rampStage(from.x, from.z), rampStage(to.x, to.z)];
    if (sa !== sb && (this.onWheels || Math.max(sa, sb) > 0)) {
      const way = RAMP_WAY.map(([x, z]) => new THREE.Vector3(x, terrainY(x, z), z));
      const [i, j] = [sa < 0 ? way.length - 1 : sa, sb < 0 ? way.length - 1 : sb];
      const mid = i < j ? way.slice(i, j + 1) : way.slice(j, i + 1).reverse();
      const head = this.groundPath(from, mid[0]);
      let { found, length } = this.lastPath;
      const tail = this.groundPath(mid[mid.length - 1], to);
      found &&= this.lastPath.found;
      length += this.lastPath.length;
      for (let k = 1; k < mid.length; k++) length += mid[k].distanceTo(mid[k - 1]);
      this.lastPath = { found, length };
      return [...head, ...mid.slice(1), ...tail];
    }
    const [a, b] = [this.onBridge(from), this.onBridge(to)];
    if (!a && !b) return this.groundPath(from, to);
    const turn = new THREE.Vector3(BRIDGE.turn[0], BRIDGE.y, BRIDGE.turn[1]);
    const inner = (p: { x: number }) => p.x < BRIDGE.turn[0];
    if (a && b) {
      this.lastPath = { found: true, length: Math.hypot(to.x - from.x, to.z - from.z) };
      return inner(from) === inner(to) ? [to] : [turn, to];
    }
    const [end, path] = a ? [from, this.groundPath(gate, to)] : [to, this.groundPath(from, gate)];
    const via = inner(end) ? [turn] : [];
    this.lastPath.length += Math.hypot(end.x - gate.x, end.z - gate.z);
    return a ? [...via, gate, ...path] : [...path, ...via, to];
  }

  private groundPath(from: { x: number; z: number }, to: THREE.Vector3): THREE.Vector3[] {
    this.avoid = [...NO_AUTO_ROUTE, ...this.standZones].filter((p) => !inside(p, from.x, from.z) && !inside(p, to.x, to.z));
    this.lastPath = { found: true, length: Math.hypot(to.x - from.x, to.z - from.z) };
    if (this.segmentOk(from, to)) return [to];
    this.lastPath = { found: false, length: Infinity };
    const { min } = GEO.ground;
    const [cols] = this.gridSize();
    const [sc, sr] = this.cellOf(from.x, from.z);
    const [gc, gr] = this.cellOf(to.x, to.z);
    const key = (c: number, r: number) => r * cols + c;
    const yAt = (c: number, r: number) => terrainY(min[0] + c, min[1] + r);
    const g = new Map<number, number>();
    const came = new Map<number, number>();
    const open: [number, number, number][] = []; // [f, c, r] 이진 힙
    const push = (n: [number, number, number]) => {
      open.push(n);
      let i = open.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (open[p][0] <= open[i][0]) break;
        [open[p], open[i]] = [open[i], open[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = open[0];
      const last = open.pop()!;
      if (open.length) {
        open[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < open.length && open[l][0] < open[m][0]) m = l;
          if (r < open.length && open[r][0] < open[m][0]) m = r;
          if (m === i) break;
          [open[m], open[i]] = [open[i], open[m]];
          i = m;
        }
      }
      return top;
    };
    const h = (c: number, r: number) => Math.hypot(c - gc, r - gr);
    g.set(key(sc, sr), 0);
    push([h(sc, sr), sc, sr]);
    let found = false;
    let guard = 0;
    // 같은 칸을 이웃마다 다시 재지 않게 기억해요
    const shun = new Map<number, boolean>();
    const avoidCell = (c: number, r: number) => {
      const k = key(c, r);
      let v = shun.get(k);
      if (v === undefined) shun.set(k, (v = this.avoided(min[0] + c, min[1] + r)));
      return v;
    };
    // 도착점 바로 옆 칸이라도 난간 너머면 조금 더 찾아보고, 그래도 없으면 처음 닿은 옆 칸으로 가요
    // 도착 직전 칸은 came에 섞지 않아요. 도착 칸을 거쳐 온 길이면 되짚을 때 끝없이 돌아요
    let last: number | undefined;
    let length = 0;
    const arrive = (c: number, r: number) => {
      last = key(c, r);
      length = (g.get(last) ?? 0) + Math.hypot(c - gc, r - gr);
      found = true;
    };
    let beside: [number, number] | null = null;
    let limit = 40000;
    while (open.length && guard++ < limit) {
      const [, c, r] = pop();
      if (Math.abs(c - gc) <= 1 && Math.abs(r - gr) <= 1 && !(c === gc && r === gr && beside)) {
        if (this.segmentOk({ x: min[0] + c, z: min[1] + r }, to)) {
          arrive(c, r);
          break;
        }
        if (!beside) {
          beside = [c, r];
          limit = Math.min(limit, guard + 1500);
        }
      }
      const gc0 = g.get(key(c, r)) ?? 0;
      const y0 = yAt(c, r);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (!dc && !dr) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (!this.cellFree(nc, nr) || avoidCell(nc, nr) || !this.midFree(c, r, dc, dr)) continue;
          const step = Math.hypot(dc, dr);
          const y1 = yAt(nc, nr);
          if (Math.abs(y1 - y0) / step >= 0.8 * ELEV_SCALE) continue;
          // 두 점 사이에 숨은 짧은 급경사도 걸러요
          const ym = yAt((c + nc) / 2, (r + nr) / 2);
          if ((Math.max(Math.abs(ym - y0), Math.abs(y1 - ym)) * 2) / step >= 0.92 * ELEV_SCALE) continue;
          const ng = gc0 + step;
          const k = key(nc, nr);
          if (ng < (g.get(k) ?? Infinity) && !this.stepBetween(min[0] + c, min[1] + r, min[0] + nc, min[1] + nr)) {
            g.set(k, ng);
            came.set(k, key(c, r));
            push([ng + h(nc, nr), nc, nr]);
          }
        }
      }
    }
    if (!found && beside) arrive(...beside);
    if (!found) return [to];
    this.lastPath = { found: true, length };
    const cells: THREE.Vector3[] = [];
    let k = last;
    while (k !== undefined && k !== key(sc, sr)) {
      const c = k % cols;
      const r = Math.floor(k / cols);
      cells.unshift(new THREE.Vector3(min[0] + c, 0, min[1] + r));
      k = came.get(k);
    }
    cells.push(to.clone());
    // 보이는 곳까지는 곧장 걸어가도록 꺾임점 줄이기
    const out: THREE.Vector3[] = [];
    let cur: { x: number; z: number } = from;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.segmentOk(cur, cells[j])) j--;
      const p = cells[j];
      p.y = terrainY(p.x, p.z);
      out.push(p);
      cur = p;
      i = j + 1;
    }
    return out;
  }

  private walkPath(steps: THREE.Vector3[]) {
    if (!steps.length) return;
    // 다솔길 차단기를 지나는 길이면 떠나기 전에 미리 알려요
    if (this.onWheels) {
      let a: { x: number; z: number } = this.avatar.position;
      for (const b of steps) {
        const t = (DASOL_BAR.x - a.x) / (b.x - a.x);
        const z = a.z + (b.z - a.z) * t;
        if (t >= 0 && t <= 1 && z < DASOL_BAR.from && z > DASOL_BAR.to) {
          this.cb.onNotice("다솔길 차단기를 지나가요. 마리아관 앞 차단기와 달리 리모컨으로 열 수 없어서 닫혀 있을 수도 있어요");
          break;
        }
        a = b;
      }
    }
    this.walkTo(steps[0]);
    this.queue = steps.slice(1);
  }

  // 다른 높이로 가야 하면 그 방향의 가장 가까운 엘리베이터까지 걸어가고, 도착하면 알림 (타고 나면 다음 엘리베이터로 이어서)
  private routeTo(dest: THREE.Vector3, rode = false) {
    this.standUp(); // 앉은 채로 길을 찾으면 탁자에 막혀요
    this.passTo = null;
    dest = this.freeSpot(dest);
    const ap = this.avatar.position;
    const here = this.level(ap);
    const want = this.level(dest);
    if (here === want || !this.lifts.length || rode) {
      const path = this.findPath(ap, dest);
      const { found } = this.lastPath;
      if (here === want || !this.lifts.length || found) {
        if (!found && this.passDetour(dest, dest)) return;
        // 걸어갈 수 있어도, 엘리베이터로 가는 길이 더 짧고 급경사를 덜 지나면 그쪽으로 안내해요. 내린 뒤에는 되돌아가지 않아요
        const steep = found ? this.yellowLength(ap, path) : Infinity;
        if (this.onWheels && !rode && steep > 0 && this.liftDetour(dest, found ? this.lastPath.length : Infinity, steep)) return;
        this.pending = null;
        this.walkPath(path);
        return;
      }
    }
    const up = want > here;
    const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let pick: (typeof this.lifts)[number] | null = null;
    let best = Infinity;
    for (const lf of this.lifts) {
      if (lf.cfg.sameLevel) continue;
      if (up ? lf.cfg.lowLevel !== here : lf.cfg.lowLevel + 1 !== here) continue;
      const enter = up ? lf.low : this.upperDoor(lf, ap);
      const leave = up ? this.upperDoor(lf, dest) : lf.low;
      const cost = flat(ap, enter) + flat(leave, dest);
      if (cost < best) {
        best = cost;
        pick = lf;
      }
    }
    // 엘리베이터 없이 걸어서 갈 수 있는 길(예: 비르투스관·다솔관 사이 오르막)이 더 가까우면 걸어가요
    const direct = this.findPath(ap, dest);
    const { found, length } = this.lastPath;
    const near = found && length <= best * 1.4 + 8;
    // 휠체어는 노란 급경사로 대신 엘리베이터를 먼저 안내해요. 엘리베이터로 돌아도 급경사가 줄지 않고 더 멀면 바로 가요(예: 다솔관 → 비르투스관)
    const steep = this.onWheels ? this.yellowLength(ap, direct) : 0;
    let round = false;
    if (pick && found && steep > 0) {
      const leave = up ? this.upperDoor(pick, dest) : pick.low;
      const first = this.findPath(ap, (up ? pick.low : this.upperDoor(pick, ap)).clone());
      const walk = this.lastPath;
      const rest = this.findPath(leave, dest);
      round =
        walk.found &&
        this.lastPath.found &&
        walk.length + this.lastPath.length > length &&
        this.yellowLength(ap, first) + this.yellowLength(leave, rest) >= steep;
    }
    if (!pick || (near && !steep) || round) {
      this.pending = null;
      this.walkPath(direct);
      return;
    }
    const door = (up ? pick.low : this.upperDoor(pick, ap)).clone();
    const path = this.findPath(ap, door);
    if (!this.lastPath.found && this.passDetour(door, dest)) return;
    this.pending = dest.clone();
    this.walkPath(path);
  }

  // 휠체어: 밖으로는 길이 없고 니콜스관 1층을 지나면 via에 닿을 때, 들어갈 문까지 안내해요. dest는 마지막 목적지
  private passDetour(via: THREE.Vector3, dest: THREE.Vector3): boolean {
    if (!this.onWheels) return false;
    const ap = this.avatar.position;
    const leg = (from: { x: number; z: number }, to: THREE.Vector3) => {
      const path = this.findPath(from, to);
      return this.lastPath.found ? { path, length: this.lastPath.length } : null;
    };
    const ins = this.doors.map((d) => ({ d, leg: leg(ap, d.at.clone()) }));
    if (!ins.some((v) => v.leg)) return false;
    const outs = this.doors.map((d) => ({ d, leg: leg(d.at, via) }));
    let best = Infinity;
    let go: { path: THREE.Vector3[]; to: string } | null = null;
    for (const a of ins)
      for (const b of outs) {
        if (a.d === b.d || !a.leg || !b.leg || a.leg.length + b.leg.length >= best) continue;
        best = a.leg.length + b.leg.length;
        go = { path: a.leg.path, to: b.d.id };
      }
    if (!go) return false;
    this.pending = dest.clone();
    this.passTo = go.to;
    this.walkPath(go.path);
    return true;
  }

  // 휠체어: 높이는 같아도 계단으로만 이어진 곳은 엘리베이터 한 번으로 돌아가는 길을 찾아 안내해요
  private liftDetour(dest: THREE.Vector3, limit = Infinity, steep = Infinity): boolean {
    const ap = this.avatar.position;
    let best = limit; // 이보다 짧고 급경사(steep)를 덜 지나는 길만 골라요
    let go: THREE.Vector3[] | null = null;
    for (const lf of this.lifts) {
      for (const up of [true, false]) {
        const path = this.findPath(ap, (up ? lf.low : this.upperDoor(lf, ap)).clone());
        const walk = this.lastPath;
        if (!walk.found || walk.length >= best) continue;
        const leave = up ? this.upperDoor(lf, dest) : lf.low;
        const rest = this.findPath(leave, dest);
        if (!this.lastPath.found || walk.length + this.lastPath.length >= best) continue;
        if (this.yellowLength(ap, path) + this.yellowLength(leave, rest) >= steep) continue;
        best = walk.length + this.lastPath.length;
        go = path;
      }
    }
    if (!go) return false;
    this.pending = dest.clone();
    this.walkPath(go);
    return true;
  }

  // 위층 문이 둘이면 p에서 가까운 쪽. 휠체어는 문 앞에 단이 없는 옆문을 써요
  private upperDoor(lf: (typeof this.lifts)[number], p: { x: number; z: number }) {
    if (!lf.side) return lf.high;
    const d = (e: THREE.Vector3) => Math.hypot(e.x - p.x, e.z - p.z);
    return this.onWheels || d(lf.side) < d(lf.high) ? lf.side : lf.high;
  }

  // 나무나 시설물 위를 눌렀으면 그 옆의 설 수 있는 자리로 바꿔요
  private freeSpot(p: THREE.Vector3) {
    if (this.onBridge(p) || !this.blocked(p.x, p.z)) return p;
    for (let r = 0.2; r < 3; r += 0.2) {
      for (let k = 0; k < 16; k++) {
        const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r;
        const z = p.z + Math.sin((k / 16) * Math.PI * 2) * r;
        if (levelAt(x, z) === levelAt(p.x, p.z) && !this.blocked(x, z)) return new THREE.Vector3(x, terrainY(x, z), z);
      }
    }
    return p;
  }

  cancelPending() {
    this.pending = null;
    this.passTo = null;
    if (this.guide?.phase === "walking" && this.guide.route.steps[this.guide.step].lift) this.setGuide("paused");
  }

  // 다음에 이어서 시작할 자리와 바라보는 방향. 앉아 있으면 벤치 앞에 선 자리예요
  getSpot(): Spot {
    const p = this.avatar.position;
    const b = this.seated ? this.benches[this.leftBench] : undefined;
    const [x, z] = b ? b.stand : [p.x, p.z];
    return { x, z, yaw: this.fp ? this.lookYaw : this.avatar.rotation.y, ...(this.onBridge(p) && { bridge: true }) };
  }

  // 그 자리에서 가장 가까운 곳의 이름. 이름 붙일 만한 곳이 멀면 null
  placeName(x: number, z: number): string | null {
    if (Math.hypot(x - GEO.plaza[0], z - GEO.plaza[1]) < 7) return "성당 앞 광장";
    let name: string | null = null;
    let best = 12;
    for (const b of BUILDINGS) {
      const poly = GEO.buildings[b.id];
      if (!poly && b.id !== "gate") continue;
      const d = poly ? (inside(poly, x, z) ? 0 : edgeDist(poly, x, z)) : Math.hypot(x - gateMid[0], z - gateMid[1]);
      if (d < best) {
        best = d;
        name = b.shortName;
      }
    }
    return name;
  }

  // 지난번 자리로 옮겨요. 지도가 바뀌어 막힌 자리면 같은 높이의 가까운 빈 곳을 찾고, 없으면 옮기지 않아요
  resumeAt(spot: Spot): boolean {
    const ok = (x: number, z: number) => !this.blocked(x, z) && !(this.onWheels && this.stepAt(x, z));
    const up = !!spot.bridge && inside(BRIDGE.walk, spot.x, spot.z);
    let at: Pt | null = up || ok(spot.x, spot.z) ? [spot.x, spot.z] : null;
    for (let r = 0.25; !at && r < 8; r += 0.25) {
      for (let k = 0; !at && k < 16; k++) {
        const x = spot.x + Math.cos((k / 16) * Math.PI * 2) * r;
        const z = spot.z + Math.sin((k / 16) * Math.PI * 2) * r;
        if (levelAt(x, z) === levelAt(spot.x, spot.z) && ok(x, z)) at = [x, z];
      }
    }
    if (!at) return false;
    const [x, z] = at;
    this.standUp(false);
    this.target = null;
    this.queue = [];
    this.pending = null;
    this.avatar.position.set(x, up ? BRIDGE.y : this.surfaceY(x, z), z);
    this.avatar.rotation.y = spot.yaw;
    this.lookYaw = spot.yaw;
    // 엘리베이터나 벤치 옆에서 시작하면 바로 묻거나 앉지 않고, 한 번 멀어진 뒤부터 반응해요
    this.disarm(x, z);
    this.leftBench = this.benches.findIndex((b) => Math.hypot(x - b.x, z - b.z) < 1.05);
    const y = this.avatar.position.y;
    const far = (this.camera.aspect < 0.8 ? 1.4 : 1) * FIT;
    this.controls.target.set(x, y + LOOK_Y, z);
    this.camera.position.set(x - Math.sin(spot.yaw) * 18 * far, y + LOOK_Y + 7 * far, z - Math.cos(spot.yaw) * 18 * far);
    this.controls.sync();
    this.clearView(true);
    return true;
  }

  // 그 자리에 이미 닿아 있는 동그라미는 한 번 멀어질 때까지 묻지 않아요
  private disarm(x: number, z: number) {
    for (const lf of this.lifts) {
      lf.armed = { up: Math.hypot(x - lf.low.x, z - lf.low.z) > LIFT_REARM, down: [lf.high, lf.side].every((e) => !e || Math.hypot(x - e.x, z - e.z) > LIFT_REARM) };
    }
    for (const e of this.entries) e.armed = Math.hypot(x - e.x, z - e.z) > ENTRY_R + 0.6;
    for (const d of this.doors) d.armed = Math.hypot(x - d.at.x, z - d.at.z) > PASS_R + 0.6;
  }

  // 동그라미 위에 선 채로 그 동그라미를 다시 누르면 바로 물어요
  private askAgain(p: THREE.Vector3) {
    const ap = this.avatar.position;
    const on = (e: { x: number; z: number } | undefined, r: number) => !!e && Math.hypot(ap.x - e.x, ap.z - e.z) < r && Math.hypot(p.x - e.x, p.z - e.z) < r;
    for (const lf of this.lifts) {
      if (on(lf.low, LIFT_R)) lf.armed.up = true;
      if (on(lf.high, LIFT_R) || on(lf.side, LIFT_R)) lf.armed.down = true;
    }
    for (const e of this.entries) if (on(e, ENTRY_R)) e.armed = true;
    for (const d of this.doors) if (on(d.at, PASS_R)) d.armed = true;
  }

  getPosition() {
    return { x: this.avatar.position.x, z: this.avatar.position.z };
  }

  // 니콜스관 1층 안을 지나 다른 문 앞으로 나와요
  passThrough(doorId: string) {
    const d = this.doors.find((v) => v.id === doorId);
    if (!d) return;
    this.standUp(false);
    this.avatar.position.copy(d.at);
    this.target = null;
    this.queue = [];
    this.disarm(d.at.x, d.at.z);
    const [ox, oz] = doorId === "east" ? [1, 0] : [0, 1]; // 문이 난 쪽
    this.avatar.rotation.y = this.lookYaw = Math.atan2(ox, oz);
    this.controls.target.copy(d.at).add(new THREE.Vector3(0, LOOK_Y, 0));
    this.camera.position.set(d.at.x + ox * 11 * FIT, d.at.y + 30 * FIT, d.at.z + oz * 11 * FIT);
    this.controls.sync();
    this.clearView(true);
    const p = this.pending;
    this.pending = null;
    this.passTo = null;
    if (p) this.routeTo(p);
  }

  rideElevator(liftId: string, dir: "up" | "down", side = false) {
    const lf = this.lifts.find((l) => l.cfg.id === liftId);
    if (!lf) return;
    const main = this.pending || this.onWheels ? this.upperDoor(lf, this.pending ?? lf.high) : lf.high;
    const to = dir === "down" ? lf.low : side && lf.side ? lf.side : main;
    this.standUp(false);
    this.avatar.position.copy(to);
    this.target = null;
    this.queue = [];
    lf.armed = { up: dir !== "down", down: dir !== "up" };
    const guided = this.guide && dir === "up" && this.guide.route.steps[this.guide.step].lift === liftId;
    const poly = GEO.buildings[lf.cfg.building];
    const [cx, cz] = poly ? centroid(poly) : gateMid;
    const ox = to.x - cx;
    const oz = to.z - cz;
    const ol = Math.hypot(ox, oz) || 1;
    this.lookYaw = Math.atan2(ox, oz);
    this.controls.target.copy(to).add(new THREE.Vector3(0, LOOK_Y, 0));
    this.camera.position.set(to.x + (ox / ol) * 11 * FIT, to.y + 30 * FIT, to.z + (oz / ol) * 11 * FIT);
    this.controls.sync();
    this.clearView(true);
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.routeTo(p, true);
    } else if (guided) this.guideStep(this.guide!.step + 1);
  }

  // ---------- '가는 길 보기' 따라가기: 정해 둔 점을 한 구간씩 걸어요 ----------
  startGuide(route: RouteGuide) {
    this.setCharacter("wheel");
    const [x, z] = route.steps[0].path![0];
    const [nx, nz] = route.steps[0].path![1];
    this.resumeAt({ x, z, yaw: Math.atan2(nx - x, nz - z) });
    this.guide = { route, step: 0, phase: "walking" };
    this.guideStep(0);
  }

  stopGuide() {
    if (!this.guide) return;
    if (this.guide.phase === "walking") {
      this.target = null;
      this.queue = [];
    }
    this.guide = null;
    this.cb.onGuide(null);
  }

  // 멈춘 자리에서 가장 가까운 구간으로 돌아가 이어서 걸어요
  resumeGuide() {
    const g = this.guide;
    if (!g || g.phase === "arrived") return;
    this.setCharacter("wheel");
    this.standUp();
    this.pending = null;
    const ap = this.avatar.position;
    const s = g.route.steps[g.step];
    const lf = s.lift ? this.lifts.find((l) => l.cfg.id === s.lift) : undefined;
    if (lf && Math.hypot(ap.x - lf.low.x, ap.z - lf.low.z) < LIFT_R) {
      this.setGuide("walking");
      this.cb.onElevator(lf.cfg.id, "up");
      return;
    }
    // 엘리베이터 앞에서 멀어졌으면 앞 구간의 끝으로 돌아가요
    const at = s.path ? g.step : g.step - 1;
    const path = g.route.steps[at].path!;
    let next = 1;
    let best = Infinity;
    for (let i = 1; i < path.length; i++) {
      const d = edgeDist([path[i - 1], path[i]], ap.x, ap.z);
      if (d < best) [best, next] = [d, i];
    }
    const [x, z] = path[next];
    const back = this.findPath(ap, new THREE.Vector3(x, terrainY(x, z), z));
    if (!this.lastPath.found) {
      this.cb.onNotice("이 자리에서는 이어서 갈 수 없어요. ‘전체 순서’에서 정문부터 다시 따라가 주세요");
      return;
    }
    g.step = at;
    this.quiet = at === g.route.steps.length - 1;
    this.walkPath([...back, ...path.slice(next + 1).map(([a, b]) => new THREE.Vector3(a, terrainY(a, b), b))]);
    this.setGuide("walking");
  }

  private setGuide(phase: GuideState["phase"]) {
    const g = this.guide;
    if (!g) return;
    g.phase = phase;
    this.cb.onGuide({ id: g.route.id, step: g.step, phase });
  }

  private guideStep(step: number) {
    const g = this.guide;
    if (!g) return;
    const last = g.route.steps.length - 1;
    if (step > last) return this.setGuide("arrived");
    g.step = step;
    const { path } = g.route.steps[step];
    if (path) {
      this.quiet = step === last; // 도착한 문 앞에서는 엘리베이터나 실내를 묻지 않아요
      this.walkPath(path.slice(1).map(([x, z]) => new THREE.Vector3(x, terrainY(x, z), z)));
    }
    this.setGuide("walking");
  }

  // 구간 끝에 닿으면 다음으로 넘어가고, 다른 곳으로 가면 멈춘 것으로 봐요
  private checkGuide() {
    const g = this.guide;
    if (!g || g.phase !== "walking") return;
    const p = this.avatar.position;
    const s = g.route.steps[g.step];
    if (!s.path) {
      const low = this.lifts.find((l) => l.cfg.id === s.lift)!.low;
      if (this.target || Math.hypot(p.x - low.x, p.z - low.z) > LIFT_REARM) this.setGuide("paused");
      return;
    }
    const [x, z] = s.path[s.path.length - 1];
    if (this.target) {
      const goal = this.queue.length ? this.queue[this.queue.length - 1] : this.target;
      if (Math.hypot(goal.x - x, goal.z - z) > 0.01) this.setGuide("paused");
      return;
    }
    // 엘리베이터 앞에서는 동그라미에 들어서는 순간 멈추고 물어요
    const near = g.route.steps[g.step + 1]?.lift ? LIFT_R : 0.3;
    if (Math.hypot(p.x - x, p.z - z) <= near) this.guideStep(g.step + 1);
    else this.setGuide("paused");
  }

  private addLamp(x: number, z: number) {
    const y = terrainY(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * FIT, 0.08 * FIT, 1.8 * FIT, 6), mat("#2E3A55"));
    post.position.set(x, y + 0.9 * FIT, z);
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 * FIT, 0), this.lampMat);
    bulb.position.set(x, y + 1.9 * FIT, z);
    this.scene.add(post, bulb);
    this.addPost(x, z, 0.32);
  }

  // 대운동장 구조물: 구령대, ㄷ자 계단식 스탠드, 남서쪽 주차장
  private buildPlaygroundStructures() {
    const yaw = Math.atan2(FIELD.ux, FIELD.uz);
    const pgPt = fieldPt;
    // 로컬 (s, t) 중심의 상자 지오메트리를 월드 좌표로 배치
    const makeBox = (wS: number, h: number, wT: number, s: number, yCenter: number, t: number) => {
      const g = new THREE.BoxGeometry(wT, h, wS);
      g.rotateY(yaw);
      const [wx, wz] = pgPt(s, t);
      g.translate(wx, yCenter, wz);
      return g.index ? g.toNonIndexed() : g;
    };
    const pushColored = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, hex: string) => {
      const col = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      g.deleteAttribute("uv");
      list.push(g);
    };

    // 1. 계단식 스탠드 (노란 칠 4구간: 북서 좌·우, 남서, 북동)
    const standGeos: THREE.BufferGeometry[] = [];
    const addStandRun = (
      s0: number,
      s1: number,
      t0: number,
      t1: number,
      steps: number,
      maxH: number,
      riseDir: "negT" | "negS" | "posS",
    ) => {
      const lenS = s1 - s0;
      const lenT = t1 - t0;
      const [mx, mz] = pgPt((s0 + s1) / 2, (t0 + t1) / 2);
      const refY = terrainY(mx, mz);
      const base = refY - 1.2;
      for (let i = 0; i < steps; i++) {
        const f0 = i / steps;
        const f1 = (i + 1) / steps;
        const topY = refY + maxH * f1;
        const h = Math.max(0.25, topY - base);
        let cs = (s0 + s1) / 2;
        let ct = (t0 + t1) / 2;
        let ws = lenS;
        let wt = lenT;
        if (riseDir === "negT") {
          // t1(운동장 쪽)에서 t0(바깥쪽)으로 올라감
          const ta = t1 - lenT * f0;
          const tb = t1 - lenT * f1;
          ct = (ta + tb) / 2;
          wt = Math.abs(ta - tb) + 0.04;
        } else if (riseDir === "negS") {
          // s1(운동장 쪽)에서 s0(주차장 쪽)으로 올라감
          const sa = s1 - lenS * f0;
          const sb = s1 - lenS * f1;
          cs = (sa + sb) / 2;
          ws = Math.abs(sa - sb) + 0.04;
        } else {
          // s0(운동장 쪽)에서 s1(콘서트홀 쪽)으로 올라감
          const sa = s0 + lenS * f0;
          const sb = s0 + lenS * f1;
          cs = (sa + sb) / 2;
          ws = Math.abs(sb - sa) + 0.04;
        }
        standGeos.push(makeBox(ws, h, wt, cs, base + h / 2, ct));
        if (i < 2) {
          // 땅이 낮은 단보다 솟은 끝자리는 땅을 따라가는 판으로 덮어요. 나머지는 단 속에 숨어요
          const g = new THREE.PlaneGeometry(wt, ws, Math.ceil(wt / 0.4), Math.ceil(ws / 0.4));
          g.rotateX(-Math.PI / 2);
          g.rotateY(yaw);
          const [wx, wz] = pgPt(cs, ct);
          g.translate(wx, 0, wz);
          const gp = g.attributes.position;
          for (let k = 0; k < gp.count; k++) gp.setY(k, Math.max(topY - 0.01, paveY(gp.getX(k), gp.getZ(k)) + 0.02));
          standGeos.push(g.toNonIndexed());
          g.dispose();
        }
        const box: Pt[] = [pgPt(cs - ws / 2, ct - wt / 2), pgPt(cs + ws / 2, ct - wt / 2), pgPt(cs + ws / 2, ct + wt / 2), pgPt(cs - ws / 2, ct + wt / 2)];
        this.flats.push({ poly: box, y: topY, step: true });
      }
      this.standZones.push([pgPt(s0, t0), pgPt(s1, t0), pgPt(s1, t1), pgPt(s0, t1)]);
    };
    addStandRun(-1.2, 10.2, -2.8, -0.2, 6, 1.05, "negT"); // 북서 좌측
    addStandRun(15.4, 33.6, -2.8, -0.2, 6, 1.05, "negT"); // 북서 우측
    addStandRun(LOT_STAND.s0, LOT_STAND.s1, LOT_STAND.t0, LOT_STAND.t1, 5, LOT_STAND.rise, "negS"); // 남서쪽(주차장 옆)
    addStandRun(33.0, 35.4, -0.4, 19.0, 6, 1.05, "posS"); // 북동쪽(콘서트홀 쪽)

    const mergedStands = mergeGeometries(standGeos, false);
    for (const g of standGeos) g.dispose();
    if (mergedStands) {
      const m = new THREE.Mesh(mergedStands, mat("#BFBDB6", { roughness: 0.86 }));
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.deck = true;
      this.pickables.push(m);
      this.scene.add(m);
    }

    // 2. 구령대 (빨간 네모: 북서 변 중앙 좌측, 기단 + 앞계단 + 흰 기둥 + 평지붕)
    const podGeos: THREE.BufferGeometry[] = [];
    const ps0 = 10.4;
    const ps1 = 15.2;
    const pt0 = -2.5;
    const pt1 = -0.3;
    const pCs = (ps0 + ps1) / 2;
    const pCt = (pt0 + pt1) / 2;
    const pW = ps1 - ps0;
    const pD = pt1 - pt0;
    const [pmx, pmz] = pgPt(pCs, pCt);
    const pGround = terrainY(pmx, pmz);
    const pBase = pGround - 0.8;
    const deckY = pGround + 0.58;
    // 기단 본체
    pushColored(podGeos, makeBox(pW, deckY - pBase, pD, pCs, (deckY + pBase) / 2, pCt), "#D8D6D0");
    // 앞쪽 소계단 3단
    for (let i = 0; i < 3; i++) {
      const sy = pGround + ((deckY - pGround) * (3 - i)) / 3;
      const sh = Math.max(0.15, sy - pBase);
      pushColored(podGeos, makeBox(1.8, sh, 0.26, pCs, pBase + sh / 2, pt1 + 0.13 + i * 0.24), "#E5E3DD");
    }
    // 흰색 기둥 6개 (앞3, 뒤3)
    const colH = 0.95;
    for (const sc of [ps0 + 0.25, pCs, ps1 - 0.25]) {
      for (const tc of [pt0 + 0.22, pt1 - 0.22]) {
        pushColored(podGeos, makeBox(0.13, colH, 0.13, sc, deckY + colH / 2, tc), "#EFEFEC");
      }
    }
    // 평평한 흰색 지붕(캐노피)
    const roofY = deckY + colH;
    pushColored(podGeos, makeBox(pW + 0.35, 0.16, pD + 0.35, pCs, roofY + 0.08, pCt), "#F5F5F2");
    // 뒤쪽 난간/벽
    pushColored(podGeos, makeBox(pW, 0.32, 0.1, pCs, deckY + 0.16, pt0 + 0.08), "#E4E2DC");

    const mergedPod = mergeGeometries(podGeos, false);
    for (const g of podGeos) g.dispose();
    if (mergedPod) {
      const m = new THREE.Mesh(
        mergedPod,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }
    // 구령대 충돌 영역 등록
    this.solids.push([pgPt(ps0, pt0), pgPt(ps1, pt0), pgPt(ps1, pt1), pgPt(ps0, pt1)]);
    this.props.push([pgPt(pCs - 0.9, pt1), pgPt(pCs + 0.9, pt1), pgPt(pCs + 0.9, pt1 + 0.74), pgPt(pCs - 0.9, pt1 + 0.74)]);

    // 3. 대운동장 주차장 (파란 네모: 아스팔트 + 구획선 + 파란 표지판 + 주차 차량)
    const pkS0 = -9.6;
    const pkS1 = -3.4;
    const pkT0 = 1.8;
    const pkT1 = 13.0;
    const pkCs = (pkS0 + pkS1) / 2;
    const pkCt = (pkT0 + pkT1) / 2;
    const pkW = pkS1 - pkS0;
    const pkL = pkT1 - pkT0;
    const pkY = LOT_Y - 0.1; // 바닥판 윗면 = LOT_Y

    const lotGeos: THREE.BufferGeometry[] = [];
    // 아스팔트 바닥판, 스탠드 윗단과 잇는 보도, 언덕 위쪽 진입로
    pushColored(lotGeos, makeBox(pkW, 0.24, pkL, pkCs, pkY - 0.02, pkCt), "#7B7F87");
    pushColored(lotGeos, makeBox(LOT.s1 - pkS1, 0.24, pkL, (pkS1 + LOT.s1) / 2, pkY - 0.02, pkCt), "#C9C6BD");
    const drive = new THREE.PlaneGeometry(1, 1, 12, 8);
    const dp = drive.attributes.position;
    for (let i = 0; i < dp.count; i++) {
      const s = LOT.s0 + 0.001 + (dp.getX(i) + 0.5) * (LOT.s1 - LOT.s0 - 0.002);
      const [x, z] = pgPt(s, LOT.t0 + 0.001 + (0.5 - dp.getY(i)) * (LOT.t1 - LOT.t0));
      dp.setXYZ(i, x, terrainY(x, z) + (dp.getY(i) > 0.49 ? 0.03 : 0.012), z);
    }
    const driveFlat = drive.toNonIndexed();
    driveFlat.computeVertexNormals();
    pushColored(lotGeos, driveFlat, "#7B7F87");
    // 옹벽과 그 위 난간: 길 쪽, 아래쪽 끝, 스탠드가 닿지 않는 운동장 쪽
    const retain = (s0: number, t0: number, s1: number, t1: number) => {
      const n = Math.max(1, Math.round(Math.hypot(s1 - s0, t1 - t0) / 0.9));
      for (let k = 0; k < n; k++) {
        const [cs, ct] = [s0 + ((s1 - s0) * (k + 0.5)) / n, t0 + ((t1 - t0) * (k + 0.5)) / n];
        const [ws, wt] = [Math.abs(s1 - s0) / n || 0.2, Math.abs(t1 - t0) / n || 0.2];
        const top = (lotY(...pgPt(Math.min(LOT.s1 - 0.01, Math.max(LOT.s0 + 0.01, cs)), Math.min(LOT.t2 - 0.01, ct))) ?? LOT_Y) + 0.06;
        const low = baseY(...pgPt(cs, ct)) - 0.5;
        pushColored(lotGeos, makeBox(ws, top - low, wt, cs, (top + low) / 2, ct), k % 2 ? "#B7B4AB" : "#BDBAB1");
        if (top - low < 0.75) continue; // 땅과 거의 같은 높이면 난간이 없어요
        pushColored(lotGeos, makeBox(0.06, 0.5, 0.06, cs, top + 0.25, ct), "#E9EAE6");
        for (const h of [0.26, 0.48]) pushColored(lotGeos, makeBox(ws > wt ? ws : 0.04, 0.04, ws > wt ? 0.04 : wt, cs, top + h, ct), "#E9EAE6");
      }
      const [a, b] = [pgPt(s0 - 0.05, t0 - 0.05), pgPt(s1 + 0.05, t1 + 0.05)];
      this.props.push([a, pgPt(s1 + 0.05, t0 - 0.05), b, pgPt(s0 - 0.05, t1 + 0.05)]);
    };
    retain(LOT.s0, LOT.t0, LOT.s0, LOT.t2);
    retain(LOT.s0, LOT.t2, LOT.s1, LOT.t2);
    retain(LOT.s1, LOT_STAND.t1, LOT.s1, LOT.t2);
    retain(LOT.s1, LOT.t0, LOT.s1, LOT_STAND.t0);
    // 주차 구획선 (양쪽 각 6면)
    for (let i = 0; i <= 6; i++) {
      const tt = pkT0 + 0.9 + i * 1.55;
      pushColored(lotGeos, makeBox(1.9, 0.03, 0.08, pkS0 + 1.15, pkY + 0.115, tt), "#F2F2EE");
      pushColored(lotGeos, makeBox(1.9, 0.03, 0.08, pkS1 - 1.15, pkY + 0.115, tt), "#F2F2EE");
    }
    // 파란 주차장 표지판 (언덕 위쪽 입구 모서리)
    pushColored(lotGeos, makeBox(0.08, 1.1, 0.08, pkS0 + 0.35, pkY + 0.55, pkT0 + 0.2), "#9CA3AF");
    pushColored(lotGeos, makeBox(0.45, 0.45, 0.08, pkS0 + 0.35, pkY + 1.15, pkT0 + 0.2), "#2563EB");

    const [signX, signZ] = pgPt(pkS0 + 0.35, pkT0 + 0.2);
    this.addPost(signX, signZ, 0.4);
    // 주차된 로우폴리 자동차 5대
    const cars: [number, number, string][] = [
      [pkS0 + 1.2, pkT0 + 1.65, "#C83E3B"], // 붉은 차
      [pkS0 + 1.2, pkT0 + 3.2, "#E8EAEF"], // 흰 차
      [pkS0 + 1.2, pkT0 + 6.3, "#4B5563"], // 진회색 차
      [pkS1 - 1.2, pkT0 + 4.75, "#D1D5DB"], // 은색 차
      [pkS1 - 1.2, pkT0 + 9.4, "#F3F4F6"], // 흰 차
    ];
    for (const [cs, ct, color] of cars) {
      const cy = pkY + 0.1;
      pushColored(lotGeos, makeBox(1.35, 0.34, 0.68, cs, cy + 0.19, ct), color);
      pushColored(lotGeos, makeBox(0.75, 0.24, 0.58, cs - 0.05, cy + 0.46, ct), "#DCE4EE");
      this.props.push([pgPt(cs - 0.68, ct - 0.34), pgPt(cs + 0.68, ct - 0.34), pgPt(cs + 0.68, ct + 0.34), pgPt(cs - 0.68, ct + 0.34)]);
    }

    const mergedLot = mergeGeometries(lotGeos, false);
    for (const g of lotGeos) g.dispose();
    if (mergedLot) {
      const m = new THREE.Mesh(
        mergedLot,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.lot = true;
      this.pickables.push(m); // 바닥을 누르면 땅처럼 걸어가요
      this.scene.add(m);
    }
  }

  private buildPlaza() {
    // 예수성심광장: 벤치와 가로등
    for (const [x, z, yaw] of [[-57, 9.1, 0], [-53, 9.1, 0], [-49, 9.1, 0], [-47.2, 12.4, -Math.PI / 2], ...DECK_BENCHES]) this.addBench(x, z, yaw);
    for (const [x, z] of [[-59.6, 13.9], [-46.2, 14], [-58.7, 8.9], [-46.2, 8.9]]) this.addLamp(x, z);
  }

  private mixed: { x: number; z: number; s: number }[] = []; // 종류를 나중에 정할 자리
  private plant: Plant = (kind, x, z, s, o) => {
    if (kind === "mix") {
      this.mixed.push({ x, z, s });
      return;
    }
    const r = this.grove.plant(kind, x, o?.y ?? terrainY(x, z), z, s, o);
    if (r > 0) this.addPost(x, z, this.besideSeat(x, z, r));
  };

  // 정해진 나무를 다 심은 뒤, 남은 자리에 둘레와 어울리는 나무를 골라 심어요
  private plantMixed() {
    const shapes = [...this.solids, ...this.props];
    const spots = this.mixed.map((t) => ({ ...t, gap: Math.min(...shapes.map((p) => edgeDist(p, t.x, t.z))) }));
    this.grove.mix(spots).forEach((kind, i) => this.plant(kind, spots[i].x, spots[i].z, spots[i].s));
    this.mixed = [];
  }

  // 숲. 낮은 사양 기기에서는 절반만.
  private buildForest() {
    // 지혜의길 차도와 약학관 앞 주차장(포장면) 안에는 나무를 심지 않아요 (사진 3972)
    const all = (GEO.forest ?? []).filter(([x, z]) => !(dasolFront(x, z) || pinewoodClear(x, z) || andreaClear(x, z) || inside(SMOKING_CLEAR, x, z) || dormDoor(x, z) || inside(HILL_TREES_CLEAR, x, z) || hillPathClear(x, z) || fieldWalkClear(x, z) || rotcLotClear(x, z) || inside(LOT_POLY, x, z) || edgeDist(LOT_POLY, x, z) < 1 || (x > 3 && x < 42.8 && z > -29.6 && z < -25.6) || (x > 44 && x < 56 && z > -65.8 && z < -56.6) || (x >= 55.8 && x < 62 && z > -73 && z < -56.6)) && !this.benches.some((b) => Math.hypot(b.x - x, b.z - z) < 1)); // 의자와 겹치는 자리도 빼요
    const list = this.lowEnd ? all.filter((_, i) => i % 2 === 0) : all;
    if (!list.length) return;
    for (const [x, z, s] of list) this.plant("mix", x, z, s);
  }

  private buildTrees() {
    const clear = ([x, z]: number[]) =>
      (x > 55.8 && x < 62.4 && z > -73 && z < -56) || // 성심관 앞 주차장
      (x > 73 && x < 86.5 && z > -68 && z < -54.5) || // 테니스장 두 면
      inside([[82.5, -55.5], [92.5, -65.8], [103.5, -54], [94, -42.3]], x, z) ||
      (x > CHURCH_SQUARE.x[0] && x < CHURCH_SQUARE.x[1] && z > CHURCH_SQUARE.z[0] && z < CHURCH_SQUARE.z[1]) || // 성당 앞 광장
      (x > 3 && x < 42.8 && z > -29.6 && z < -26.6) || // 지혜의길 차도
      (x > -19.9 && x < -16.4 && z > -14 && z < -9) || // 밤비노관 3층 진입로
      (x > -46 && x < -36 && z > -10 && z < 10.6) || // 니콜스관 서쪽 돌계단과 벽돌길
      underpassClear(x, z) || // 마리아관 앞마당
      andreaClear(x, z) || // 안드레아 마루광장과 김수환관 쪽 마당
      pinewoodClear(x, z) || // 성당 광장 뒤 솔숲과 보행로
      Math.hypot(x - 67.5, z + 37) < 4 || // 콘서트홀 정문 앞
      dormDoor(x, z) ||
      dasolFront(x, z) ||
      inside(SMOKING_CLEAR, x, z) || // 스동 단상 아래 흡연구역
      hillPathClear(x, z) || // 판석길과 성모상 앞
      fieldWalkClear(x, z) || // 대운동장 스탠드 위 보행로
      rotcLotClear(x, z) || // 학군단 앞 주차장
      inside(LOT_POLY, x, z) || edgeDist(LOT_POLY, x, z) < 1 || // 대운동장 주차장
      inside(HILL_TREES_CLEAR, x, z) || // 성모동산과 벽돌 계단(나무를 따로 심어요)
      Math.hypot(x - 5, z - 22.5) < 3; // 갈림길 성상 둘레
    const list = [...GEO.trees, ...GROVE_TREES].filter(([x, z]) => !clear([x, z]) && !this.solids.some((p) => inside(p, x, z) || edgeDist(p, x, z) < 1.5));
    for (const [x, z, s] of list) this.plant("mix", x, z, s);
  }

  private addLabel(text: string, at: THREE.Vector3, kind = "building") {
    const div = document.createElement("div");
    div.className = `ct-label ct-label--${kind}`;
    div.textContent = text;
    const obj = new CSS2DObject(div);
    obj.position.copy(at);
    this.scene.add(obj);
    // 하늘색 이름표(출입구·경사로·계단·엘리베이터)는 처음엔 숨기고 가까이 가면 보여요
    if (kind === "lift") {
      obj.visible = false;
      this.placeLabels.push(obj);
    } else this.labelList.push(obj);
    return obj;
  }

  // 다른 건물 벽이나 언덕 뒤에 있는 이름표인지. 자기 건물에 가린 건물 이름은 그대로 두고, 두 번 이어서 같을 때만 바꿔 깜빡이지 않게 해요
  private checkBehind(l: CSS2DObject, range: number) {
    const data = l.userData as { of?: string; behind?: boolean; next?: boolean };
    const eye = this.camera.position;
    const p = this.avatar.position;
    if (data.of === undefined && Math.hypot(l.position.x - p.x, l.position.z - p.z) > range) return;
    const dir = l.position.clone().sub(eye);
    const far = dir.length() - 1; // 벽에 바로 붙은 이름표
    this.sight.set(eye, dir.normalize());
    const now = far > 0 && (this.walls.hit(this.sight, far, -Infinity, { skip: data.of, open: (at) => this.seeThrough.hides(at) }) || this.seeThrough.hill(this.sight, far));
    if (now === data.next || data.behind === undefined) data.behind = now;
    data.next = now;
  }

  // 캐릭터에서 가까운 순서로 최대 세 개. 서로 겹치면 더 가까운 것만 남겨요
  private updatePlaceLabels(dt: number) {
    this.placeLabelTimer -= dt;
    if (this.placeLabelTimer > 0) return;
    this.placeLabelTimer = 0.15;
    const p = this.avatar.position;
    const { clientWidth: w, clientHeight: h } = this.container;
    this.camera.updateMatrixWorld();
    for (const l of this.labelList) if (l.visible) this.checkBehind(l, Infinity);
    for (const l of this.placeLabels) this.checkBehind(l, PLACE_LABEL_RANGE + 1.5);
    const near = this.placeLabels
      .filter((l) => !l.userData.off && !l.userData.behind)
      .map((l) => ({ l, d: Math.hypot(l.position.x - p.x, (l.position.y - p.y - 2) * 1.5, l.position.z - p.z) }))
      .filter(({ l, d }) => d < (l.visible ? PLACE_LABEL_RANGE + 1.5 : PLACE_LABEL_RANGE))
      .sort((a, b) => a.d - b.d);
    const shown: { l: CSS2DObject; x: number; y: number; half: number }[] = [];
    for (const { l } of near) {
      if (shown.length === 3) break;
      const v = l.position.clone().project(this.camera);
      if (v.z > 1) continue;
      const [x, y] = [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
      const half = (l.element.textContent?.length ?? 0) * 5.6 + 12;
      if (shown.some((o) => Math.abs(o.x - x) < o.half + half && Math.abs(o.y - y) < 28)) continue;
      shown.push({ l, x, y, half });
    }
    for (const l of this.placeLabels) l.visible = shown.some((o) => o.l === l);
  }

  // 이름표가 캐릭터나 하늘색 이름표를 가리면 위로 비켜 올리고, 건물 이름끼리 겹치면 가까운 건물만 남겨요.
  // hold: 시점을 돌리는 중이라 지금 보이는 이름표를 그대로 둬요
  private arrangeLabels(hold: boolean) {
    const { clientWidth: w, clientHeight: h } = this.container;
    const p = this.avatar.position;
    const v = new THREE.Vector3();
    const at = (x: number, y: number, z: number) => {
      v.set(x, y, z).project(this.camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, ahead: v.z < 1 };
    };
    this.camera.updateMatrixWorld();
    if (hold) {
      for (const l of [...this.labelList, ...this.placeLabels]) {
        const size = l.visible ? this.fit.size(l.element) : undefined;
        if (size) this.fit.slide(l.element, this.fit.shift(at(l.position.x, l.position.y, l.position.z).x, size[0]));
      }
      return;
    }
    const feet = at(p.x, p.y, p.z);
    const tag = at(p.x, p.y + 3.3 * CHAR_SCALE, p.z);
    const half = Math.max(14, Math.abs(tag.y - feet.y) * 0.3);
    const taken: { x0: number; x1: number; y0: number; y1: number; name?: boolean }[] = this.fp ? [] : [{ x0: feet.x - half, x1: feet.x + half, y0: tag.y - 13, y1: feet.y }];
    // 하늘색 이름표 먼저, 그다음 캐릭터에게 가까운 건물부터. 이미 보이던 이름은 조금 우대해 번갈아 깜빡이지 않게 해요
    const boxes = [...this.labelList, ...this.placeLabels]
      .filter((l) => l.visible || l.element.style.translate)
      .map((l) => {
        const place = this.placeLabels.includes(l);
        const shown = !l.element.classList.contains("is-cut");
        const d = Math.hypot(l.position.x - p.x, l.position.z - p.z);
        return { l, place, shown, rank: place ? d - 1e6 : shown ? d * 0.85 : d, ...at(l.position.x, l.position.y, l.position.z) };
      })
      .sort((a, b) => a.rank - b.rank);
    for (const { l, place, shown, x: x0, y, ahead } of boxes) {
      const el = l.element;
      const was = el.style.translate;
      let up = 0;
      if (l.visible && ahead) {
        const size = this.fit.size(el);
        if (size) {
          const dx = this.fit.shift(x0, size[0]);
          const x = x0 + dx;
          const gap = was ? 8 : 4; // 경계에서 오르락내리락하지 않게
          let crowded = !!l.userData.behind;
          for (let i = 0; !crowded && i < taken.length; i++) {
            const o = taken[i];
            const g = o.name ? (shown ? 0 : 6) : gap;
            if (x + size[0] + g > o.x0 && x - size[0] - g < o.x1 && y - up + size[1] + g > o.y0 && y - up - size[1] - g < o.y1) {
              if (o.name) {
                crowded = true;
                break;
              }
              up = y + size[1] + 9 - o.y0;
              i = -1; // 올라간 자리에서 다른 이름표와 겹치는지 처음부터 다시 봐요
            }
          }
          if (this.fit.place(el, x0, y - up, size, dx, crowded)) taken.push({ x0: x - size[0], x1: x + size[0], y0: y - up - size[1], y1: y - up + size[1], name: !place });
        }
      }
      const now = up ? `0 ${-Math.round(up)}px` : "";
      if (now !== was) el.style.translate = now;
    }
  }

  private buildAvatar() {
    this.avatar.scale.setScalar(CHAR_SCALE);
    this.scene.add(this.avatar);
    this.meLabel = this.addLabel("나", new THREE.Vector3(0, 3.3, 0), "me");
    this.scene.remove(this.meLabel);
    this.avatar.add(this.meLabel);
    this.labelList = this.labelList.filter((l) => l !== this.meLabel);
    this.dressAvatar();
  }

  private ride: Ride = "alone";
  private avatarLoadSeq = 0;
  private disposed = false;

  // 고른 캐릭터와 옷에 맞는 모델(.glb)로 갈아 끼워요. 다 불러올 때까지, 그리고 못 불러왔을 때는 지금 모습을 그대로 둬요.
  private dressAvatar() {
    const seq = ++this.avatarLoadSeq;
    const [id, outfit] = [this.character, this.outfit];
    this.cb.onDressing(true);
    void tryLoadCharacterGlb(id, outfit, this.ride)
      .catch(() => null)
      .then((glbRig) => {
        if (this.disposed || seq !== this.avatarLoadSeq) {
          if (glbRig) disposeRig(glbRig);
          return;
        }
        this.cb.onDressing(false);
        if (!glbRig) {
          this.cb.onNotice(NO_MODEL_NOTICE);
          return;
        }
        this.backToChair();
        if (this.rig) {
          this.avatar.remove(this.rig.group);
          disposeRig(this.rig);
        }
        this.rig = glbRig;
        this.avatar.add(glbRig.group);
        if (this.seated) this.sitPose();
      });
  }

  private get onWheels() {
    return this.character === "wheel";
  }

  // ---------- 공개 메서드 ----------
  setSeason(season: Season) {
    const look = LOOKS[season];
    const sky = new THREE.Color(look.sky);
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 140, 330);
    this.hemi.color.set(look.hemi);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemiPower;
    this.sun.color.set(look.sun);
    this.sun.intensity = look.sunPower;
    this.sunOffset.set(...look.sunAt);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);
    for (const m of this.sideMats) m.emissiveIntensity = look.glow;
    this.lampMat.emissiveIntensity = look.lamp;
    this.seasons.set(season);
    this.grove.set(season);
    this.events?.set(season);
    this.walkGrid = null;
    this.midGrid.clear();
    // 볼거리가 놓일 자리에 서 있었으면 옆으로 비켜 서요
    const e = this.events?.hit(this.avatar.position.x, this.avatar.position.z, 0.3);
    if (e) {
      const p = this.avatar.position;
      [p.x, p.z] = this.events!.aside(e, p.x, p.z);
      this.target = null;
    }
  }

  setFalling(on: boolean) {
    this.seasons.setFalling(on);
  }

  focusBuilding(id: string) {
    const b = BUILDINGS.find((x) => x.id === id);
    if (!b) return;
    const p = id === MEMO_BUILDING ? this.plazaPoint() : frontPoint(b);
    this.target = null;
    this.queue = [];
    this.pending = null;
    this.standUp(false);
    this.avatar.position.copy(p);
    this.disarm(p.x, p.z); // 안내창 위에 엘리베이터 창이 겹쳐 뜨지 않게
    const poly = GEO.buildings[id];
    const [cx, cz] = poly ? centroid(poly) : gateMid;
    this.avatar.rotation.y = Math.atan2(cx - p.x, cz - p.z);
    this.lookYaw = this.avatar.rotation.y;
    if (this.reduced) this.snapCamera();
    this.clearView(this.reduced);
  }

  private plazaPoint() {
    const [px, pz] = GEO.plaza;
    return new THREE.Vector3(px + 3.5, terrainY(px + 3.5, pz + 3.5), pz + 3.5);
  }

  remeasureLabels() {
    this.fit.reset();
  }

  setKeyboardEnabled(on: boolean) {
    this.keyboardOn = on;
    if (!on) {
      this.keys.clear();
      this.stick = { x: 0, y: 0 };
    }
  }

  // 인증샷: 지금 보이는 장면(이름표와 도착 표시는 빼고)과 그 자리의 이름
  takePhoto() {
    const draw = () => {
      this.seeThrough.update(0, this.camera, this.avatar.position, this.renderer, !this.fp, this.reduced);
      this.seeThrough.render(this.renderer, this.scene, this.camera);
    };
    this.marker.visible = false;
    try {
      const { x, z } = this.avatar.position;
      return { shot: snapFrame(this.renderer, draw), place: this.placeName(x, z) ?? "성심교정" };
    } finally {
      this.marker.visible = true;
      draw(); // 크기를 되돌리면 화면이 지워져서 바로 다시 그려요
    }
  }

  // 실내에 들어가 있는 동안 멈춰요
  setPaused(on: boolean) {
    this.renderer.setAnimationLoop(on ? null : this.tick);
  }

  dispose() {
    this.disposed = true;
    this.rig?.dispose?.();
    this.renderer.setAnimationLoop(null);
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("pointermove", this.onLook);
    el.removeEventListener("pointercancel", this.onCancel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.resizeObs.disconnect();
    this.controls.dispose();
    this.seeThrough.dispose();
    this.seasons.dispose();
    this.cats.dispose();
    this.fit.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
        o.geometry.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      }
    });
    this.renderer.dispose();
    el.remove();
    this.labels.domElement.remove();
  }

  // ---------- 입력 ----------
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (this.fp && !this.lookDrag) this.lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  private onLook = (e: PointerEvent) => {
    const d = this.lookDrag;
    if (!d || d.id !== e.pointerId) return;
    if (!e.buttons && e.pointerType === "mouse") {
      this.lookDrag = null;
      return;
    }
    this.lookYaw += (e.clientX - d.x) * 0.0045;
    this.lookPitch = Math.max(-1.1, Math.min(1.2, this.lookPitch + (e.clientY - d.y) * 0.0045));
    d.x = e.clientX;
    d.y = e.clientY;
  };

  private onCancel = () => {
    this.lookDrag = null;
  };

  private onUp = (e: PointerEvent) => {
    this.lookDrag = null;
    if (!this.fp && this.controls.pinched) return;
    const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
    if (moved > 8 || performance.now() - this.down.t > 600) return;
    this.quiet = false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects([...this.pickables, this.ground], true);
    for (const h of hits) {
      if (!h.object.userData.bench && this.seeThrough.hides(h.point, h.object === this.ground)) continue;
      if (h.object.userData.bridge) {
        const [x, z] = [Math.min(-41.1, Math.max(-44.55, h.point.x)), Math.min(36.6, Math.max(35.4, h.point.z))];
        this.routeTo(new THREE.Vector3(x, BRIDGE.y, z));
        return;
      }
      if (h.object.userData.brickStairs) {
        this.walkBrickStairs();
        return;
      }
      if (h.object.userData.deck) {
        if (this.onWheels) this.notice(STEP_NOTICE);
        else this.routeTo(h.point.clone());
        return;
      }
      const stairId = h.object.userData.stairId as string | undefined;
      if (stairId) {
        this.walkStair(stairId);
        return;
      }
      if (h.object.userData.bench) {
        const far = (b: { x: number; z: number }) => Math.hypot(h.point.x - b.x, h.point.z - b.z);
        let near = 0;
        this.benches.forEach((b, i) => {
          if (far(b) < far(this.benches[near])) near = i;
        });
        if (this.seated && this.leftBench === near) return;
        const [fx, fz] = this.benches[near].stand;
        this.standUp();
        if (this.onWheels && this.stepAt(fx, fz)) {
          this.notice(stepNotice(fx, fz));
          return;
        }
        const ap = this.avatar.position;
        if (Math.hypot(ap.x - fx, ap.z - fz) < 0.35) {
          this.sitOn(near);
          return;
        }
        this.seatGoal = near;
        this.routeTo(new THREE.Vector3(fx, terrainY(fx, fz), fz));
        return;
      }
      const id = h.object.userData.buildingId as string | undefined;
      if (id) {
        const b = BUILDINGS.find((x) => x.id === id);
        if (b) this.routeTo(id === MEMO_BUILDING ? this.plazaPoint() : frontPoint(b));
        this.quiet = true;
        this.cb.onBuilding(id);
        return;
      }
      if (h.object === this.ground || h.object.userData.lot) {
        const hill = this.onWheels && tooSteep(h.point.x, h.point.z);
        if (hill) {
          this.notice(hill.notice);
          return;
        }
        this.askAgain(h.point);
        this.routeTo(h.point.clone());
        return;
      }
    }
  };

  private walkTo(p: THREE.Vector3, keepQueue = false) {
    if (!keepQueue) this.queue = [];
    this.stuck = { best: Infinity, time: 0, tries: 0, step: "" };
    this.target = p;
    this.marker.position.set(p.x, (this.onBridge(p) ? BRIDGE.y : this.surfaceY(p.x, p.z)) + 0.08, p.z);
    this.markerLife = 1;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.keyboardOn) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
      const onPage = !t || t === document.body || t.tagName === "CANVAS" || t.dataset.tourStage === "1";
      if (k.startsWith("arrow") && !onPage) return;
      if (k.startsWith("arrow")) e.preventDefault();
      this.keys.add(k);
      this.target = null;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = () => this.keys.clear();

  // ---------- 루프 ----------
  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.fit.reset();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // 새 자리에 나타났을 때 건물·나무·언덕에 가리지 않는 시점을 골라요.
  // 지금 시점이 괜찮으면 그대로 두고, 가리면 가장 조금만 돌리거나 당긴 시점으로 바꿔요
  private clearView(jump: boolean) {
    if (this.fp) return;
    const feet = this.avatar.position;
    const at = feet.clone().add(new THREE.Vector3(0, LOOK_Y, 0));
    const eye = new THREE.Vector3();
    const now = this.controls.aim;
    const views = [{ ...now, cost: 0 }];
    for (const zoom of [now.zoom, ...[17, 12.5, 8.5, 6.5, 5].filter((v) => v < now.zoom)]) {
      for (const tilt of [now.tilt, 1.1, 0.96, 0.8, 0.62, 1.22]) {
        for (let k = -11; k <= 12; k++) {
          const cost = Math.abs(k) * 0.12 + Math.log(now.zoom / zoom) * 0.8 + Math.abs(tilt - now.tilt) * 0.9;
          views.push({ turn: now.turn + (k * Math.PI) / 12, tilt, zoom, cost });
        }
      }
    }
    views.sort((a, b) => a.cost - b.cost);
    let best = views[0];
    let least = Infinity;
    for (const v of views) {
      if (v.cost >= least) break; // 더 나은 시점이 나올 수 없어요
      const total = v.cost + this.seeThrough.hiddenFrom(this.controls.eyeAt(at, v, eye), feet, (least - v.cost) / 0.6) * 0.6;
      if (total < least) {
        least = total;
        best = v;
      }
    }
    if (best !== views[0]) this.controls.look(best, jump);
  }

  // 캐릭터에서 카메라 쪽으로 건물이나 언덕에 막히지 않고 갈 수 있는 거리. 나무와 시설물은 비침 효과에 맡겨요
  private reach(from: THREE.Vector3, to: THREE.Vector3) {
    if (!this.seeThrough) return Infinity; // 장면을 만드는 중
    const dir = to.clone().sub(from);
    const best = { far: dir.length() };
    const ray = new THREE.Ray(from, dir.normalize());
    this.walls.hit(ray, best.far, -Infinity, undefined, best);
    return this.seeThrough.toGround(ray, best.far);
  }

  private snapCamera() {
    const desired = this.avatar.position.clone().add(new THREE.Vector3(0, LOOK_Y, 0));
    const delta = desired.sub(this.controls.target);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
  }

  // 벽에서 떨어진 거리(건물 안쪽은 음수). 벽에 너무 붙어 선 자리에서 빠져나올 때 써요
  private clearance(x: number, z: number) {
    let d = Infinity;
    for (const p of this.solids) d = Math.min(d, inside(p, x, z) ? -edgeDist(p, x, z) : edgeDist(p, x, z));
    for (const p of this.props) d = Math.min(d, (inside(p, x, z) ? -edgeDist(p, x, z) : edgeDist(p, x, z)) + 0.15);
    for (const p of this.posts.get(Math.floor(x / 2) * 4096 + Math.floor(z / 2)) ?? []) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - p.r + 0.45);
    return d;
  }

  // 캐릭터 가운데가 r 안으로 들어올 수 없는 둥근 시설물
  private addPost(x: number, z: number, r: number) {
    const post = { x, z, r };
    for (let i = Math.floor((x - r) / 2); i <= Math.floor((x + r) / 2); i++) {
      for (let j = Math.floor((z - r) / 2); j <= Math.floor((z + r) / 2); j++) {
        const k = i * 4096 + j;
        const list = this.posts.get(k);
        if (list) list.push(post);
        else this.posts.set(k, [post]);
      }
    }
  }

  // 의자 옆 나무는 앉으러 가는 자리를 비워 두게 줄여요
  private besideSeat(x: number, z: number, r: number) {
    return Math.min(r, ...this.benches.map((b) => Math.hypot(b.stand[0] - x, b.stand[1] - z) - 0.05));
  }

  private atPost(x: number, z: number) {
    const hit = (p: Post) => Math.hypot(p.x - x, p.z - z) < p.r;
    return this.posts.get(Math.floor(x / 2) * 4096 + Math.floor(z / 2))?.some(hit) ?? false;
  }

  // 둘레 네모로 먼저 걸러요. 휠체어가 멀리 돌아가는 길을 찾을 때 화면이 멈추지 않게 해요
  private near(p: Pt[], x: number, z: number, gap = 0) {
    let b = this.bounds.get(p);
    if (!b) {
      const xs = p.map((v) => v[0]);
      const zs = p.map((v) => v[1]);
      b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      this.bounds.set(p, b);
    }
    return x >= b[0] - gap && x <= b[1] + gap && z >= b[2] - gap && z <= b[3] + gap;
  }

  // 내려온 차단기. 마리아관 쪽은 휠체어를 이용하는 학생이 리모컨으로 열고 지나가요.
  // 다솔길 쪽은 리모컨이 없지만 휠체어로 오를 길이 여기뿐이라, 열려 있다고 보고 지나가게 하고 경고를 띄워요 (사용자 요청)
  private atBarrier(x: number, z: number) {
    return !this.onWheels && [BARRIER_LINE, DASOL_LINE].some((l) => this.near(l, x, z, 0.3) && (inside(l, x, z) || edgeDist(l, x, z) < 0.3));
  }

  private blocked(x: number, z: number) {
    const { min, max } = GEO.ground;
    if (x < min[0] + 1 || x > max[0] - 1 || z < min[1] + 1 || z > max[1] - 1) return true;
    if (this.atPost(x, z) || this.railed(x, z) || this.atBarrier(x, z) || this.events?.hit(x, z)) return true;
    const hit = (p: Pt[], gap: number) => this.near(p, x, z, gap) && (inside(p, x, z) || edgeDist(p, x, z) < gap);
    return this.solids.some((p) => hit(p, 0.45)) || this.props.some((p) => hit(p, 0.3));
  }

  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const move = new THREE.Vector3();
    let reach = Infinity; // 이번에 걸을 수 있는 가장 먼 거리

    if (this.seated) {
      if (!this.pushing) this.seated.ready = true;
      if ((this.pushing && this.seated.ready) || this.target) this.standUp();
    }
    if (this.seated) {
      // 앉아 있는 동안에는 움직이지 않아요
    } else if (this.pushing) {
      this.quiet = false;
      this.target = null;
      if (this.fp) {
        // 1인칭에서는 왼쪽·오른쪽 화살표로 고개를 돌려요
        if (this.keys.has("arrowleft")) this.lookYaw += dt * 1.9;
        if (this.keys.has("arrowright")) this.lookYaw -= dt * 1.9;
      }
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      if (this.keys.has("w") || this.keys.has("arrowup")) move.add(fwd);
      if (this.keys.has("s") || this.keys.has("arrowdown")) move.sub(fwd);
      if (this.keys.has("d") || (!this.fp && this.keys.has("arrowright"))) move.add(right);
      if (this.keys.has("a") || (!this.fp && this.keys.has("arrowleft"))) move.sub(right);
      if (this.stick.x || this.stick.y) move.addScaledVector(fwd, this.stick.y).addScaledVector(right, this.stick.x);
    } else if (this.target) {
      const d = this.target.clone().sub(this.avatar.position).setY(0);
      // 휠체어는 꺾이는 자리까지 다 가서 돌아요. 미리 꺾으면 옆의 계단이나 턱에 걸려요
      reach = this.onWheels && this.queue.length ? d.length() : Infinity;
      if (d.length() < (this.onWheels && this.queue.length ? 0.03 : 0.25)) this.target = this.queue.shift() ?? null;
      else move.copy(d);
    }

    const walking = move.lengthSq() > 0.0001;
    if (walking) {
      const push = Math.hypot(this.stick.x, this.stick.y);
      const speed = (this.target ? WALK.auto : WALK.free) * this.pace * (push > 0 && !this.keys.size ? Math.max(0.35, Math.min(1, push)) : 1);
      this.gaitSpeed = speed / (CHAR_HEIGHT * CHAR_SCALE);
      move.normalize().multiplyScalar(speed * dt).clampLength(0, reach);
      const p = this.avatar.position;
      let moved = false;
      let atStep = ""; // 휠체어가 막혔을 때 띄울 말
      // 다리 지붕 위에서는 아래 계단과 난간을 보지 않아요
      const up = (x: number, z: number) => this.onBridge({ x, z, y: p.y });
      const shut = (x: number, z: number) => !up(x, z) && this.blocked(x, z);
      const feet = (x: number, z: number) => (up(x, z) ? BRIDGE.y : this.surfaceY(x, z));
      const free = !shut(p.x, p.z);
      // 직접 움직일 때는 벽을 따라 미끄러지고, 자동으로 걸을 때는 조금씩 비켜 가요
      const ways: [number, number][] = [[move.x, move.z]];
      if (this.target) {
        for (const a of [0.45, -0.45, 0.9, -0.9, 1.4, -1.4]) {
          const c = Math.cos(a);
          const s = Math.sin(a);
          ways.push([move.x * c - move.z * s, move.x * s + move.z * c]);
        }
      } else ways.push([move.x, 0], [0, move.z]);
      for (const [mx, mz] of ways) {
        const nx = p.x + mx;
        const nz = p.z + mz;
        const onStair = this.stairSurfaceY(p.x, p.z) !== null || this.stairSurfaceY(nx, nz) !== null;
        const dy = Math.abs(feet(nx, nz) - feet(p.x, p.z));
        const rise = dy / (Math.hypot(mx, mz) || 1);
        // 휠체어는 계단과 턱을 넘지 못해요
        if (this.onWheels && ((!up(nx, nz) && this.stepAt(nx, nz)) || (onStair && dy > 0.07))) {
          atStep = up(nx, nz) ? STEP_NOTICE : stepNotice(nx, nz);
          continue;
        }
        if ((mx || mz) && (rise < ELEV_SCALE || (onStair && dy < 0.55)) && (!shut(nx, nz) || (!free && !this.railed(nx, nz) && this.clearance(nx, nz) > this.clearance(p.x, p.z)))) {
          p.x = nx;
          p.z = nz;
          this.wheelTurn += Math.hypot(mx, mz);
          moved = true;
          break;
        }
      }
      if (atStep && this.target) this.stuck.step = atStep;
      else if (atStep) this.notice(atStep);
      this.blockedFor = moved ? 0 : this.blockedFor + dt;
      if (this.target) this.checkStuck(dt, moved);
      const yaw = Math.atan2(move.x, move.z);
      let diff = yaw - this.avatar.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.rotation.y += diff * Math.min(1, dt * 12);
      this.trySit();
    } else this.blockedFor = 0;
    if (!this.seated) {
      // 계단에서는 단을 밟을 때마다 부드럽게 올라서요
      const p = this.avatar.position;
      const y = this.onBridge(p) ? BRIDGE.y : this.surfaceY(p.x, p.z);
      p.y = this.stairSurfaceY(p.x, p.z) === null && Math.abs(p.y - y) < 0.05 ? y : p.y + (y - p.y) * Math.min(1, dt * 18);
    }
    // 엘리베이터 파란 동그라미에 올라서면 알림 (떠났다가 다시 오면 또 알림)
    const ap = this.avatar.position;
    const lvNow = this.level(ap);
    const goal = this.queue.length ? this.queue[this.queue.length - 1] : this.target;
    const hush = this.quiet && !this.pending; // 엘리베이터를 타야 갈 수 있을 때는 물어요
    for (const lf of this.lifts) {
      const dLow = Math.hypot(ap.x - lf.low.x, ap.z - lf.low.z);
      // 다리 지붕 위 승강기는 바로 아래 계단을 지날 때 반응하지 않아요
      const dHigh = this.onBridge(ap) === this.onBridge(lf.high) ? Math.hypot(ap.x - lf.high.x, ap.z - lf.high.z) : Infinity;
      const dSide = lf.side && !this.onBridge(ap) ? Math.hypot(ap.x - lf.side.x, ap.z - lf.side.z) : Infinity;
      if (dLow > LIFT_REARM) lf.armed.up = true;
      if (dHigh > LIFT_REARM && dSide > LIFT_REARM) lf.armed.down = true;
      // 다른 곳으로 가는 길에 지나칠 때는 멈추지 않아요
      const passing = (e: THREE.Vector3) => goal !== null && Math.hypot(goal.x - e.x, goal.z - e.z) > LIFT_REARM;
      if (lf.armed.up && !passing(lf.low) && dLow < LIFT_R && lvNow === lf.cfg.lowLevel) {
        lf.armed.up = false;
        if (hush) continue;
        this.target = null;
        this.queue = [];
        this.cb.onElevator(lf.cfg.id, "up");
        break;
      }
      const atHigh = (dHigh < LIFT_R && !passing(lf.high)) || (lf.side && dSide < lf.cfg.side!.r && !(goal && Math.hypot(goal.x - lf.side.x, goal.z - lf.side.z) > lf.cfg.side!.r + 0.2));
      if (lf.armed.down && atHigh && lvNow === lf.cfg.lowLevel + (lf.cfg.sameLevel ? 0 : 1)) {
        lf.armed.down = false;
        if (hush) continue;
        this.target = null;
        this.queue = [];
        this.cb.onElevator(lf.cfg.id, "down");
        break;
      }
    }
    // 초록 동그라미에 닿으면 실내로 들어갈지 물어요
    for (const e of this.entries) {
      const d = Math.hypot(ap.x - e.x, ap.z - e.z);
      if (d > ENTRY_R + 0.6) e.armed = true;
      if (!e.armed || d > ENTRY_R || (goal !== null && Math.hypot(goal.x - e.x, goal.z - e.z) > ENTRY_R + 0.6)) continue;
      e.armed = false;
      if (hush) continue;
      this.target = null;
      this.queue = [];
      this.cb.onEnter(e.id);
    }
    // 보라색 동그라미: 니콜스관 1층 안으로 지나갈지 물어요
    for (const d of this.doors) {
      const far = Math.hypot(ap.x - d.at.x, ap.z - d.at.z);
      if (far > PASS_R + 0.6) d.armed = true;
      if (!d.armed || far > PASS_R || (goal !== null && Math.hypot(goal.x - d.at.x, goal.z - d.at.z) > PASS_R)) continue;
      d.armed = false;
      if (hush) continue;
      this.target = null;
      this.queue = [];
      this.cb.onPass(d.id, this.passTo);
    }

    this.checkGuide();

    // 느려진 만큼 발걸음도 천천히
    this.stride += dt * (0.35 + 0.65 * this.pace);
    // 벽에 막히면 제자리걸음을 멈춰요. 모서리를 비켜 가는 잠깐은 이어서 걸어요
    const stepping = walking && !this.seated && this.blockedFor < 0.15;
    this.rig?.update?.(dt, stepping, this.reduced, this.gaitSpeed);
    if (this.rig?.wheels.length) {
      const push = stepping && !this.reduced ? (Math.sin(this.stride * 6) - 1) * 0.1 : 0;
      for (const a of this.rig.arms) a.rotation.x += (push - a.rotation.x) * Math.min(1, dt * 12); // 팔걸이에 얹은 손을 앞으로 밀었다 당겨요
      this.rig.wheels.forEach((w, i) => (w.rotation.x = this.wheelTurn / (i % 2 === 0 ? 0.29 : 0.084)));
    }
    this.checkCaution(dt);

    const desired = this.avatar.position.clone().add(new THREE.Vector3(0, LOOK_Y, 0));
    const k = this.reduced ? 1 : 1 - Math.pow(0.0008, dt);
    const delta = desired.sub(this.controls.target).multiplyScalar(k);
    this.controls.target.add(delta);
    if (this.fp) this.eyeView(dt, walking ? Math.atan2(move.x, move.z) : null);
    else this.controls.update(dt);
    this.sun.target.position.copy(this.controls.target);
    this.sun.position.copy(this.controls.target).add(this.sunOffset);

    if (this.markerLife > 0) {
      this.markerLife = Math.max(0, this.markerLife - dt * 0.9);
      (this.marker.material as THREE.MeshBasicMaterial).opacity = this.markerLife * 0.8;
    }

    this.seasons.update(dt, this.controls.target);
    this.grove.update(this.controls.target, this.camera);
    this.events?.update(t);
    {
      const p = this.avatar.position;
      const open = this.onWheels && Math.hypot(p.x - BARRIER_AT[0], p.z - BARRIER_AT[1]) < 3 ? -1.4 : 0;
      const ease = this.reduced ? 1 : Math.min(1, dt * 7);
      this.barrier.rotation.x += (open - this.barrier.rotation.x) * ease;
      const lift = this.onWheels && Math.hypot(p.x - DASOL_BAR.x, p.z - BAR_MID) < 3 ? 1.4 : 0;
      this.dasolBar.rotation.x += (lift - this.dasolBar.rotation.x) * ease;
    }
    this.cats.update(dt, t, this.avatar.position);
    // 시점을 돌리는 동안에는 이름표와 비침 효과를 새로 켜거나 끄지 않아요
    const turning = !this.fp && this.controls.moving;
    this.seeThrough.update(dt, this.camera, this.avatar.position, this.renderer, !this.fp, this.reduced, turning);
    if (!turning) this.updatePlaceLabels(dt);
    this.arrangeLabels(turning);
    this.seeThrough.render(this.renderer, this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  };
}
