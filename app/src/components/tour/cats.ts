// 비르투스관에서 다솔관으로 가는 길에 사는 고양이 두 마리: 검은색·흰색 얼룩 고양이와 고등어색 고양이.
// 정해 둔 길목(SPOTS) 사이를 느긋하게 거닐다가 앉아 쉬고, 가끔 건물 사이 구석으로 들어가 한동안 안 보여요. 계절과 상관없이 있어요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Coat = (p: THREE.Vector3, part: "body" | "head" | "leg" | "tail") => string;

// 길목 [x, z, 이어진 길목들]. 이어진 두 길목 사이는 곧게 걸어도 벽·난간·등에 걸리지 않아요
export const SPOTS: Record<string, [x: number, z: number, next: string[]]> = {
  westGate: [-37, -12.2, ["walkWest", "roadWest", "westYard"]],
  westYard: [-36, -8, ["westGate", "westNook"]],
  westNook: [-35, 1.8, ["westYard"]], // 비르투스관 남서쪽 구석
  walkWest: [-35.4, -13, ["westGate", "walkMid"]],
  walkMid: [-28.6, -13, ["walkWest", "walkEast"]],
  walkEast: [-22, -13, ["walkMid", "crossing", "alley"]],
  roadWest: [-35, -14.8, ["westGate", "roadMid"]],
  roadMid: [-28, -15, ["roadWest", "roadEast"]],
  roadEast: [-22, -15, ["roadMid", "crossing"]],
  crossing: [-17.6, -13.4, ["walkEast", "roadEast", "plaza"]],
  plaza: [-13.5, -12.7, ["crossing"]], // 다솔관 앞 네거리
  alley: [-22.4, -10, ["walkEast", "alleyDeep"]],
  alleyDeep: [-24.45, -5.4, ["alley", "alleyTurn"]],
  alleyTurn: [-24.4, -3, ["alleyDeep", "alleyNook"]],
  alleyNook: [-23.4, -0.4, ["alleyTurn"]], // 비르투스관과 밤비노관 사이 구석
};
const NOOKS = ["westNook", "alleyNook"];

const SCALE = 0.36;
const PACE = 0.95; // 걷는 빠르기(칸/초)
const FAR = 12; // 구석에서 사라지고 나타나는 것은 캐릭터가 이보다 멀 때만
const NOTICE = 1.6; // 이만큼 다가가면 앉아서 바라봐요

// 검은 등에 흰 배·가슴·발·주둥이
const tuxedo: Coat = (p, part) => {
  const [black, white] = ["#26272B", "#F4F2EC"];
  if (part === "tail") return p.z < -0.98 ? white : black;
  if (part === "leg") return p.y < -0.36 ? white : black;
  if (part === "head") return (p.z > 0.1 && (p.y < -0.02 || Math.abs(p.x) < 0.035 + (0.08 - p.y) * 0.25)) || p.y < -0.17 ? white : black;
  return p.y < -0.06 - Math.max(0, 0.75 - p.z) * 0.1 || (p.z > 0.95 && p.y < 0.12) ? white : black;
};

// 회갈색 바탕에 짙은 줄무늬
const mackerel: Coat = (p, part) => {
  const [base, stripe, pale] = ["#9A9082", "#4B453E", "#DAD2C4"];
  if (part === "tail") return Math.sin(p.z * 34) > 0.25 || p.z < -0.98 ? stripe : base;
  if (part === "leg") return p.y < -0.62 ? pale : Math.sin(p.y * 32) > 0.45 ? stripe : base;
  if (part === "head") {
    if (p.z > 0.14 && p.y < -0.05) return pale;
    if (p.y > 0.07) return Math.sin(p.x * 48 + Math.PI / 2) > 0.45 ? stripe : base; // 이마의 M 무늬
    return Math.abs(p.x) > 0.15 && Math.sin(p.y * 60) > 0.5 ? stripe : base;
  }
  if (p.y < -0.33) return pale;
  if (p.y > 0.34) return stripe; // 등줄기
  return Math.sin(p.z * 27 + p.y * 4) > 0.35 ? stripe : base;
};

type Paint = (p: THREE.Vector3) => string;
function painted(g: THREE.BufferGeometry, paint: Paint) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute("uv");
  const pos = flat.attributes.position;
  const color = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const mid = new THREE.Vector3();
  const v = new THREE.Vector3();
  // 세모마다 한 색으로 칠해 무늬 가장자리를 또렷하게 해요
  for (let i = 0; i < pos.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(pos, i + k));
    c.set(paint(mid.divideScalar(3)));
    for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return flat;
}

function ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, seg = 24) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.rotateX(Math.PI / 2);
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return g;
}

