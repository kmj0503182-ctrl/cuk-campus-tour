// 봄·여름·가을·겨울: 잎 색, 잔디와 눈, 햇빛과 하늘, 흩날리는 꽃잎·낙엽·눈송이
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Season } from "../../lib/season";

type Look = {
  sky: string;
  sun: string;
  sunPower: number;
  sunAt: [number, number, number];
  hemi: string;
  hemiGround: string;
  hemiPower: number;
  lamp: number; // 가로등
  glow: number; // 창문 불빛
  lawn: string; // 잔디·덤불의 빛깔
  lawnMix: number;
  snow: number;
  leaves: string[]; // 낙엽수. 비어 있으면 가지만 남아요
  turn: boolean; // 소나무까지 꽃·단풍 색으로 바꿀지(봄·가을은 초록 나무가 거의 없게)
  litter: number; // 풀밭에 떨어진 꽃잎·낙엽
};

export const LOOKS: Record<Season, Look> = {
  spring: {
    sky: "#CFE8F5", sun: "#FFF4E0", sunPower: 2.6, sunAt: [60, 90, 40], hemi: "#FFFFFF", hemiGround: "#A8D5A2", hemiPower: 1.6, lamp: 0.15, glow: 0,
    lawn: "#A4CF7C", lawnMix: 0.35, snow: 0, leaves: ["#F5BFCE", "#F9D5DE", "#F0A9BE", "#F7C9D5", "#FBE3E9", "#F3B4C6"], turn: true, litter: 0.3,
  },
  summer: {
    sky: "#A6D8F4", sun: "#FFF6DC", sunPower: 2.9, sunAt: [45, 105, 30], hemi: "#FFFFFF", hemiGround: "#8CC487", hemiPower: 1.55, lamp: 0.15, glow: 0,
    lawn: "#5FA24A", lawnMix: 0.45, snow: 0, leaves: ["#4F9A55", "#5FAE58", "#3F8A4B", "#74B65C", "#4C9348"], turn: false, litter: 0,
  },
  autumn: {
    sky: "#D3E4EF", sun: "#FFE2B4", sunPower: 2.7, sunAt: [75, 66, 45], hemi: "#FFF6EA", hemiGround: "#CDB48A", hemiPower: 1.55, lamp: 0.15, glow: 0,
    lawn: "#BFA24E", lawnMix: 0.62, snow: 0, leaves: ["#D9762B", "#E4A532", "#C2452E", "#B98236", "#E3BC4C", "#CF5A2C"], turn: true, litter: 0.42,
  },
  winter: {
    sky: "#DCE5ED", sun: "#FFF1E0", sunPower: 2.1, sunAt: [75, 62, 45], hemi: "#F4F8FF", hemiGround: "#C9D3DE", hemiPower: 1.6, lamp: 1.3, glow: 0.3,
    lawn: "#8F9A84", lawnMix: 0.45, snow: 1, leaves: [], turn: false, litter: 0,
  },
};

// 낙엽수 잎 덩어리로 표시해요. r = 잎 덩어리 한 개의 원래 반지름
export const markLeaves = (mesh: THREE.InstancedMesh, r: number) => {
  mesh.userData.leaf = r;
};
// 늘 푸른 소나무로 표시해요. trees = 잎 덩어리마다 나무 번호, bloom = 봄·가을에 대신 보여 줄 둥근 잎
export const markEvergreen = (mesh: THREE.InstancedMesh, trees: number[], bloom?: THREE.InstancedMesh) => {
  mesh.userData.evergreen = trees;
  mesh.userData.bloom = bloom;
};
// 눈이 쌓이는 재질로 표시해요. amount 0 = 풀빛 부분에만, 1 = 위를 보는 면 모두
export const SNOW_SOIL = 0.01; // 흙바닥: 색과 상관없이 땅처럼 눈이 덮여요
export const markSnow = <T extends THREE.Material>(m: T, amount: number) => {
  m.userData.snow = amount;
  return m;
};

