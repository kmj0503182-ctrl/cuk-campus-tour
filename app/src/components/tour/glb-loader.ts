// Meshy AI · Tripo 3D · Blender에서 내보낸 .glb 모델을 불러와 캐릭터 Rig 또는 소품으로 맞춰 주는 로더.
// 캐릭터는 app/public/assets/models/characters/{short,long,wheel}.glb 파일로만 보여 줘요. 셋 다 꼭 있어야 해요.
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

import type { OutfitId } from "../../lib/departments";
import { CHARACTERS, CHAR_HEIGHT, HANDLE_AT, buildWheelchair, disposeRig, type CharacterId, type Ride, type Rig } from "./characters";
import { buildGait, type Gait } from "./glb-gait";
import { buildPoser, buildReach, type PoseName } from "./glb-pose";

const SEAT_LIFT = 0.2; // 휠체어 방석에 앉을 때 몸을 올리는 높이
const HELPER_BACK = 1.65; // 함께 걷는 사람이 휠체어 뒤로 떨어져 서는 거리
const MODELS_BASE = "/assets/models/characters";

// 학과 전용 모델({id}-{outfit}.glb)을 넣으면 그 이름을 여기에 적어요. 적지 않은 파일은 찾아보지 않아요(없는 파일을 찾느라 늦어지지 않게)
const OWN_MODELS: string[] = [];

// 옷 42벌의 무늬는 커서, 옷을 입을 때만 불러와요
let tailor: typeof import("./glb-jacket") | null = null;
const callTailor = async () => (tailor ??= await import("./glb-jacket"));

const loader = new GLTFLoader();
// 성공한 원본 GLTF와 없는 파일(404)을 기억해 같은 경로를 반복 요청하지 않아요.
const cache = new Map<string, Promise<GLTF | null>>();
const RETRY_AFTER = [800, 2500]; // 못 받았을 때 다시 받기까지 기다리는 시간(ms)

async function requestGlb(url: string): Promise<GLTF | null> {
  const res = await fetch(url);
  // 없는 파일이거나, SPA 폴백으로 index.html이 돌아오는 경우예요
  if (res.status === 404 || (res.ok && (res.headers.get("content-type") ?? "").includes("text/html"))) return null;
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return loader.parseAsync(await res.arrayBuffer(), "");
}

async function requestWithRetry(url: string): Promise<GLTF | null> {
  for (const wait of RETRY_AFTER) {
    try {
      return await requestGlb(url);
    } catch {
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return requestGlb(url);
}

function fetchGlb(url: string): Promise<GLTF | null> {
  const hit = cache.get(url);
  if (hit) return hit;
  const task = requestWithRetry(url).catch(() => {
    cache.delete(url); // 인터넷이 끊겨 못 받은 것은 기억하지 않고 다음에 다시 받아요
    return null;
  });
  cache.set(url, task);
  return task;
}

/** 모델의 키를 targetHeight에 맞추고, 발바닥이 y = 0, 가로·앞뒤 중심이 (0, 0)에 오게 정렬해요. */
function normalizeModel(root: THREE.Object3D, targetHeight: number) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (size.y > 0.0001) {
    const scale = targetHeight / size.y;
    root.scale.multiplyScalar(scale);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    box.getCenter(center);
  }

  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;

  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      if (o instanceof THREE.SkinnedMesh) o.frustumCulled = false;
    }
  });
}

function pickClip(clips: THREE.AnimationClip[], pattern: RegExp) {
  return clips.find((c) => pattern.test(c.name)) ?? null;
}

function hasSkin(gltf: GLTF) {
  let found = false;
  gltf.scene.traverse((o) => (found ||= o instanceof THREE.SkinnedMesh));
  return found;
}