function buildCat(coat: Coat, eye: string) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const mesh = (list: THREE.BufferGeometry[], parent: THREE.Object3D) => {
    const m = new THREE.Mesh(mergeGeometries(list, false)!, material);
    for (const g of list) g.dispose();
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const group = new THREE.Group();
  // 몸통은 엉덩이를 축으로 기울어요(앉을 때 앞이 들려요)
  const torso = joint(group, 0, HIP, -0.45);
  const bodyCoat: Paint = (p) => coat(p, "body");
  mesh([painted(ball(0, -0.05, 0.4, 0.46, 0.43, 0.7, 40), bodyCoat), painted(ball(0, 0.1, 0.94, 0.29, 0.28, 0.28, 20), bodyCoat)], torso);

  const head = joint(torso, 0, 0.32, 1.14);
  const headCoat: Paint = (p) => coat(p, "head");
  const parts = [painted(ball(0, -0.01, 0, 0.32, 0.26, 0.26, 36), headCoat), painted(ball(0, -0.09, 0.2, 0.15, 0.095, 0.1, 16), headCoat)];
  for (const s of [-1, 1]) {
    for (const [r, h, z, inner] of [[0.105, 0.2, 0, false], [0.065, 0.13, 0.035, true]] as [number, number, number, boolean][]) {
      const ear = new THREE.ConeGeometry(r, h, 4);
      ear.rotateY(Math.PI / 4);
      ear.scale(1, 1, 0.55);
      ear.rotateZ(-s * 0.22);
      ear.translate(s * 0.155, 0.27 - (inner ? 0.02 : 0), z);
      parts.push(painted(ear, inner ? () => "#D9A19A" : () => coat(new THREE.Vector3(s * 0.2, 0.1, 0), "head")));
    }
    parts.push(painted(ball(s * 0.12, 0.035, 0.224, 0.05, 0.055, 0.035, 12), () => eye));
    parts.push(painted(ball(s * 0.12, 0.035, 0.254, 0.018, 0.044, 0.012, 8), () => "#15161A"));
  }
  parts.push(painted(ball(0, -0.05, 0.297, 0.03, 0.022, 0.02, 8), () => "#C97F7C"));
  mesh(parts, head);

  const tail = joint(torso, 0, 0.1, -0.16);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.06, -0.22], [0, 0.24, -0.46], [0, 0.52, -0.58], [0, 0.78, -0.52]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tube = new THREE.TubeGeometry(curve, 44, 0.08, 8);
  // 꼬리 무늬는 꼬리를 따라 잰 거리(z 자리에 -거리)로 칠해요
  const along = curve.getSpacedPoints(60);
  const len = curve.getLength();
  const tailCoat: Paint = (p) => {
    let best = 0;
    along.forEach((q, i) => (best = q.distanceToSquared(p) < along[best].distanceToSquared(p) ? i : best));
    return coat(new THREE.Vector3(0, 0, (-best / 60) * len), "tail");
  };
  mesh([painted(tube, tailCoat), painted(ball(0, 0.78, -0.52, 0.08, 0.08, 0.08, 10), () => coat(new THREE.Vector3(0, 0, -len), "tail"))], tail);

  const leg = (parent: THREE.Object3D, x: number, y: number, z: number, hind: boolean) => {
    const j = joint(parent, x, y, z);
    const shank = new THREE.CylinderGeometry(hind ? 0.12 : 0.105, 0.08, LEG, 10, 16);
    shank.translate(0, -LEG / 2, 0);
    const legCoat: Paint = (p) => coat(p, "leg");
    const list = [painted(shank, legCoat), painted(ball(0, -LEG + 0.045, 0.035, 0.095, 0.055, 0.12, 10), legCoat)];
    if (hind) list.push(painted(ball(0, -0.08, 0.02, 0.17, 0.25, 0.25, 16), legCoat));
    mesh(list, j);
    return j;
  };
  const front = [leg(torso, 0.21, -0.08, 0.9, false), leg(torso, -0.21, -0.08, 0.9, false)];
  const back = [leg(group, 0.26, HIP - 0.08, -0.38, true), leg(group, -0.26, HIP - 0.08, -0.38, true)];
  group.scale.setScalar(SCALE);
  return { group, torso, head, tail, front, back };
}
const HIP = 0.8;
const LEG = 0.72;

type Cat = ReturnType<typeof buildCat> & {
  at: string;
  from: string;
  to: string | null;
  wait: number; // 앉아 쉬는 남은 시간
  away: number; // 구석에 들어가 안 보이는 남은 시간
  sit: number; // 0 서 있음, 1 앉음
  walk: number; // 걷는 정도. 멈출 때 다리를 부드럽게 모아요
  step: number;
  seed: number;
};

const turnTo = (now: number, goal: number, k: number) => now + Math.atan2(Math.sin(goal - now), Math.cos(goal - now)) * k;

export class Cats {
  private cats: Cat[];