const VERT = "varying vec3 vSeason;\n";
const VERT_BODY = `
  vec4 seasonP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    seasonP = instanceMatrix * seasonP;
  #endif
  vSeason = (modelMatrix * seasonP).xyz;
`;
const FRAG = `
varying vec3 vSeason;
uniform vec3 uLawn;
uniform float uLawnMix;
uniform float uSnow;
uniform float uLitter;
uniform vec3 uLitterA;
uniform vec3 uLitterB;
uniform float uSnowAll;
float seasonHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seasonNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(seasonHash(i), seasonHash(i + vec2(1, 0)), f.x), mix(seasonHash(i + vec2(0, 1)), seasonHash(i + vec2(1, 1)), f.x), f.y);
}
`;
// 풀빛(노란 기가 도는 초록)만 골라 계절 색을 입혀요. 길·표지판·청록 유리는 그대로예요.
// 어두운 초록은 소나무라 가을에도 물들지 않아요.
const FRAG_BODY = `
  {
    vec3 sc = diffuseColor.rgb;
    float sg = max(sc.g, 0.0001);
    float grass = smoothstep(0.18, 0.3, (sg - max(sc.r, sc.b)) / sg) * step(sc.b, sc.r * 1.25 + 0.01);
    float pale = smoothstep(0.13, 0.22, dot(sc, vec3(0.2126, 0.7152, 0.0722)));
    float soil = 1.0 - step(0.02, uSnowAll); // 땅과 시설물. 지붕과 나무는 계절에 물들지 않아요
    float turf = smoothstep(0.0, 0.05, (sg - max(sc.r, sc.b)) / sg) * step(sc.b, sg); // 풀밭과 옅은 풀빛 가장자리
    float cream = smoothstep(0.42, 0.62, min(sc.r, min(sc.g, sc.b))); // 밝은 바닥
    sc = mix(sc, uLawn, grass * pale * uLawnMix * soil);
    // 풀밭에 흩어진 꽃잎과 낙엽
    vec2 lp = vSeason.xz * 4.2;
    vec2 li = floor(lp);
    vec2 lo = fract(lp) - vec2(0.3 + 0.4 * seasonHash(li + 3.1), 0.3 + 0.4 * seasonHash(li + 7.7));
    float fallen = step(seasonHash(li), uLitter * (0.5 + seasonNoise(vSeason.xz * 0.4))) * (1.0 - smoothstep(0.24, 0.3, length(lo * vec2(1.0, 1.5))));
    sc = mix(sc, mix(uLitterA, uLitterB, step(0.5, seasonHash(li + 13.3))), soil * fallen * grass * pale * (1.0 - smoothstep(45.0, 80.0, length(vViewPosition))));
    float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
    float patchy = seasonNoise(vSeason.xz * 0.55) * 0.65 + seasonNoise(vSeason.xz * 1.9) * 0.35;
    // 땅은 얼룩 없이 고르게 덮어요(노란 급경사로와 아스팔트는 그대로). 지붕은 살짝 얼룩지게
    float cover = soil > 0.5
      ? smoothstep(0.05, 0.3, up) * max(max(turf, cream), step(0.005, uSnowAll))
      : smoothstep(0.3, 0.62, up) * uSnowAll * mix(smoothstep(0.24, 0.42, patchy), 1.0, uSnowAll * 0.75);
    diffuseColor.rgb = mix(sc, vec3(0.94, 0.965, 1.0), cover * uSnow * 0.97);
  }
`;

// 잎이 진 가지. 원래 잎 덩어리(반지름 r) 자리에 그대로 들어가요
function bareTree(r: number) {
  const parts: THREE.BufferGeometry[] = [];
  const stick = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
    const d = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(r1 * r, r0 * r, d.length() * r, 4, 1, true).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate(((from.x + to.x) / 2) * r, ((from.y + to.y) / 2) * r, ((from.z + to.z) / 2) * r);
    parts.push(g);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  stick(v(0, -1.25, 0), v(0, 0.1, 0), 0.1, 0.06);
  stick(v(0, 0.1, 0), v(0.08, 0.98, -0.05), 0.06, 0.015);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4;
    const y = -0.5 + k * 0.13;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = 0.82 - k * 0.05;
    const mid = v(c * reach * 0.55, y + 0.42, s * reach * 0.55);
    stick(v(0, y, 0), mid, 0.05, 0.03);
    stick(mid, v(c * reach, y + 0.95, s * reach), 0.03, 0.01);
    stick(mid, v(Math.cos(a + 0.6) * reach, y + 0.62, Math.sin(a + 0.6) * reach), 0.024, 0.008);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return merged;
}

