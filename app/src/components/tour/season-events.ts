// 계절마다 캠퍼스에 놓이는 특별한 볼거리. 새 행사는 EVENTS에 한 줄과 만드는 함수를 더하면 돼요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Season } from "../../lib/season";
import { nativity } from "./nativity";

// half가 있으면 둥근 자리(r) 대신 네모난 자리(가로·세로 절반)를 막아요
type SeasonEvent = { season: Season; at: [number, number]; r: number; half?: [number, number]; label?: string; labelY?: number; size?: number; lift?: number; build: (g: THREE.Group) => THREE.MeshStandardMaterial[] };

// 성당 현관 옆 크리스마스 트리(사진 4137, 사용자 표시): 눈 얹힌 가지, 장식, 두 무리로 번갈아 깜빡이는 전구, 별, 선물 상자
function christmasTree(group: THREE.Group) {
  const parts = new Map<string, THREE.BufferGeometry[]>();
  const put = (hex: string, g: THREE.BufferGeometry) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    const list = parts.get(hex) ?? [];
    list.push(flat);
    parts.set(hex, list);
  };
  const box = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(yaw);
    g.translate(x, y + h / 2, z);
    put(hex, g);
  };
  const trunk = new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8);
  trunk.translate(0, 0.35, 0);
  put("#6E4A33", trunk);
  // [아래 높이, 층 높이, 반지름]
  const tiers = [[0.45, 1.35, 0.92], [1.2, 1.2, 0.75], [1.95, 1.05, 0.57], [2.6, 0.95, 0.4]];
  tiers.forEach(([y, h, r], k) => {
    const cone = new THREE.ConeGeometry(r, h, 14);
    cone.rotateY(k * 0.4);
    cone.translate(0, y + h / 2, 0);
    put(["#1F5B3A", "#23653F", "#1F5B3A", "#276B45"][k], cone);
    const snow = new THREE.ConeGeometry(r * 0.62, h * 0.62, 14);
    snow.rotateY(k * 0.4);
    snow.translate(0, y + h * 0.7 + 0.02, 0);
    put("#F4F8FC", snow);
  });
  const lights: THREE.BufferGeometry[][] = [[], []];
  const balls = ["#D8332F", "#E9B93A", "#2F6FC4", "#F3F1EA"];
  tiers.forEach(([y, , r], k) => {
    const n = 14 - k * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.5;
      const g = new THREE.SphereGeometry(i % 2 ? 0.05 : 0.085, 8, 6);
      const [s, up] = i % 2 ? [0.82, 0.24] : [0.97, 0.03];
      g.translate(Math.cos(a) * r * s, y + up, Math.sin(a) * r * s);
      if (i % 2) lights[(i >> 1) % 2].push(g.toNonIndexed());
      else put(balls[(i / 2 + k) % 4], g);
    }
  });
  // 꼭대기 별
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.13 : 0.32;
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: false });
  starGeo.translate(0, 0, -0.04);
  starGeo.rotateY(Math.PI / 2); // 광장 쪽을 봐요
  starGeo.translate(0, 3.8, 0);
  // 리본 묶은 선물 상자
  for (const [x, z, s, hex, bow] of [[0.95, 0.5, 0.36, "#C8322E", "#F2D27A"], [0.8, -0.55, 0.3, "#2F6FC4", "#F4F4F0"], [1.1, 0, 0.24, "#F3F1EA", "#C8322E"], [0.3, 0.98, 0.34, "#2E7A4B", "#F2D27A"]] as [number, number, number, string, string][]) {
    box(hex, x, 0.02, z, s, s * 0.85, s, x + z);
    box(bow, x, 0.02, z, s * 1.03, s * 0.87, s * 0.18, x + z);
    box(bow, x, 0.02, z, s * 0.18, s * 0.87, s * 1.03, x + z);
  }
  const add = (list: THREE.BufferGeometry[], m: THREE.Material) => {
    const g = mergeGeometries(list, false)!;
    for (const x of list) x.dispose();
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const [hex, list] of parts) add(list, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, flatShading: true }));
  const glow = (color: string, power: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power });
  const bulbs = [glow("#FFD98A", 1.2), glow("#FFF2C8", 1.2)];
  bulbs.forEach((m, k) => add(lights[k], m));
  add([starGeo.index ? starGeo.toNonIndexed() : starGeo], glow("#FFC93C", 0.9));
  return bulbs;
}

