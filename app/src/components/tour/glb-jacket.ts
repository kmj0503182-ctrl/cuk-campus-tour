// 잠바 입은 .glb({id}-varsity.glb)에 학잠·과잠의 색과 무늬를 입혀요.
// 모델의 잠바는 빨강(몸판)·파랑(소매)·초록(시보리) 단색으로 칠해져 있고, 여기서 그 자리를 outfits.ts의 그림으로 바꿔요.
import * as THREE from "three";

import type { OutfitId } from "../../lib/departments";
import { OUTFITS, bodyTexture, canvasTexture, type Outfit } from "./outfits";

type Zone = "red" | "blue" | "green";
type Dressed = { geometry: THREE.BufferGeometry; print: THREE.Texture; trim: THREE.Texture };

// 몸판 그림(outfits.ts, 양 끝이 앞 중심)의 세로 자리. 깃 안쪽 그림이 보이지 않게 그 아래부터 써요
const PRINT = { top: 0.212, rib: 0.855, hem: 0.955 };
// 소매와 시보리를 한 장에 담은 그림: 왼쪽부터 소매, 소매 시보리, 목 시보리
const TRIM = { sleeve: 1 / 6, cuff: 3 / 6, collar: 5 / 6 };

/** 텍스처에서 순수한 빨강·파랑·초록이 칠해진 점(uv)을 찾아요. 잠바 꼭짓점은 색마다 uv가 한 점에 모여 있어요 */
function findZones(
  uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  map: THREE.Texture,
) {
  const count = new Map<string, number>();
  const keys = Array.from({ length: uv.count }, (_, i) => `${uv.getX(i)},${uv.getY(i)}`);
  for (const k of keys) count.set(k, (count.get(k) ?? 0) + 1);
  const image = map.image as CanvasImageSource & { width: number; height: number };
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const zones = new Map<string, Zone>();
  for (const [k, n] of count) {
    if (n < 100) continue;
    const [u, v] = k.split(",").map(Number);
    ctx.drawImage(
      image,
      Math.floor(u * image.width),
      Math.floor(v * image.height),
      1,
      1,
      0,
      0,
      1,
      1,
    );
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    if (r > 240 && g < 15 && b < 15) zones.set(k, "red");
    else if (g > 240 && r < 15 && b < 15) zones.set(k, "green");
    else if (b > 240 && r < 15 && g < 15) zones.set(k, "blue");
  }
  return zones.size === 3 ? keys.map((k) => zones.get(k) ?? null) : null;
}

/** 줄무늬를 텍스처의 세로 칸으로 그려요. colors는 아래(v = 1)에서 위 순서예요 */
function trimTexture(look: Outfit) {
  return canvasTexture(96, 256, (ctx) => {
    [[look.sleeve], look.cuff, look.collar].forEach((colors, col) =>
      colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(
          col * 32,
          Math.floor(256 * (1 - (i + 1) / colors.length)),
          32,
          Math.ceil(256 / colors.length) + 1,
        );
      }),
    );
  });
}

/** 모서리가 둥근 네모꼴 몸통(반폭 w, 반깊이 d)에서, 한 바퀴 중 각도 비율을 그림의 가로 자리로 바꿔요 */
function girth(w: number, d: number) {
  const N = 360;
  const sum = [0];
  let [px, pz] = [0, d];
  for (let i = 1; i <= N; i++) {
    const [s, c] = [Math.sin((i / N) * Math.PI * 2), Math.cos((i / N) * Math.PI * 2)];
    const r =
      1 / Math.pow(Math.pow(Math.abs(s) / w, 2.5) + Math.pow(Math.abs(c) / d, 2.5), 1 / 2.5);
    sum.push(sum[i - 1] + Math.hypot(s * r - px, c * r - pz));
    [px, pz] = [s * r, c * r];
  }
  return (t: number) => {
    const i = Math.min(N - 1, Math.floor(t * N));
    const arc = THREE.MathUtils.lerp(sum[i], sum[i + 1], t * N - i) / sum[N];
    return THREE.MathUtils.lerp(t, arc, 0.75);
  };
}

const range = (values: number[]) => [Math.min(...values), Math.max(...values)] as const;