const BOX = new THREE.Vector3(34, 15, 34); // 꽃잎·눈이 날리는 칸(보는 곳 둘레)
type Fall = { size: number; colors: string[]; speed: number; sway: number; wind: number; share: number; draw: (c: CanvasRenderingContext2D) => void };
const FALLS: Partial<Record<Season, Fall>> = {
  spring: {
    size: 0.26, colors: ["#F9C9D6", "#FFE6EC", "#F3AFC3"], speed: 0.75, sway: 0.9, wind: 0.5, share: 1,
    draw: (c) => {
      c.beginPath();
      c.moveTo(32, 58);
      c.bezierCurveTo(4, 40, 10, 8, 27, 8);
      c.lineTo(32, 15);
      c.lineTo(37, 8);
      c.bezierCurveTo(54, 8, 60, 40, 32, 58);
      c.fill();
    },
  },
  autumn: {
    size: 0.36, colors: ["#D9762B", "#E4A532", "#B5402B", "#A9742F"], speed: 0.95, sway: 1.1, wind: 0.6, share: 0.85,
    draw: (c) => {
      c.beginPath();
      c.moveTo(8, 56);
      c.quadraticCurveTo(4, 14, 56, 8);
      c.quadraticCurveTo(54, 52, 8, 56);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.25)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(4, 60);
      c.lineTo(48, 16);
      c.stroke();
    },
  },
  winter: {
    size: 0.2, colors: ["#FFFFFF"], speed: 1.5, sway: 0.5, wind: 0.35, share: 1,
    draw: (c) => {
      const g = c.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.55, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    },
  },
};

export class Seasons {
  private uniforms = { uLawn: { value: new THREE.Color() }, uLawnMix: { value: 0 }, uSnow: { value: 0 }, uLitter: { value: 0 }, uLitterA: { value: new THREE.Color() }, uLitterB: { value: new THREE.Color() } };
  private pines: { mesh: THREE.InstancedMesh; trees: number[]; own: THREE.Color[]; bloom?: THREE.InstancedMesh }[] = [];
  private trees: { crown: THREE.InstancedMesh; bare: THREE.InstancedMesh }[] = [];
  private points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private seeds: Float32Array;
  private maps = new Map<Season, THREE.Texture>();
  private fall: Fall | null = null;
  private falling = false; // 꽃잎·낙엽·눈을 날릴지
  private time = 0;

