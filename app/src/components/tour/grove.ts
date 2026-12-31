// 맵의 나무를 한곳에서 심어요. 벚나무·소나무·단풍나무 세 모델(trees.ts)을 자리마다 나눠 쓰고,
// 캐릭터 둘레의 나무만 촘촘하게, 먼 나무는 성기게 그려요. 계절마다 잎 색을 바꾸고 겨울에는 눈을 얹어요.
import * as THREE from "three";
import type { Season } from "../../lib/season";
import { markSnow } from "./seasons";
import { buildTree, hitShape, trunkRing, type TreeKind } from "./trees";

export type PlantOptions = {
  y?: number; // 땅 높이와 다른 바닥에 심을 때
  slim?: number; // 1보다 작으면 옆으로 좁고 위로 긴 나무(좁은 길 가운데)
  wrap?: boolean; // 겨울 볏짚 싸개
  reach?: number; // 다가갈 수 있는 거리를 직접 정할 때
};
export type Plant = (kind: TreeKind | "mix", x: number, z: number, s: number, o?: PlantOptions) => void;
type Tree = { m: THREE.Matrix4; x: number; z: number; hue: number; near: boolean; seen: boolean; wrap: boolean };

// 시트에서 정한 크기에 곱하는 비율. 큰 나무와 가운데 나무는 건물과 학생을 가리지 않게 줄였어요(높이 약 4.0m·3.7m·3.3m)
const SIZE: Record<TreeKind, number> = { cherry: 0.73, pine: 0.76, maple: 1 };
// 자리마다 정해 둔 크기 차이. 큰 쪽은 조금만 커지게 눌러요
const grow = (s: number) => (s < 1 ? s : 1 + (s - 1) * 0.2);

// 계절별 잎 색. 소나무는 늘 푸르고, 겨울에는 소나무만 잎이 남아요
const PINE = ["#4A744B", "#446E48", "#507A4E"];
const HUES: Record<Season, Record<TreeKind, string[]>> = {
  spring: { cherry: ["#F5BFCE", "#F9D5DE", "#F0A9BE", "#F7C9D5"], pine: PINE, maple: ["#97C468", "#8ABA60", "#A3CB72"] },
  summer: { cherry: ["#5FAE58", "#4F9A55", "#57A455"], pine: PINE, maple: ["#6DB45E", "#74B65C", "#63A95A"] },
  autumn: { cherry: ["#E4A532", "#E3BC4C", "#D9862B", "#DE9A30"], pine: PINE, maple: ["#C2452E", "#CF5A2C", "#B53B2A"] },
  winter: { cherry: ["#ffffff"], pine: PINE, maple: ["#ffffff"] },
};

// 나무에 다가갈 수 있는 거리: 줄기, 또는 머리 높이까지 내려온 잎 + 몸 너비
const reachOf = (kind: TreeKind, k: number) => (kind === "cherry" ? 0.25 * k + 0.2 : kind === "pine" ? 0.2 * k + 0.2 : 0.62 * k);

type Layer = { mesh: THREE.InstancedMesh; when: "always" | "leafy" | "bare" | "winter" };
type Stand = { kind: TreeKind; trees: Tree[]; near: Layer[]; far: Layer[]; leaves: THREE.InstancedMesh[]; wraps: THREE.InstancedMesh | null };

export class Grove {
  private list: Record<TreeKind, Tree[]> = { cherry: [], pine: [], maple: [] };
  private stands: Stand[] = [];
  private at = new THREE.Vector2(Infinity, Infinity);
  private season: Season = "summer";
  private radius: number;
  private view = new THREE.Frustum();
  private proj = new THREE.Matrix4();
  private ball = new THREE.Sphere();

  constructor(private low: boolean) {
    this.radius = low ? 13 : 22;
  }

  // 나무를 적어 두고, 그 나무에 다가갈 수 있는 거리를 돌려줘요
  plant(kind: TreeKind, x: number, y: number, z: number, s: number, o: PlantOptions = {}) {
    const k = SIZE[kind] * grow(s);
    const n = this.list[kind].length;
    const slim = o.slim ?? 1;
    const m = new THREE.Matrix4().makeRotationY(x * 1.7 + z * 2.3).scale(new THREE.Vector3(k * slim, k / Math.sqrt(slim), k * slim)).setPosition(x, y, z);
    this.list[kind].push({ m, x, z, hue: n * 7 + (n >> 2), near: false, seen: true, wrap: !!o.wrap });
    return o.reach ?? reachOf(kind, k * slim);
  }

  // 종류가 정해지지 않은 자리에 세 나무를 섞어요. 둘레에 같은 나무가 적고, 큰 벚나무끼리는 붙지 않게 골라요
  mix(spots: { x: number; z: number; gap: number }[]): TreeKind[] {
    const kinds = ["cherry", "pine", "maple"] as const;
    const share = { cherry: 0.37, pine: 0.25, maple: 0.38 };
    const room = { cherry: 1.9, pine: 1.5, maple: 0 }; // 건물·시설에서 이만큼 떨어져야 심어요
    const fixed = kinds.flatMap((kind) => this.list[kind].map(({ x, z }) => ({ x, z, kind })));
    const picked: (TreeKind | null)[] = spots.map(() => null);
    const count = { cherry: 0, pine: 0, maple: 0 };
    const around = spots.map((a, i) => {
      const near = (b: { x: number; z: number }) => Math.max(0, 1 - Math.hypot(a.x - b.x, a.z - b.z) / 7);
      return {
        fixed: fixed.map((b) => ({ kind: b.kind, w: near(b) })).filter((b) => b.w > 0),
        spots: spots.map((b, j) => ({ j, w: j === i ? 0 : near(b) })).filter((b) => b.w > 0),
      };
    });
    // 한 번 훑어 정한 뒤, 둘레가 다 찬 상태에서 몇 번 더 고쳐요
    for (let turn = 0; turn < 6; turn++)
      spots.forEach(({ gap }, i) => {
        const old = picked[i];
        if (old) count[old]--;
        let best: TreeKind = "maple";
        let least = Infinity;
        for (const kind of kinds) {
          if (gap < room[kind]) continue;
          let cost = (count[kind] / share[kind] / spots.length) * 2;
          for (const b of around[i].fixed) if (b.kind === kind) cost += b.w * b.w * 3;
          for (const b of around[i].spots) if (picked[b.j] === kind) cost += b.w * b.w * (kind === "cherry" ? 4 : 3);
          if (cost < least) [least, best] = [cost, kind];
        }
        picked[i] = best;
        count[best]++;
      });
    return picked as TreeKind[];
  }

