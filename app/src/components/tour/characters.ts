// 투어 캐릭터의 공통 약속(Rig)과 코드로 그리는 휠체어, 과잠 고르기 창의 옷 그림.
// 사람 모델은 public/assets/models/characters/*.glb이고 glb-loader.ts가 불러와요. 걸쳐 입는 옷의 색과 무늬는 outfits.ts에 있어요.
// 단위는 캐릭터 기준(키 약 2.72, 바닥 0)이고, 장면에서 CHAR_SCALE로 줄여 써요.
import * as THREE from "three";
import { bands, carve, clamp, curve, merge, mix, place, roundBox, shade, sheet, smax, tube, type Box, type Part, type Sdf, type V3, type Weight } from "./character-mesh";
import { OUTFITS, bodyTexture, canvasTexture } from "./outfits";
import type { OutfitId } from "../../lib/departments";
import type { PoseName } from "./glb-pose";

export type CharacterId = "short" | "long" | "wheel";
// 차와 길에 견줘 사람과 문이 너무 커 보여서 0.54에서 22% 줄였어요(사용자 확인, 2026-12-31)
export const CHAR_SCALE = 0.42;
export const CHAR_HEIGHT = 2.72; // 줄이기 전 키
// 0.54일 때 맞춘 치수(의자·탁자·가로등·시점 거리)를 지금 크기로 바꾸는 비율
export const FIT = CHAR_SCALE / 0.54;

export const NO_MODEL_NOTICE = "캐릭터를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.";

export const CHARACTERS: CharacterId[] = ["short", "long", "wheel"];

export type Rig = {
  group: THREE.Group;
  person: THREE.Object3D; // 사람만. 휠체어 캐릭터는 이것을 숨기면 빈 휠체어가 남아요
  arms: THREE.Object3D[]; // 바퀴를 밀 때 움직이는 어깨 관절(휠체어 캐릭터만)
  wheels: THREE.Object3D[]; // 휠체어 바퀴: 큰 바퀴, 앞바퀴 순서로 번갈아
  update?: (dt: number, walking: boolean, reduced: boolean, speed: number) => void; // GLB 등 자체 애니메이션 갱신. speed: 1초에 가는 거리(키의 몇 배)
  dispose?: () => void; // AnimationMixer 등 추가 자원 정리
  pose?: (name: PoseName | null) => void; // 뼈대가 든 GLB를 앉히거나 눕혀요. null이면 다시 서요
  rest?: () => Rig; // 휠체어에서 옮겨 앉거나 침대에 누울 때 쓸 몸을 같은 GLB로 하나 더 만들어요
};

const onBody: Weight = () => [0, 0, 0]; // 뼈 없이 가만히 있는 모양

// ---------- 옷 그림에 쓰는 잠바 ----------
const HEM = 0.64; // 밑단 높이
const POW = 2.35; // 원보다 조금 네모난 몸통 단면
const SHAPE = curve([[0.6, 0.44, 0.35], [0.7, 0.457, 0.37], [0.78, 0.477, 0.39], [0.92, 0.475, 0.39], [1.2, 0.44, 0.365], [1.42, 0.39, 0.33], [1.55, 0.33, 0.29], [1.64, 0.26, 0.25], [1.74, 0.215, 0.215]]); // [높이, 반폭, 반깊이]

const torso: Sdf = (x, y, z) => {
  const [w, d] = [SHAPE(y, 1), SHAPE(y, 2)];
  const q = Math.pow(Math.pow(Math.abs(x) / w, POW) + Math.pow(Math.abs(z) / d, POW), 1 / POW);
  return smax(smax((q - 1) * Math.min(w, d) * 0.92, HEM - y, 0.07), y - 1.7, 0.06);
};

/** 몸통 겉면의 점. a는 앞(0)에서 캐릭터 왼쪽(+)으로 도는 각도 */
function onTorso(a: number, y: number): V3 {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const r = 1 / Math.pow(Math.pow(Math.abs(s) / SHAPE(y, 1), POW) + Math.pow(Math.abs(c) / SHAPE(y, 2), POW), 1 / POW);
  return [s * r, y, c * r];
}

// 왼팔 기준
const SLEEVE: [number, number, number, number][] = [[0.3, 1.47, 0, 0.13], [0.42, 1.28, 0.0, 0.148], [0.525, 1.07, 0.01, 0.158], [0.575, 0.98, 0.015, 0.135]];
const WRIST: V3 = [0.606, 0.885, 0.02];
const ARM_DIR: V3 = [0.2, -1, 0.05];

const mirror = (f: Sdf, s: number): Sdf => (s > 0 ? f : (x, y, z) => f(-x, y, z));
const boxFor = (s: number, [lo, hi]: Box): Box => (s > 0 ? [lo, hi] : [[-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]]]);