  constructor(private scene: THREE.Scene, lowEnd: boolean) {
    const crowns: THREE.InstancedMesh[] = [];
    scene.traverse((o) => {
      if (!(o instanceof THREE.InstancedMesh)) return;
      if (o.userData.leaf) crowns.push(o);
      const trees = o.userData.evergreen as number[] | undefined;
      if (!trees) return;
      const own = trees.map((_, i) => {
        const c = new THREE.Color();
        o.getColorAt(i, c);
        return c;
      });
      this.pines.push({ mesh: o, trees, own, bloom: o.userData.bloom as THREE.InstancedMesh | undefined });
    });
    const bark = markSnow(new THREE.MeshStandardMaterial({ color: "#6F5A4B", flatShading: true, roughness: 0.9, side: THREE.DoubleSide }), 0.5);
    const m = new THREE.Matrix4();
    for (const crown of crowns) {
      const bare = new THREE.InstancedMesh(bareTree(crown.userData.leaf as number), bark, crown.count);
      for (let i = 0; i < crown.count; i++) {
        crown.getMatrixAt(i, m);
        bare.setMatrixAt(i, m);
      }
      bare.castShadow = crown.castShadow;
      bare.visible = false;
      scene.add(bare);
      this.trees.push({ crown, bare });
    }
    const n = lowEnd ? 450 : 1500;
    this.seeds = Float32Array.from({ length: n * 4 }, (_, i) => {
      const v = Math.sin((i + 1) * 78.233) * 43758.5453;
      return v - Math.floor(v);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.05 }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }

  // 재질마다 계절 색과 눈을 입히는 셰이더를 이어 붙여요(비쳐 보이기 셰이더 다음에 불러요)
  patch() {
    const done = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]) {
        if (done.has(m) || !(m instanceof THREE.MeshStandardMaterial) || (m.userData.snow === undefined && !m.vertexColors) || m.userData.ownColor) continue;
        done.add(m);
        const before = m.onBeforeCompile;
        const key = m.customProgramCacheKey();
        const all = { value: (m.userData.snow as number) ?? 0 };
        m.onBeforeCompile = (shader, renderer) => {
          before.call(m, shader, renderer);
          Object.assign(shader.uniforms, this.uniforms, { uSnowAll: all });
          shader.vertexShader = VERT + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${VERT_BODY}`);
          shader.fragmentShader = FRAG + shader.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FRAG_BODY}`);
        };
        m.customProgramCacheKey = () => `${key}|season`;
        m.needsUpdate = true;
      }
    });
  }

  set(season: Season) {
    const look = LOOKS[season];
    this.uniforms.uLawn.value.set(look.lawn);
    this.uniforms.uLawnMix.value = look.lawnMix;
    this.uniforms.uSnow.value = look.snow;
    this.uniforms.uLitter.value = look.litter;
    this.uniforms.uLitterA.value.set(look.leaves[0] ?? "#ffffff");
    this.uniforms.uLitterB.value.set(look.leaves[2] ?? "#ffffff");
    const c = new THREE.Color();
    for (const { crown, bare } of this.trees) {
      const leafy = look.leaves.length > 0;
      crown.visible = leafy;
      bare.visible = !leafy;
      if (!leafy) continue;
      for (let i = 0; i < crown.count; i++) crown.setColorAt(i, c.set(look.leaves[(i * 7 + (i >> 2)) % look.leaves.length]));
      crown.instanceColor!.needsUpdate = true;
    }
    for (const { mesh, trees, own, bloom } of this.pines) {
      const hue = (tree: number, k: number) => look.leaves[(tree * 5 + (tree >> 3) + (k % 7 === 0 ? 1 : 0)) % look.leaves.length];
      if (bloom) {
        mesh.visible = !look.turn;
        bloom.visible = look.turn;
        if (!look.turn) continue;
        for (let i = 0; i < bloom.count; i++) bloom.setColorAt(i, c.set(hue(i, 1)));
        bloom.instanceColor!.needsUpdate = true;
        continue;
      }
      // 열여섯 그루에 하나쯤은 소나무로 남겨요
      trees.forEach((tree, i) => mesh.setColorAt(i, look.turn && tree % 16 !== 5 ? c.set(hue(tree, i)) : own[i]));
      mesh.instanceColor!.needsUpdate = true;
    }
    this.fall = FALLS[season] ?? null;
    this.setFalling(this.falling);
    if (!this.fall) return;
    const { size, colors, share, draw } = this.fall;
    const mat = this.points.material;
    mat.size = size;
    let map = this.maps.get(season);
    if (!map) {
      const el = document.createElement("canvas");
      el.width = el.height = 64;
      const g = el.getContext("2d")!;
      g.fillStyle = "#FFFFFF";
      draw(g);
      map = new THREE.CanvasTexture(el);
      map.colorSpace = THREE.SRGBColorSpace;
      this.maps.set(season, map);
    }
    if (!mat.map) mat.needsUpdate = true;
    mat.map = map;
    const col = this.points.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < col.count; i++) c.set(colors[i % colors.length]).toArray(col.array, i * 3);
    col.needsUpdate = true;
    this.points.geometry.setDrawRange(0, Math.floor(col.count * share));
  }

  setFalling(on: boolean) {
    this.falling = on;
    this.points.visible = on && this.fall !== null;
  }

  // at 둘레에 꽃잎·낙엽·눈을 날려요. 자리는 땅에 붙어 있어 시점을 옮겨도 따라 미끄러지지 않아요
  update(dt: number, at: THREE.Vector3) {
    if (!this.fall || !this.falling) return;
    this.time += dt;
    const { speed, sway, wind } = this.fall;
    const pos = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const wrap = (v: number, mid: number, size: number) => mid + (((((v - mid) / size + 0.5) % 1) + 1) % 1 - 0.5) * size;
    const t = this.time;
    for (let i = 0; i < pos.count; i++) {
      const [a, b, c, d] = [this.seeds[i * 4], this.seeds[i * 4 + 1], this.seeds[i * 4 + 2], this.seeds[i * 4 + 3]];
      const swing = Math.sin(t * (0.8 + d) + i) * sway * 0.5;
      pos.setXYZ(
        i,
        wrap(a * BOX.x + t * wind + swing, at.x, BOX.x),
        wrap(b * BOX.y - t * speed * (0.7 + d * 0.6), at.y + BOX.y * 0.42, BOX.y),
        wrap(c * BOX.z + t * wind * 0.4 + Math.cos(t * 0.7 + i) * sway * 0.3, at.z, BOX.z),
      );
    }
    pos.needsUpdate = true;
  }

  dispose() {
    for (const m of this.maps.values()) m.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
