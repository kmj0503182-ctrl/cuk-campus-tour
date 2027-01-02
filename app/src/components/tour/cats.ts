// 비르투스관에서 다솔관으로 가는 길에 사는 고양이 두 마리: 검은색·흰색 얼룩 고양이와 고등어색 고양이.
// 둘이 걷는 길은 늘 APART만큼 떨어져 있어서 겹치지 않아요.
// 정해 둔 길목(SPOTS) 사이를 느긋하게 거닐다가 앉아 쉬고, 가끔 건물 사이 구석으로 들어가 한동안 안 보여요. 계절과 상관없이 있어요.
import * as THREE from "three";

import { buildCat, poseCat, type CoatId } from "./cat-model";

// 길목 [x, z, 이어진 길목들]. 이어진 두 길목 사이는 곧게 걸어도 벽·난간·등에 걸리지 않아요
export const SPOTS: Record<string, [x: number, z: number, next: string[]]> = {
  westGate: [-36.8, -11.8, ["stairTop", "westYard", "laneWest"]],
  stairTop: [-36.8, -14.6, ["westGate", "walkWest", "roadWest"]], // 벽돌 계단 위
  westYard: [-36, -8, ["westGate", "westNook"]],
  laneWest: [-35.2, -11.9, ["westGate", "laneEast"]], // 비르투스관 북쪽 골목
  laneEast: [-24.65, -11.9, ["laneWest", "alleyDeep"]], // 돌계단 아래
  westNook: [-35, 1.8, ["westYard"]], // 비르투스관 남서쪽 구석
  walkWest: [-34.9, -13.95, ["stairTop", "walkMid"]],
  walkMid: [-28.6, -13.2, ["walkWest", "walkEast"]],
  walkEast: [-22, -13.12, ["walkMid", "crossing"]],
  roadWest: [-35, -14.8, ["stairTop", "roadMid"]],
  roadMid: [-28, -15, ["roadWest", "roadEast"]],
  roadEast: [-22, -15, ["roadMid", "crossing"]],
  crossing: [-17.6, -13.4, ["walkEast", "roadEast", "plaza"]],
  plaza: [-13.5, -12.7, ["crossing"]], // 다솔관 앞 네거리
  alleyDeep: [-24.55, -5.4, ["laneEast", "alleyTurn"]],
  alleyTurn: [-24.4, -3, ["alleyDeep", "alleyNook"]],
  alleyNook: [-23.4, -0.4, ["alleyTurn"]], // 비르투스관과 밤비노관 사이 구석
};
const NOOKS = ["westNook", "alleyNook"];

const SCALE = 0.28; // 캐릭터와 같은 비율로 줄여요
const APART = 1.1; // 두 고양이가 지나는 길 사이의 가장 가까운 거리
const FAR = 12; // 구석에서 사라지고 나타나는 것은 캐릭터가 이보다 멀 때만
const NOTICE = 1.6; // 이만큼 다가가면 앉아서 바라봐요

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
  pace: number; // 걷는 빠르기(칸/초)
  rest: number; // 길목에서 앉아 쉴 가능성
};

type Pt = [number, number];
const toLine = ([x, z]: Pt, [a, b]: [Pt, Pt]) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
};
const side = ([a, b]: [Pt, Pt], p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
// 두 길(선분) 사이의 가장 가까운 거리. 엇갈리면 0
const between = (p: [Pt, Pt], q: [Pt, Pt]) =>
  side(p, q[0]) * side(p, q[1]) < 0 && side(q, p[0]) * side(q, p[1]) < 0 ? 0 : Math.min(toLine(p[0], q), toLine(p[1], q), toLine(q[0], p), toLine(q[1], p));

const turnTo = (now: number, goal: number, k: number) => now + Math.atan2(Math.sin(goal - now), Math.cos(goal - now)) * k;

export class Cats {
  private cats: Cat[] = [];
  private timers: number[] = [];

  constructor(scene: THREE.Scene, private surface: (x: number, z: number) => number, private still: boolean) {
    const make = (coat: CoatId, at: string, to: string, seed: number, pace: number, rest: number): Cat => {
      const model = buildCat(coat);
      model.group.scale.setScalar(SCALE);
      const [x, z] = SPOTS[at];
      model.group.position.set(x, surface(x, z), z);
      model.group.rotation.y = Math.atan2(SPOTS[to][0] - x, SPOTS[to][1] - z);
      scene.add(model.group);
      const cat = { ...model, at, from: at, to: still ? null : to, wait: 0, away: 0, sit: still ? 1 : 0, walk: 0, step: 0, seed, pace, rest };
      this.pose(cat, 0);
      return cat;
    };
    // 털을 빚는 데 시간이 걸려서, 첫 화면이 열린 뒤에 한 마리씩 만들어요
    const later = (ms: number, ...cat: Parameters<typeof make>) => this.timers.push(window.setTimeout(() => this.cats.push(make(...cat)), ms));
    later(800, "tuxedo", "walkMid", "walkWest", 0, 0.8, 0.45);
    later(1400, "mackerel", "crossing", "plaza", 2.4, 1.05, 0.3);
  }

  dispose() {
    this.timers.forEach((t) => window.clearTimeout(t));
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
      const go = Math.min(d, c.pace * dt);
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
    } else if (Math.random() < c.rest || NOOKS.includes(c.at)) c.wait = 5 + Math.random() * 9;
  }

  // 온 길로 바로 되돌아가지 않게 다음 길목을 골라요. 막다른 곳에서는 되돌아 나와요.
  // 다른 고양이가 지금 가는 길과 가까운 쪽은 고르지 않고, 되도록 멀어지는 쪽으로 가요. 갈 곳이 없으면 잠깐 앉아 기다려요
  private leave(c: Cat) {
    const here: Pt = [c.group.position.x, c.group.position.z];
    const spot = (n: string): Pt => [SPOTS[n][0], SPOTS[n][1]];
    const others = this.cats.filter((o) => o !== c).map((o): [Pt, Pt] => {
      const p: Pt = [o.group.position.x, o.group.position.z];
      return [p, o.to ? spot(o.to) : p];
    });
    const open = SPOTS[c.at][2].filter((n) => others.every((o) => between([here, spot(n)], o) >= APART));
    const fresh = open.filter((n) => n !== c.from);
    const list = fresh.length ? fresh : open;
    if (!list.length) {
      c.wait = 2 + Math.random() * 2;
      return;
    }
    const score = (n: string) => Math.min(...others.map((o) => Math.hypot(spot(n)[0] - o[1][0], spot(n)[1] - o[1][1]))) + Math.random() * 14;
    c.to = list.map((n) => [score(n), n] as const).sort((a, b) => b[0] - a[0])[0][1];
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

    // 앉아 있을 때는 이따금 고개를 돌려 둘러봐요
    poseCat(
      c,
      s,
      Math.sin(c.step * 9) * 0.42 * c.walk,
      Math.abs(Math.sin(c.step * 9)) * 0.02 * c.walk,
      Math.sin(time * 0.5 + c.seed) * 0.5 * s,
      Math.sin(time * 1.6 + c.seed) * 0.2,
    );
  }
}
const GROUND = 0.05; // 길 포장은 땅보다 살짝 높아요