  constructor(scene: THREE.Scene, private surface: (x: number, z: number) => number, private still: boolean) {
    const make = (coat: Coat, eye: string, at: string, to: string, seed: number): Cat => {
      const model = buildCat(coat, eye);
      const [x, z] = SPOTS[at];
      model.group.position.set(x, surface(x, z), z);
      model.group.rotation.y = Math.atan2(SPOTS[to][0] - x, SPOTS[to][1] - z);
      scene.add(model.group);
      const cat = { ...model, at, from: at, to: still ? null : to, wait: 0, away: 0, sit: still ? 1 : 0, walk: 0, step: 0, seed };
      this.pose(cat, 0);
      return cat;
    };
    this.cats = [make(tuxedo, "#E3C23C", "walkMid", "walkEast", 0), make(mackerel, "#A9BE5A", "crossing", "roadEast", 2.4)];
  }

  update(dt: number, time: number, me: THREE.Vector3) {
    if (this.still) return; // 움직임 줄이기를 켠 기기에서는 길가에 앉아 있어요
    for (const c of this.cats) this.live(c, dt, time, me);
  }

  private live(c: Cat, dt: number, time: number, me: THREE.Vector3) {
    const p = c.group.position;
    const near = Math.hypot(me.x - p.x, me.z - p.z);
    if (c.away > 0) {
      c.away -= dt;
      if (c.away > 0) return;
      if (near < FAR) {
        c.away = 2;
        return;
      }
      c.group.visible = true;
      this.leave(c);
    }
    const watched = near < NOTICE && Math.abs(me.y - p.y) < 1;
    let walking = false;
    if (watched) c.group.rotation.y = turnTo(c.group.rotation.y, Math.atan2(me.x - p.x, me.z - p.z), Math.min(1, dt * 3));
    else if (c.wait > 0) c.wait -= dt;
    else if (!c.to) this.leave(c);
    else if (c.sit < 0.15) {
      const [tx, tz] = SPOTS[c.to];
      const [dx, dz] = [tx - p.x, tz - p.z];
      const d = Math.hypot(dx, dz);
      const go = Math.min(d, PACE * dt);
      c.group.rotation.y = turnTo(c.group.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 5));
      if (d > 0.02) {
        p.x += (dx / d) * go;
        p.z += (dz / d) * go;
        c.step += go;
        walking = true;
      } else this.arrive(c, near);
    }
    const sitting = watched || c.wait > 0;
    c.sit += ((sitting ? 1 : 0) - c.sit) * Math.min(1, dt * 4);
    c.walk += ((walking ? 1 : 0) - c.walk) * Math.min(1, dt * 8);
    this.pose(c, time);
  }

  private arrive(c: Cat, near: number) {
    c.from = c.at;
    c.at = c.to!;
    c.to = null;
    if (NOOKS.includes(c.at) && near > FAR) {
      c.away = 12 + Math.random() * 25;
      c.group.visible = false;
    } else if (Math.random() < 0.4 || NOOKS.includes(c.at)) c.wait = 5 + Math.random() * 9;
  }

  // 온 길로 바로 되돌아가지 않게 다음 길목을 골라요. 막다른 곳에서는 되돌아 나와요
  private leave(c: Cat) {
    const next = SPOTS[c.at][2];
    const fresh = next.filter((n) => n !== c.from);
    const list = fresh.length ? fresh : next;
    c.to = list[Math.floor(Math.random() * list.length)];
  }

  private pose(c: Cat, time: number) {
    const s = c.sit;
    const { x, z } = c.group.position;
    const yaw = c.group.rotation.y;
    // 비탈에서는 몸을 땅에 맞춰 기울여요
    const r = 0.45 * SCALE;
    const [ux, uz] = [Math.sin(yaw) * r, Math.cos(yaw) * r];
    const [ahead, behind] = [this.surface(x + ux, z + uz), this.surface(x - ux, z - uz)];
    c.group.position.y = Math.max(this.surface(x, z), (ahead + behind) / 2) + GROUND;
    c.group.rotation.order = "YXZ";
    c.group.rotation.x = -Math.atan2(ahead - behind, r * 2);

    const lean = -0.62 * s;
    c.torso.rotation.x = lean;
    c.torso.position.y = HIP - 0.5 * s + Math.abs(Math.sin(c.step * 9)) * 0.02 * c.walk;
    const swing = Math.sin(c.step * 9) * 0.5 * c.walk;
    c.front.forEach((l, i) => (l.rotation.x = -lean + (i ? -swing : swing)));
    c.back.forEach((l, i) => {
      l.position.y = HIP - 0.08 - 0.5 * s;
      l.rotation.x = -1.42 * s + (i ? swing : -swing);
    });
    // 앉아 있을 때는 이따금 고개를 돌려 둘러봐요
    c.head.rotation.set(-lean, Math.sin(time * 0.5 + c.seed) * 0.5 * s, 0);
    c.tail.rotation.set(-lean - 0.75 * s, 0, Math.sin(time * 1.6 + c.seed) * 0.22);
  }
}
const GROUND = 0.05; // 길 포장은 땅보다 살짝 높아요