  // 다 심은 뒤 한 번. 비침 효과와 계절 셰이더를 입히기 전에 불러요
  build(scene: THREE.Scene) {
    const mat = (color: string, snow: number) => markSnow(new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.92 }), snow);
    const leafMat = mat("#ffffff", 1);
    const snowMat = mat("#F0F6FF", 0);
    snowMat.userData.ownColor = true;
    const straw = markSnow(new THREE.MeshStandardMaterial({ color: "#CDAE70", roughness: 0.95 }), 0);
    for (const kind of ["cherry", "pine", "maple"] as const) {
      const trees = this.list[kind];
      if (!trees.length) continue;
      const mesh = (g: THREE.BufferGeometry, m: THREE.Material, count = trees.length) => {
        const o = new THREE.InstancedMesh(g, m, count);
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false; // 그릴 나무가 계속 바뀌어 둘레를 미리 잴 수 없어요
        o.userData.hitShape = null;
        scene.add(o);
        return o;
      };
      const stand: Stand = { kind, trees, near: [], far: [], leaves: [], wraps: null };
      let bark: THREE.Material | null = null;
      for (const far of [false, true]) {
        const p = buildTree(kind, far ? 1 : this.low ? 2 : 3, far);
        bark ??= mat(p.bark, 0.5);
        const leaf = mesh(p.leaf, leafMat);
        const layers: Layer[] = [
          { mesh: mesh(p.wood, bark), when: "always" },
          { mesh: leaf, when: p.evergreen ? "always" : "leafy" },
          { mesh: mesh(p.snow, snowMat), when: "winter" },
        ];
        if (p.twig) layers.push({ mesh: mesh(p.twig, bark), when: "bare" });
        for (const l of layers) if (l.when === "winter" || (far && (l.when === "bare" || this.low))) l.mesh.castShadow = false; // 낮은 사양에서는 먼 나무의 그림자를 빼요
        stand[far ? "far" : "near"] = layers;
        stand.leaves.push(leaf);
      }
      // 캐릭터를 가리는지는 모든 나무의 성긴 모양으로 따져요(장면에는 넣지 않아요)
      const shape = new THREE.InstancedMesh(hitShape(kind), snowMat, trees.length);
      trees.forEach((t, i) => shape.setMatrixAt(i, t.m));
      stand.leaves[0].userData.hitShape = shape;
      const wrapped = trees.filter((t) => t.wrap);
      if (wrapped.length) {
        stand.wraps = mesh(trunkRing(0.62, 0.95), straw, wrapped.length);
        wrapped.forEach((t, i) => stand.wraps!.setMatrixAt(i, t.m));
      }
      this.stands.push(stand);
    }
  }

  set(season: Season) {
    this.season = season;
    const bare = season === "winter";
    for (const s of this.stands)
      for (const { mesh, when } of [...s.near, ...s.far]) mesh.visible = when === "always" || (when === "leafy" ? !bare : bare);
    this.sort();
  }

  // 캐릭터가 움직이면 가까운 나무를 다시 골라요. 낮은 사양에서는 화면 밖의 먼 나무도 빼요
  update(at: THREE.Vector3, camera: THREE.Camera) {
    let changed = false;
    if (Math.hypot(at.x - this.at.x, at.z - this.at.y) >= 2) {
      this.at.set(at.x, at.z);
      for (const { trees } of this.stands)
        for (const t of trees) {
          const near = Math.hypot(t.x - at.x, t.z - at.z) < this.radius + (t.near ? 3 : 0);
          if (near !== t.near) changed = true;
          t.near = near;
        }
    }
    if (this.low) {
      camera.updateMatrixWorld();
      this.view.setFromProjectionMatrix(this.proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { trees } of this.stands)
        for (const t of trees) {
          this.ball.center.setFromMatrixPosition(t.m);
          this.ball.radius = t.seen ? 8 : 4; // 가장자리에서 자꾸 바뀌지 않게
          const seen = this.view.intersectsSphere(this.ball);
          if (seen !== t.seen && !t.near) changed = true;
          t.seen = seen;
        }
    }
    if (changed) this.sort();
  }

  private sort() {
    const c = new THREE.Color();
    for (const { kind, trees, near, far, leaves } of this.stands) {
      const hues = HUES[this.season][kind];
      [near, far].forEach((layers, k) => {
        const pick = trees.filter((t) => (k === 0 ? t.near : !t.near && t.seen));
        for (const { mesh } of layers) {
          pick.forEach((t, i) => mesh.setMatrixAt(i, t.m));
          mesh.count = pick.length;
          mesh.instanceMatrix.needsUpdate = true;
        }
        const leaf = leaves[k];
        pick.forEach((t, i) => leaf.setColorAt(i, c.set(hues[t.hue % hues.length])));
        if (leaf.instanceColor) leaf.instanceColor.needsUpdate = true;
      });
    }
  }
}