// 눈사람: 눈덩이 둘, 광장(+x)을 보는 얼굴, 나뭇가지 팔
function snowman(group: THREE.Group) {
  const ball = (hex: string, x: number, y: number, z: number, r: number) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, r > 0.1 ? 2 : 0), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 }));
    m.position.set(x, y, z);
    m.castShadow = r > 0.1;
    group.add(m);
  };
  ball("#F6F9FC", 0, 0.24, 0, 0.29);
  ball("#F6F9FC", 0, 0.64, 0, 0.2);
  for (const z of [-0.07, 0.07]) ball("#25282B", 0.18, 0.69, z, 0.025);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 6), new THREE.MeshStandardMaterial({ color: "#E2762B" }));
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.25, 0.63, 0);
  group.add(nose);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 5), new THREE.MeshStandardMaterial({ color: "#6E4A33" }));
    arm.rotation.x = s * 1;
    arm.position.set(0, 0.42, s * 0.36);
    group.add(arm);
  }
  return [];
}

const NATIVITY_AT: [number, number] = [-40.44, 47.18];

export const EVENTS: SeasonEvent[] = [
  { season: "winter", at: [-62.85, 13.2], r: 0.62, size: 0.58, label: "겨울의 가톨릭대: 크리스마스 트리", labelY: 3.1, build: christmasTree },
  // 사진 4137에서 트리 옆과 현관 반대쪽에 서 있던 눈사람
  { season: "winter", at: [-62.7, 14.4], r: 0.3, build: snowman },
  { season: "winter", at: [-62.6, 7.9], r: 0.3, build: snowman },
  // 컨벤션센터 정문 처마 아래, 신데렐라 계단 쪽 기둥 옆 (사진 4229·4230·4233)
  { season: "winter", at: NATIVITY_AT, r: 1, half: [0.87, 0.73], size: 0.29, lift: 0.035, label: "겨울의 가톨릭대: 구유", labelY: 1.75, build: nativity },
];

// 볼거리 가장자리까지의 거리. 안쪽이면 0보다 작거나 같아요
const reach = (e: SeasonEvent, x: number, z: number) => {
  const [dx, dz] = [Math.abs(e.at[0] - x), Math.abs(e.at[1] - z)];
  return e.half ? Math.hypot(Math.max(0, dx - e.half[0]), Math.max(0, dz - e.half[1])) : Math.hypot(dx, dz) - e.r;
};

export class SeasonEvents {
  private list: { e: SeasonEvent; group: THREE.Group; bulbs: THREE.MeshStandardMaterial[]; label?: THREE.Object3D }[];
  private season: Season = "spring";

  constructor(scene: THREE.Scene, surface: (x: number, z: number) => number, addLabel: (text: string, at: THREE.Vector3) => THREE.Object3D, private still: boolean) {
    this.list = EVENTS.map((e) => {
      const group = new THREE.Group();
      const [x, z] = e.at;
      const y = surface(x, z);
      const bulbs = e.build(group);
      group.position.set(x, y + (e.lift ?? 0), z); // lift: 길 포장이 땅보다 높은 곳
      group.scale.setScalar(e.size ?? 1);
      group.visible = false;
      scene.add(group);
      return { e, group, bulbs, label: e.label ? addLabel(e.label, new THREE.Vector3(x, y + (e.labelY ?? 2), z)) : undefined };
    });
  }

  /** 계절마다 나타났다 사라지는 묶음 */
  get groups() {
    return this.list.map((l) => l.group);
  }

  set(season: Season) {
    this.season = season;
    for (const { e, group, label } of this.list) {
      group.visible = e.season === season;
      if (label) label.userData.off = !group.visible; // 다른 계절에는 이름표도 뜨지 않아요
    }
  }

  // 지금 계절의 볼거리에 부딪히는지. 부딪히면 그 볼거리를 돌려줘요
  hit(x: number, z: number, gap = 0.2) {
    return EVENTS.find((e) => e.season === this.season && reach(e, x, z) < gap);
  }

  // 볼거리 자리에 서 있었을 때 비켜설 곳. 네모난 볼거리는 앞(+z)으로 나와요
  aside(e: SeasonEvent, x: number, z: number): [number, number] {
    if (e.half) return [x, e.at[1] + e.half[1] + 0.5];
    const a = Math.atan2(z - e.at[1], x - e.at[0]);
    return [e.at[0] + Math.cos(a) * (e.r + 0.5), e.at[1] + Math.sin(a) * (e.r + 0.5)];
  }

  update(time: number) {
    if (this.still) return;
    for (const { group, bulbs } of this.list) if (group.visible) bulbs.forEach((m, k) => (m.emissiveIntensity = 0.75 + 0.75 * Math.sin(time * 2.2 + k * Math.PI)));
  }
}