function buildJacket(outfit: OutfitId): { solid: Part[]; print: Part } {
  const sleeve = tube(SLEEVE);
  const [wx, wy, wz] = WRIST;
  const dir = new THREE.Vector3(...ARM_DIR).normalize();
  const solid: Part[] = [];
  const look = OUTFITS[outfit];
  for (const s of [1, -1]) {
    solid.push(carve(mirror(sleeve, s), boxFor(s, [[0.12, 0.74, -0.24], [0.8, 1.66, 0.42]]), 0.052, look.sleeve, onBody));
    // 소매 시보리
    const r = (t: number) => 0.088 + 0.036 * Math.pow(Math.sin(Math.PI * clamp(t, 0.0, 1)), 0.45);
    solid.push(...bands([s * wx, wy, wz], [s * dir.x, dir.y, dir.z], (t) => [mix(-0.095, 0.045, t), r(t)], look.cuff, onBody, 1, 22));
  }
  // 목 시보리: 앞이 살짝 벌어진 띠
  const collar = look.collar;
  const around = (u: number, t: number) => {
    const gap = mix(look.open[0], look.open[1], Math.min(t * 1.25, 1));
    return mix(gap, Math.PI * 2 - gap, u);
  };
  collar.forEach((c, i) =>
    solid.push(
      sheet(
        36, 1,
        (u, v) => {
          const t = (i + v) / collar.length;
          const a = around(u, t);
          const front = Math.pow(Math.max(0, Math.cos(a)), 3);
          const y = mix(1.565, 1.735, Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.5)) - front * 0.075 - (t > 0.8 ? (t - 0.8) * 0.2 : 0);
          const r = mix(0.315, 0.225, t) + 0.018 * Math.sin(t * Math.PI);
          return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r];
        },
        (u, v) => {
          const a = around(u, (i + v) / collar.length);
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
      const y = mix(1.7, HEM, Math.min(v / 0.96, 1));
      const p = onTorso(a, y);
      const roll = clamp((v - 0.93) / 0.07);
      const k = 1 - roll * roll * 0.3;
      return [p[0] * k, y - Math.sin(roll * Math.PI) * 0.012, p[2] * k];
    },
    (_, v) => [0, mix(1.55, HEM + 0.15, v), 0],
    () => "#FFFFFF",
    onBody,
  );
  for (let i = 1; i < print.uv.length; i += 2) print.uv[i] = 1 - print.uv[i];
  // 안쪽을 채워 아래에서 봐도 비어 보이지 않게
  solid.push(carve((x, y, z) => torso(x, y, z) + 0.035, [[-0.52, HEM - 0.05, -0.44], [0.52, 1.8, 0.44]], 0.1, look.lining, onBody));
  return { solid, print };
}

// ---------- 휠체어 ----------
const METAL = "#AEB6BF";
const DARK = "#2B2F37";
const SEAT = "#2A3650";
const WHEEL_R = 0.545;
const CASTER_R = 0.155;
const WHEEL_AT: V3 = [0.72, WHEEL_R, -0.24];
const CASTER_AT: V3 = [0.56, CASTER_R, 0.5];
// 발을 올리는 발판의 위치와 기울기
const footAt = (s: number) => new THREE.Matrix4().makeRotationX(-0.2).setPosition(s * 0.2, 0.2, 0.87);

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
let chair: { frame: THREE.BufferGeometry; big: THREE.BufferGeometry[]; caster: THREE.BufferGeometry } | null = null;

// 같은 모양을 다시 쓰되, 치울 때 서로 영향을 주지 않게 껍데기만 새로 만들어요
function share(g: THREE.BufferGeometry) {
  const c = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) c.setAttribute(name, a);
  c.setIndex(g.index);
  return c;
}

// 제 색으로 살짝 빛나게 해서 그늘진 쪽이 어두워지지 않게 해요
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

/** 빈 휠체어. 사람은 glb-loader.ts가 person에 태워요. 옷을 입으면 등받이 뒤에 같은 글자를 보여 줘요 */
export function buildWheelchair(outfit: OutfitId | null): Rig {
  const group = new THREE.Group();
  const person = new THREE.Group();
  group.add(person);
  const wheels: THREE.Object3D[] = [];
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
  if (outfit) {
    // 등받이가 옷 등판을 가려서, 시트처럼 등받이 뒤에 같은 글자를 보여 줘요
    const map = canvasTexture(1024, 768, (ctx) => {
      ctx.translate(512, 90);
      ctx.scale(1.4, 1.4);
      OUTFITS[outfit].back(ctx);
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.69), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    decal.position.set(0, 1.13, -0.4865);
    decal.rotation.y = Math.PI;
    group.add(decal);
  }
  group.traverse((o) => (o.castShadow = true));
  return { group, person, arms: [], wheels };
}

export function disposeRig(rig: Rig) {
  rig.dispose?.();
  rig.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      const m = mat as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.dispose();
    }
  });
}

// 과잠 고르기 창에 보여 줄 옷 그림: 캐릭터 없이 옷만 앞과 뒤에서 그려요
export function renderOutfit(outfit: OutfitId): { front: string; back: string } {
  const { solid, print } = buildJacket(outfit);
  shade([...solid, print]);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(solid), clay({ roughness: 0.68 })));
  group.add(new THREE.Mesh(merge([print]), clay({ map: bodyTexture(outfit), roughness: 0.78 })));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(480, 420, false);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight("#FFF9F0", 1.7);
  sun.position.set(1.5, 3, 6);
  scene.add(new THREE.HemisphereLight("#ffffff", "#E9E6E2", 2), sun, group);
  const camera = new THREE.PerspectiveCamera(16, 480 / 420, 0.1, 30);
  camera.position.set(0, 1.42, 4.9);
  camera.lookAt(0, 1.19, 0);
  const shot = (yaw: number) => {
    group.rotation.y = yaw;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  };
  const out = { front: shot(0), back: shot(Math.PI) };
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.MeshStandardMaterial).map?.dispose();
    (o.material as THREE.Material).dispose();
  });
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
