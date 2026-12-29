// 계절마다 캠퍼스에 놓이는 특별한 볼거리. 새 행사는 EVENTS에 한 줄과 만드는 함수를 더하면 돼요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Season } from "../../lib/season";

type SeasonEvent = { season: Season; at: [number, number]; r: number; label: string; labelY: number; build: (g: THREE.Group) => THREE.MeshStandardMaterial[] };

// 성당 앞 크리스마스 트리: 눈 얹힌 가지, 장식, 두 무리로 번갈아 깜빡이는 전구, 별, 선물 상자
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
  const tiers = [[0.5, 1.35, 1.25], [1.25, 1.2, 1.02], [1.95, 1.05, 0.78], [2.6, 0.95, 0.54]];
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
  for (const [x, z, s, hex, bow] of [[1.05, 0.45, 0.36, "#C8322E", "#F2D27A"], [0.85, -0.65, 0.3, "#2F6FC4", "#F4F4F0"], [1.2, -0.1, 0.24, "#F3F1EA", "#C8322E"], [-0.1, 1.15, 0.34, "#2E7A4B", "#F2D27A"], [-0.8, 0.85, 0.27, "#E0A92E", "#C8322E"], [0.2, -1.15, 0.32, "#C8322E", "#F4F4F0"]] as [number, number, number, string, string][]) {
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

export const EVENTS: SeasonEvent[] = [
  { season: "winter", at: [-56.7, 11.8], r: 1.35, label: "겨울의 가톨릭대: 크리스마스 트리", labelY: 4.7, build: christmasTree },
];

// 어느 계절이든 볼거리가 놓이는 자리인지(메모 등불을 놓지 않아요)
export const nearEvent = (x: number, z: number, gap: number) => EVENTS.some((e) => Math.hypot(x - e.at[0], z - e.at[1]) < e.r + gap);

export class SeasonEvents {
  private list: { e: SeasonEvent; group: THREE.Group; bulbs: THREE.MeshStandardMaterial[]; label: THREE.Object3D }[];
  private season: Season = "spring";

  constructor(scene: THREE.Scene, surface: (x: number, z: number) => number, addLabel: (text: string, at: THREE.Vector3) => THREE.Object3D, private still: boolean) {
    this.list = EVENTS.map((e) => {
      const group = new THREE.Group();
      const [x, z] = e.at;
      const y = surface(x, z);
      const bulbs = e.build(group);
      group.position.set(x, y, z);
      group.visible = false;
      scene.add(group);
      return { e, group, bulbs, label: addLabel(e.label, new THREE.Vector3(x, y + e.labelY, z)) };
    });
  }

  set(season: Season) {
    this.season = season;
    for (const { e, group, label } of this.list) {
      group.visible = e.season === season;
      label.userData.off = !group.visible; // 다른 계절에는 이름표도 뜨지 않아요
    }
  }

  // 지금 계절의 볼거리에 부딪히는지. 부딪히면 그 볼거리를 돌려줘요
  hit(x: number, z: number, gap = 0.2) {
    return EVENTS.find((e) => e.season === this.season && Math.hypot(e.at[0] - x, e.at[1] - z) < e.r + gap);
  }

  update(time: number) {
    if (this.still) return;
    for (const { group, bulbs } of this.list) if (group.visible) bulbs.forEach((m, k) => (m.emissiveIntensity = 0.75 + 0.75 * Math.sin(time * 2.2 + k * Math.PI)));
  }
}