// 어깨에 앞뒤로 도는 축을 끼워요. 바퀴를 밀 때 rotation.x만 바꾸면 팔과 손이 함께 움직여요
function armPivots(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  return ["LeftArm", "RightArm"].flatMap((name) => {
    const arm = root.getObjectByName(name);
    if (!arm?.parent) return [];
    const base = new THREE.Group();
    const pivot = new THREE.Group();
    arm.parent.add(base);
    base.position.copy(arm.position);
    // 축이 몸의 좌우 방향을 따르게
    base.quaternion.copy(arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(root.getWorldQuaternion(new THREE.Quaternion()));
    base.add(pivot);
    base.updateWorldMatrix(true, true);
    pivot.attach(arm);
    return [pivot];
  });
}

// 휠체어 캐릭터는 사람만 .glb로 받아서, 바퀴가 돌고 따로 세워 둘 수 있는 코드 휠체어에 태워요
function buildRider(gltf: GLTF, outfit: OutfitId | null, jacket: OutfitId | null, power: boolean): Rig | null {
  const rider = buildRigFromGltf(gltf, "wheel", jacket);
  if (!rider.pose) return null;
  const rig = buildWheelchair(outfit && tailor ? tailor.backTexture(outfit) : null, power);
  rider.pose("ride");
  rider.group.position.set(0, SEAT_LIFT, -0.12);
  rig.person.add(rider.group);
  return { ...rig, arms: power ? [] : armPivots(rider.group), dispose: rider.dispose, rest: () => buildRigFromGltf(gltf, "wheel", jacket) };
}

/** 휠체어 뒤에서 손잡이를 잡고 함께 걷는 사람을 더해요 */
async function joinHelper(rig: Rig): Promise<Rig> {
  const gltf = await fetchGlb(`${MODELS_BASE}/short.glb`);
  if (!gltf) return rig;
  const helper = buildRigFromGltf(gltf, "short", null);
  helper.group.position.z = -HELPER_BACK;
  rig.group.add(helper.group);
  const hold = (s: number): [number, number, number] => [s * HANDLE_AT[0], HANDLE_AT[1], HANDLE_AT[2] + HELPER_BACK];
  const reach = buildReach(helper.person, [hold(1), hold(-1)]);
  return {
    ...rig,
    arms: [], // 뒤에서 밀어 주니 바퀴를 미는 팔 동작은 하지 않아요
    update: (dt, walking, reduced, speed) => {
      helper.update?.(dt, walking, reduced, speed);
      reach?.();
    },
    dispose: () => {
      rig.dispose?.();
      helper.dispose?.();
    },
  };
}

/** jacket: 잠바에 입힐 학잠·과잠. 색으로 나뉜 잠바 모델({id}-varsity.glb)에만 넣어요 */
function buildRigFromGltf(gltf: GLTF, id: CharacterId, jacket: OutfitId | null): Rig {
  const group = new THREE.Group();
  const person = new THREE.Group();
  const body = new THREE.Group();
  const cloned = SkeletonUtils.clone(gltf.scene);
  if (jacket) tailor?.dressJacket(cloned, jacket);
  normalizeModel(cloned, CHAR_HEIGHT);

  body.add(cloned);
  person.add(body);
  group.add(person);

  const bend = buildPoser(cloned);
  let posed = false;

  const clips = gltf.animations ?? [];
  let mixer: THREE.AnimationMixer | null = null;
  let walkAction: THREE.AnimationAction | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let active: THREE.AnimationAction | null = null;
  let gait: Gait | null = null;

  if (clips.length > 0 && id !== "wheel") {
    mixer = new THREE.AnimationMixer(cloned);
    const walkClip = pickClip(clips, /walk|run|move|stride/i) ?? clips[0];
    const idleClip = pickClip(clips, /idle|stand|breath/i);
    walkAction = mixer.clipAction(walkClip);
    gait = buildGait(cloned, walkClip);
    idleAction = idleClip && idleClip !== walkClip ? mixer.clipAction(idleClip) : null;
    if (idleAction) {
      idleAction.play();
      active = idleAction;
    }
  }

  let phase = 0;
  let pace = 0; // 마지막으로 걷던 속도

  const pose = (name: PoseName | null) => {
    gait?.before();
    body.rotation.x = 0;
    mixer?.stopAllAction();
    active = null; // 일어나면 다음 update에서 다시 재생해요
    body.position.y = 0;
    posed = name !== null;
    bend?.(name);
  };

  const update = (dt: number, walking: boolean, reduced: boolean, speed: number) => {
    if (posed) return;
    gait?.before();
    if (mixer && walkAction) {
      const want = walking && !reduced ? walkAction : idleAction;
      if (want !== active) {
        if (active) active.fadeOut(0.18);
        if (want) {
          want.reset().play();
          if (!reduced) want.fadeIn(0.18);
        }
        active = want;
      }
      const rate = gait?.rate(speed) ?? 1;
      if (walking) walkAction.setEffectiveTimeScale(rate);
      if (active) mixer.update(reduced ? 0 : dt); // 움직임 줄이기에서는 선 자세로 멈춰 있어요
      else if (walkAction) {
        walkAction.stop();
      }
      if (!gait) return;
      // 빨리 갈수록 몸을 조금 숙이고, 멈추면 서서히 펴요
      const weight = walkAction.isRunning() ? walkAction.getEffectiveWeight() : 0;
      if (walking) pace = speed;
      gait.after(pace, weight);
      body.rotation.x = Math.min(0.14, pace * 0.05) * weight;
      return;
    }

    // 애니메이션이 없는 정적 GLB(예: 휠체어, 미-리깅 테스트 모델)는 걸을 때 살짝 통통 튀게 연출해요
    if (walking && !reduced) {
      phase += dt * (id === "wheel" ? 8 : 11);
      body.position.y = Math.abs(Math.sin(phase)) * (id === "wheel" ? 0.035 : 0.07);
    } else {
      body.position.y = 0;
    }
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    }
  };

  return {
    group,
    person,
    arms: [],
    wheels: [],
    update,
    dispose,
    ...(bend && { pose, rest: () => buildRigFromGltf(gltf, id, jacket) }),
  };
}