/** 잠바 면마다 그림의 자리를 새로 매긴 모양을 만들어요. 재료 순서는 몸(0), 몸판(1), 소매와 시보리(2)예요 */
function layout(mesh: THREE.SkinnedMesh, map: THREE.Texture): THREE.BufferGeometry | null {
  const old = mesh.geometry;
  const pos = old.getAttribute("position");
  const index = old.index;
  const zone = index && findZones(old.getAttribute("uv"), map);
  if (!index || !zone) return null;

  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i);
  const ids = zone.map((_, i) => i);
  const body = ids.filter((i) => zone[i] === "red").map(at);
  const [bottom, top] = range(body.map((p) => p.y));
  const [back, front] = range(body.map((p) => p.z));
  const midZ = (back + front) / 2;
  const side = Math.max(...body.map((p) => Math.abs(p.x)));
  const greens = ids.filter((i) => zone[i] === "green");
  const isCuff = (p: THREE.Vector3) => Math.abs(p.x) > side * 1.15;
  const [hem] = range(
    greens
      .map(at)
      .filter((p) => !isCuff(p))
      .map((p) => p.y),
  );
  const [, neck] = range(
    greens
      .map(at)
      .filter((p) => !isCuff(p))
      .map((p) => p.y),
  );

  // 소매 시보리는 손목에서 팔 쪽으로 재요
  const cuffAxis = [1, -1].map((s) => {
    const name = s > 0 ? "Left" : "Right";
    const joint = (b: string) => {
      const i = mesh.skeleton.bones.findIndex((o) => o.name === name + b);
      return i < 0
        ? null
        : new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());
    };
    const [elbow, wrist] = [joint("ForeArm"), joint("Hand")];
    if (!elbow || !wrist) return null;
    const dir = elbow.sub(wrist).normalize();
    const [lo, hi] = range(
      greens
        .map(at)
        .filter((p) => isCuff(p) && p.x * s > 0)
        .map((p) => p.dot(dir)),
    );
    return (p: THREE.Vector3) => (p.dot(dir) - lo) / (hi - lo);
  });
  if (!cuffAxis[0] || !cuffAxis[1]) return null;

  // 앞 중심이 0이고 캐릭터 왼쪽으로 돌아요. 각도로만 나누면 등판 무늬가 홀쭉해져서 둘레 길이를 섞어요
  const around = girth(side, (front - back) / 2);
  const turn = (p: THREE.Vector3) => around((Math.atan2(p.x, p.z - midZ) / (Math.PI * 2) + 1) % 1);
  const mix = THREE.MathUtils.mapLinear;
  const height = (y: number) =>
    y < bottom
      ? mix(y, hem, bottom, PRINT.hem, PRINT.rib)
      : Math.max(PRINT.top, mix(y, bottom, top - (top - bottom) * 0.07, PRINT.rib, PRINT.top));

  // 잠바 꼭짓점은 그림의 자리(uv)가 다를 때만 새로 만들어요. 면마다 따로 두면 면 사이로 점선 같은 틈이 비쳐요
  const from = [...ids];
  const spots: number[] = [];
  const made = new Map<string, number>();
  const put = (src: number, u: number, v: number) => {
    const key = `${src},${u},${v}`;
    let i = made.get(key);
    if (i === undefined) {
      i = from.push(src) - 1;
      spots.push(u, v);
      made.set(key, i);
    }
    return i;
  };
  const faces: number[][] = [[], [], []]; // 재료별
  for (let f = 0; f < index.count; f += 3) {
    const tri = [index.getX(f), index.getX(f + 1), index.getX(f + 2)];
    const z = zone[tri[0]];
    if (!z) {
      faces[0].push(...tri);
      continue;
    }
    const p = tri.map(at);
    const mid = p[0].clone().add(p[1]).add(p[2]).divideScalar(3);
    const onHem = z === "green" && !isCuff(mid) && mid.y < (bottom + top) / 2;
    if (z === "red" || onHem) {
      const u = p.map(turn);
      const wraps = Math.max(...u) - Math.min(...u) > 0.5; // 앞 중심을 지나는 면
      p.forEach((q, i) =>
        faces[1].push(put(tri[i], wraps && u[i] < 0.5 ? u[i] + 1 : u[i], height(q.y))),
      );
      continue;
    }
    p.forEach((q, i) => {
      let [u, v] = [TRIM.sleeve, 0.5];
      if (z === "green" && isCuff(mid)) [u, v] = [TRIM.cuff, 1 - cuffAxis[mid.x > 0 ? 0 : 1]!(q)];
      else if (z === "green") {
        const rise = mix(q.y, neck - 0.085 * (neck - hem), neck, 0, 0.84);
        [u, v] = [TRIM.collar, 1 - THREE.MathUtils.clamp(rise, 0, 1)];
      }
      faces[2].push(put(tri[i], u, v));
    });
  }

  const geometry = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(old.attributes)) {
    const size = a.itemSize;
    const Store = a.array.constructor as new (n: number) => THREE.TypedArray;
    const out = new THREE.BufferAttribute(new Store(from.length * size), size, a.normalized);
    from.forEach((src, i) => {
      for (let c = 0; c < size; c++) out.setComponent(i, c, a.getComponent(src, c));
    });
    geometry.setAttribute(name, out);
  }
  const uv = geometry.getAttribute("uv");
  spots.forEach((v, i) => uv.setComponent(ids.length + Math.floor(i / 2), i % 2, v));
  geometry.setIndex(faces.flat());
  let start = 0;
  faces.forEach((list, i) => {
    geometry.addGroup(start, list.length, i);
    start += list.length;
  });
  return geometry;
}

// 방금 입은 옷은 앉거나 눕거나 실내로 들어갈 때 또 쓰여서 한 벌만 기억해요
let last: { key: string; made: Dressed } | null = null;

/** root 안의 잠바를 outfit 모양으로 바꿔요. 색으로 나뉜 잠바가 없는 모델이면 그대로 둬요 */
export function dressJacket(root: THREE.Object3D, outfit: OutfitId) {
  root.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh) || Array.isArray(o.material)) return;
    const skin = o.material as THREE.MeshStandardMaterial;
    if (!skin.map) return;
    const key = `${o.geometry.uuid}-${outfit}`;
    if (last?.key !== key) {
      const geometry = layout(o, skin.map);
      if (!geometry) return;
      const print = bodyTexture(outfit);
      const trim = trimTexture(OUTFITS[outfit]);
      print.wrapS = THREE.RepeatWrapping;
      print.flipY = trim.flipY = false; // glTF처럼 v가 위에서 아래로 가요
      last = { key, made: { geometry, print, trim } };
    }
    const { geometry, print, trim } = last.made;
    const cloth = (map: THREE.Texture) => {
      const m = skin.clone();
      m.map = map;
      return m;
    };
    o.geometry = geometry;
    o.material = [skin, cloth(print), cloth(trim)];
  });
}

/** 휠체어 등받이 뒤에 보여 줄 등판 글자 */
export function backTexture(outfit: OutfitId) {
  return canvasTexture(1024, 768, (ctx) => {
    ctx.translate(512, 90);
    ctx.scale(1.4, 1.4);
    OUTFITS[outfit].back(ctx);
  });
}