const modelNames = (id: CharacterId, outfit: OutfitId | null) =>
  outfit ? [`${id}-${outfit}`, `${id}-varsity`, id].filter((n) => n !== `${id}-${outfit}` || OWN_MODELS.includes(n)) : [id];

/** 곧 쓸 모델을 미리 받아 둬요. 실패해도 쓸 때 다시 받아요 */
export function preloadCharacter(id: CharacterId, outfit: OutfitId | null) {
  void fetchGlb(`${MODELS_BASE}/${modelNames(id, outfit)[0]}.glb`);
  if (outfit) void callTailor().catch(() => undefined);
}

/**
 * 캐릭터 .glb를 불러와 Rig로 돌려줘요.
 * 옷(과잠/학잠)을 입은 상태면 그 옷 전용 `{id}-{outfit}.glb`, 무늬를 입힐 잠바 `{id}-varsity.glb` 순서로 찾고, 없으면 `{id}.glb`를 써요.
 * ride: 휠체어 캐릭터가 다니는 방식.
 * 몇 번 다시 받아도 모두 못 불러오면 null을 돌려줘요.
 */
export async function tryLoadCharacterGlb(id: CharacterId, outfit: OutfitId | null, ride: Ride = "alone"): Promise<Rig | null> {
  const sewing = outfit ? callTailor() : null;
  sewing?.catch(() => undefined); // 모델을 받는 동안 먼저 실패해도 아래에서 다뤄요
  for (const name of modelNames(id, outfit)) {
    const gltf = await fetchGlb(`${MODELS_BASE}/${name}.glb`);
    await sewing;
    if (!gltf) continue;
    const jacket = name === `${id}-varsity` ? outfit : null;
    const rider = id === "wheel" && hasSkin(gltf) ? buildRider(gltf, outfit, jacket, ride === "power") : null;
    if (rider) return ride === "together" ? joinHelper(rider) : rider;
    return buildRigFromGltf(gltf, id, jacket);
  }
  return null;
}

export type Portraits = Partial<Record<CharacterId, string>>;

// 고르기 창에 보여 줄 캐릭터 그림. 잠깐 쓰는 작은 화면에 한 번씩 그려 그림으로 돌려줘요.
/** 투어에 나오는 모델(.glb)로 그려요. 못 불러온 캐릭터는 빼고 돌려줘요 */
export async function renderPortraits(outfit: OutfitId | null): Promise<Portraits> {
  const rigs = await Promise.all(CHARACTERS.map((id) => tryLoadCharacterGlb(id, outfit)));
  const out: Portraits = {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(240, 280, false);
  const camera = new THREE.PerspectiveCamera(30, 240 / 280, 0.1, 30);
  camera.position.set(1.9, 2.5, 6.2);
  camera.lookAt(0, 1.32, 0);
  for (const [i, id] of CHARACTERS.entries()) {
    const rig = rigs[i];
    if (!rig) continue;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#D8E6D2", 2));
    const sun = new THREE.DirectionalLight("#FFF4E0", 2.2);
    sun.position.set(3, 5, 5);
    scene.add(sun);
    rig.update?.(0.01, false, false, 0); // 팔을 벌린 처음 자세 대신 서 있는 자세로
    scene.add(rig.group);
    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL("image/png");
    disposeRig(rig);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/** 건물이나 소품(가로등·나무·벤치 등) .glb를 불러와 높이와 바닥을 맞춘 Group으로 돌려줘요. */
export async function loadGlbProp(url: string, targetHeight: number): Promise<THREE.Group | null> {
  const gltf = await fetchGlb(url);
  if (!gltf) return null;
  const wrap = new THREE.Group();
  const cloned = gltf.scene.clone(true);
  normalizeModel(cloned, targetHeight);
  wrap.add(cloned);
  return wrap;
}
