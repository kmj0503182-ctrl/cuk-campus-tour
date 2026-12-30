// 겨울 구유 (사진 4229·4230·4233): 컨벤션센터 정문 처마 아래. 통나무 울타리 안에 너와 지붕 마구간, 성가족과 천사·목동·동방박사, 동물, 큰 별.
// 앞(+z)이 정문 쪽이에요. 1이 1m쯤 되게 만들고 놓을 때 줄여요.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type P3 = [number, number, number];

export function nativity(group: THREE.Group) {
  const parts = new Map<string, THREE.BufferGeometry[]>();
  const put = (hex: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    if (m) flat.applyMatrix4(m);
    const list = parts.get(hex) ?? [];
    list.push(flat);
    parts.set(hex, list);
  };
  // 바닥 가운데가 (x, y, z)인 상자
  const box = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, m?: THREE.Matrix4) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    put(hex, g, m);
  };
  const ball = (hex: string, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, m?: THREE.Matrix4) => {
    const g = new THREE.SphereGeometry(1, 10, 8);
    g.scale(rx, ry, rz);
    g.translate(x, y, z);
    put(hex, g, m);
  };
  // 두 점을 잇는 막대
  const bar = (hex: string, a: P3, b: P3, r0: number, r1 = r0, sides = 7, m?: THREE.Matrix4) => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const dir = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
    put(hex, g, m);
  };
  const lights: THREE.BufferGeometry[][] = [[], []];
  let lit = 0;
  const bulb = (x: number, y: number, z: number, r = 0.035) => {
    const g = new THREE.OctahedronGeometry(r);
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    lights[lit++ % 2].push(g);
  };
  const [bark, plank, old, ochre] = ["#8A6238", "#C39A5E", "#7C7064", "#CB8C2E"];

  // ===== 바닥 천과 통나무 울타리 =====
  box("#80606A", 0, -0.5, 0, 5.9, 0.54, 4.75);
  const fence = (pts: [number, number][]) => {
    for (let i = 1; i < pts.length; i++) {
      const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]];
      const len = Math.hypot(bx - ax, bz - az);
      const m = new THREE.Matrix4().makeRotationY(-Math.atan2(bz - az, bx - ax)).setPosition(ax, 0, az);
      box("#A9834E", len / 2, -0.5, 0, len + 0.08, 0.66, 0.12, m);
      box(plank, len / 2, 0.3, 0.03, len, 0.13, 0.05, m);
      box(plank, len / 2, 0.62, 0.03, len + 0.04, 0.14, 0.06, m);
      const n = Math.max(1, Math.round(len / 0.75));
      for (let k = 0; k <= n; k++) box("#94683A", (len * k) / n, 0.1, 0, 0.08, 0.62, 0.08, m);
      for (let u = 0.12; u < len; u += 0.27) bulb(ax + ((bx - ax) * u) / len, 0.79, az + ((bz - az) * u) / len, 0.028);
    }
  };
  fence([[0.3, 2.42], [-2.35, 2.42], [-2.9, 1.8], [-2.9, -2.4]]);
  fence([[1.4, 2.42], [2.45, 2.42], [2.9, 1.8], [2.9, -2.4]]);
  for (let k = 0; k < 10; k++) box(k % 3 ? "#9B8468" : "#7F694F", 0.4 + k * 0.1, 0, 2.46, 0.08, 0.84 + (k % 3) * 0.04, 0.05);

  // ===== 마구간 =====
  const [x0, x1, zb, zf, fl] = [-1.75, 1.75, -2.1, 0.35, 0.42];
  box("#8E7A60", 0, 0, (zb + zf) / 2, x1 - x0, fl - 0.02, zf - zb);
  box("#D2B878", 0, fl - 0.02, (zb + zf) / 2, x1 - x0, 0.03, zf - zb); // 거적
  bar(old, [x0 - 0.12, 0.22, zf + 0.05], [x1 + 0.12, 0.22, zf + 0.05], 0.2, 0.17, 10);
  box(ochre, 0, fl, zb, x1 - x0, 2.35, 0.08);
  // 뒷벽의 두 창과 나무 띠
  for (const s of [-1, 1]) {
    box("#6B7F86", s * 0.72, 1.55, zb + 0.05, 0.62, 0.75, 0.03);
    for (const dx of [-0.34, 0, 0.34]) box(dx ? bark : "#6A4B2C", s * 0.72 + dx, 1.5, zb + 0.08, dx ? 0.08 : 0.04, 0.85, 0.05);
    bar(plank, [s * 0.72 - 0.28, 1.5, zb + 0.11], [s * 0.72 + 0.28, 2.3, zb + 0.11], 0.045);
    box(ochre, s > 0 ? x1 : x0, fl, -1.35, 0.08, 2.05, 1.45); // 옆벽 뒤쪽. 앞쪽은 창살만 있어요
    for (const h of [1.05, 1.8]) box(old, s * (x1 + 0.03), h, -1.35, 0.08, 0.13, 1.45);
    for (const h of [0.75, 1.2, 1.65]) box(old, s * x1, h, -0.15, 0.05, 0.05, 0.85);
    box(old, s * x1, fl, -0.15, 0.05, 2, 0.05);
    for (const z of [zb, -0.62, zf - 0.08]) box(z < 0 ? old : bark, s * x1, fl - 0.05, z, 0.17, 2.1, 0.17);
    bar(plank, [s * (x1 - 0.1), fl + 0.1, zf - 0.15], [s * (x1 - 0.6), 2.3, zf - 0.15], 0.055);
  }
  for (const h of [1.42, 2.4]) box(bark, 0, h, zb + 0.07, x1 - x0, 0.09, 0.05);
  for (const x of [-0.25, 0.3]) box(bark, x, fl, zb + 0.07, 0.07, 1, 0.05);
  // 너와 지붕: 양쪽으로 완만하게 내려가는 판자
  const [ridge, eave, half] = [3.12, 2.42, 2.5];
  const tilt = Math.atan2(ridge - eave, half);
  const run = Math.hypot(half, ridge - eave);
  const roofY = (x: number) => ridge - (Math.abs(x) / half) * (ridge - eave);
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationZ(-s * tilt).setPosition(0, ridge, 0);
    box(bark, (s * run) / 2, -0.06, -0.8, run, 0.1, 3.3, m);
    for (let k = 0; k < 11; k++) box(["#B98C52", "#A57A45", "#C79C62"][k % 3], (s * run) / 2, 0.04, -2.3 + k * 0.3, run + (k % 2) * 0.05, 0.07, 0.27, m);
    box(plank, (s * run) / 2, -0.1, 0.87, run, 0.2, 0.06, m); // 앞 처마 통나무
  }
  // 처마 아래 들쭉날쭉한 판자
  for (let k = -11; k <= 11; k++) {
    const x = k * 0.2;
    const h = 0.34 + ((k * 7) % 3) * 0.04;
    box(k % 4 === 0 ? "#6E4F31" : k % 2 ? "#C7A878" : "#B08E5E", x, roofY(x) - 0.08 - h, 0.78, 0.18, h, 0.05);
  }
  for (let k = 0; k < 70; k++) {
    const x = -2.45 + ((k * 0.7549) % 1) * 4.9;
    const f = (k * 0.5698) % 1;
    if (k % 2) bulb(x, roofY(x) - 0.42 * f, 0.93);
    else bulb(x, roofY(x) + 0.15, 0.85 - f * 3);
  }
  // 천장 등불
  bar("#2E2A26", [0, roofY(0) - 0.1, 0.1], [0, 2.32, 0.1], 0.012);
  box("#2E2A26", 0, 2.27, 0.1, 0.26, 0.05, 0.26);
  box("#2E2A26", 0, 1.97, 0.1, 0.24, 0.03, 0.24);

  // ===== 인물 =====
  const skin = "#D9A27C";
  // h는 선키. 무릎 꿇으면 몸이 낮아지고 옷자락이 뒤로 퍼져요. (0, 0, 1)을 바라봐요
  const person = (x: number, y: number, z: number, look: [number, number], o: { h: number; kneel?: boolean; robe: string; cloak: string; hair: string; skin?: string }) => {
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(look[0] - x, look[1] - z)).setPosition(x, y, z);
    const s = o.h;
    const hip = s * (o.kneel ? 0.2 : 0.5);
    const tone = o.skin ?? skin;
    bar(o.robe, [0, 0, 0], [0, hip, 0], s * (o.kneel ? 0.17 : 0.14), s * 0.1, 10, m);
    if (o.kneel) ball(o.robe, 0, s * 0.09, -s * 0.12, s * 0.13, s * 0.09, s * 0.2, m);
    bar(o.robe, [0, hip, 0], [0, hip + s * 0.32, 0], s * 0.1, s * 0.085, 10, m);
    ball(o.cloak, 0, hip + s * 0.27, -s * 0.02, s * 0.125, s * 0.07, s * 0.09, m);
    bar(o.cloak, [0, o.kneel ? s * 0.03 : s * 0.1, -s * 0.07], [0, hip + s * 0.3, -s * 0.05], s * 0.13, s * 0.09, 8, m);
    for (const d of [-1, 1]) bar(o.cloak, [d * s * 0.12, hip + s * 0.27, 0], [d * s * 0.025, hip + s * 0.19, s * 0.15], s * 0.042, s * 0.03, 6, m);
    ball(tone, 0, hip + s * 0.2, s * 0.17, s * 0.032, s * 0.045, s * 0.03, m); // 모은 두 손
    const head = hip + s * 0.42;
    ball(tone, 0, head, s * 0.012, s * 0.068, s * 0.082, s * 0.07, m);
    ball(o.hair, 0, head + s * 0.018, -s * 0.016, s * 0.078, s * 0.088, s * 0.072, m);
    return { m, head, s, hip };
  };
  const beard = (p: ReturnType<typeof person>, hex: string) => ball(hex, 0, p.head - p.s * 0.055, p.s * 0.045, p.s * 0.05, p.s * 0.05, p.s * 0.035, p.m);
  const crown = (p: ReturnType<typeof person>, hex: string) => {
    bar(hex, [0, p.head + p.s * 0.055, 0], [0, p.head + p.s * 0.11, 0], p.s * 0.07, p.s * 0.08, 10, p.m);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const [cx, cz] = [Math.cos(a) * p.s * 0.076, Math.sin(a) * p.s * 0.076];
      bar(hex, [cx, p.head + p.s * 0.1, cz], [cx, p.head + p.s * 0.15, cz], p.s * 0.018, 0.002, 4, p.m);
    }
  };
  const baby: [number, number] = [0.05, -0.3];
  // 구유와 아기 예수
  box("#F1EBDD", baby[0], fl, baby[1], 0.66, 0.2, 0.42);
  box("#7A4E30", baby[0], fl + 0.2, baby[1], 0.56, 0.14, 0.3);
  box("#D9BC72", baby[0], fl + 0.32, baby[1], 0.6, 0.06, 0.34);
  ball("#F4E7D8", baby[0] + 0.05, fl + 0.44, baby[1], 0.21, 0.09, 0.12);
  ball(skin, baby[0] - 0.18, fl + 0.5, baby[1], 0.085);
  // 천사
  const angel = person(-1.12, fl, -0.15, baby, { h: 1.35, kneel: true, robe: "#5DB2C4", cloak: "#8E2F3B", hair: "#7A5230" });
  for (const d of [-1, 1]) {
    const w = new THREE.SphereGeometry(1, 8, 6);
    w.scale(0.045, 0.34, 0.13);
    w.rotateZ(-d * 0.35);
    w.translate(d * 0.17, angel.hip + 0.5, -0.2);
    put("#C9A05A", w, angel.m);
  }
  // 요셉과 지팡이
  const joseph = person(-0.62, fl, -0.95, [0.1, 0.1], { h: 1.45, robe: "#5E3A56", cloak: "#7C2F3C", hair: "#4A2F20" });
  beard(joseph, "#4A2F20");
  bar("#7A5230", [0.24, 0, 0.16], [0.24, 1.35, 0.16], 0.02, 0.02, 6, joseph.m);
  // 마리아: 흰 머릿수건과 푸른 망토
  person(0.68, fl, -0.55, baby, { h: 1.35, kneel: true, robe: "#8E2B3A", cloak: "#2F5E9E", hair: "#EFE9DF" });
  // 양을 안은 목동
  const boy = person(1.38, fl, -0.2, [0.2, 0.3], { h: 1.5, robe: "#6B4A33", cloak: "#6DB4CC", hair: "#5A3A24" });
  ball("#EFEBE0", 0, boy.hip + 0.2, 0.2, 0.17, 0.1, 0.1, boy.m);
  ball("#EFEBE0", 0.17, boy.hip + 0.27, 0.22, 0.06, 0.06, 0.06, boy.m);
  // 동방박사 세 사람은 마구간 오른쪽 뒤에서 다가와요
  const red = person(2.25, 0.04, -0.95, [0.6, 0.4], { h: 1.5, robe: "#9C2A2A", cloak: "#B2352F", hair: "#6D655C" });
  crown(red, "#D7A93A");
  beard(red, "#8B857C");
  const blue = person(2.5, 0.04, -1.6, [0.8, 0.2], { h: 1.45, robe: "#3E93B5", cloak: "#4FA6C6", hair: "#EFE9DF", skin: "#6B4330" });
  crown(blue, "#D7A93A");
  beard(blue, "#2B211C");
  const white = person(2.62, 0.04, -0.75, [1.2, 0.6], { h: 1.4, kneel: true, robe: "#EDE6D8", cloak: "#E4DCCB", hair: "#F3EFE6" });
  beard(white, "#5B544C");
  for (const p of [red, blue, white]) ball("#D7A93A", 0, p.hip + p.s * 0.24, p.s * 0.2, 0.06, 0.08, 0.06, p.m);

  // ===== 동물 =====
  const beast = (x: number, y: number, z: number, yaw: number, s: number, hex: string, face: string, lying: boolean) => {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    const h = lying ? 0.2 * s : 0.42 * s;
    ball(hex, 0, h, 0, 0.19 * s, 0.19 * s, 0.34 * s, m);
    bar(hex, [0, h + 0.05 * s, 0.22 * s], [0, h + 0.26 * s, 0.38 * s], 0.1 * s, 0.075 * s, 8, m);
    ball(face, 0, h + 0.29 * s, 0.46 * s, 0.075 * s, 0.075 * s, 0.13 * s, m);
    for (const d of [-1, 1]) {
      if (lying) bar(face, [d * 0.13 * s, 0.05 * s, 0.12 * s], [d * 0.12 * s, 0.04 * s, 0.4 * s], 0.045 * s, 0.035 * s, 6, m);
      else for (const l of [-0.2, 0.2]) bar(face, [d * 0.1 * s, 0, l * s], [d * 0.1 * s, h, l * s], 0.03 * s, 0.045 * s, 6, m);
    }
    return { m, top: h + 0.34 * s, s };
  };
  const ears = (b: ReturnType<typeof beast>, hex: string, long: number, wide: number) => {
    for (const d of [-1, 1]) bar(hex, [d * 0.05 * b.s, b.top, 0.4 * b.s], [d * wide * b.s, b.top + long * b.s, 0.38 * b.s], 0.028 * b.s, 0.008 * b.s, 5, b.m);
  };
  const wool = "#EFEBE0";
  ears(beast(1.0, fl, -0.05, -1.5, 0.85, wool, "#E3DCCB", false), "#E3DCCB", 0.02, 0.13);
  ears(beast(-0.45, fl, 0.12, 1.2, 0.75, wool, "#E3DCCB", true), "#E3DCCB", 0.02, 0.13);
  ears(beast(-0.75, 0.04, 1.35, 0.5, 1.15, "#4E5356", "#5B6164", true), "#4E5356", 0.17, 0.08); // 나귀
  ears(beast(0.75, 0.04, 1.45, -0.5, 1.35, "#5A3B2E", "#4B3026", true), "#D8C08A", 0.12, 0.17); // 뿔 난 소

  // ===== 눈 맞은 작은 나무와 장작더미 =====
  bar("#5F4632", [-2.25, 0, 0.95], [-2.25, 0.4, 0.95], 0.05);
  for (const [y, h, r, hex] of [[0.3, 0.85, 0.5, "#3D6157"], [0.78, 0.75, 0.38, "#587B73"], [1.2, 0.7, 0.26, "#8FAAA5"]] as [number, number, number, string][]) {
    const c = new THREE.ConeGeometry(r, h, 9);
    c.translate(-2.25, y + h / 2, 0.95);
    put(hex, c);
  }
  for (let k = 0; k < 16; k++) {
    const [a, b, c] = [(k * 0.37) % 1, (k * 0.61) % 1, (k * 0.83) % 1];
    bar(k % 2 ? "#6A5341" : "#57432F", [2.05 + a * 0.55, 0.08 + b * 0.32, 1.35 + c * 0.3], [2.05 + c * 0.6, 0.1 + a * 0.35, -0.2 + b * 0.35], 0.025, 0.012, 5);
  }

  // ===== 큰 별 =====
  for (const d of [-0.16, 0.16]) bar("#C9C2AE", [d, ridge, 0.1], [d, ridge + 0.5, 0.1], 0.015);
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.25 : 0.6;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.03, bevelSegments: 1 });
  star.translate(0, ridge + 0.85, 0.05);
  star.deleteAttribute("uv");

  const add = (list: THREE.BufferGeometry[], mat: THREE.Material) => {
    const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
    const g = mergeGeometries(flat, false)!;
    for (const x of flat) x.dispose();
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  // 색은 꼭짓점에 담아 한 번에 그려요
  const all: THREE.BufferGeometry[] = [];
  for (const [hex, list] of parts) {
    const c = new THREE.Color(hex);
    for (const g of list) {
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(col, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      all.push(g);
    }
  }
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  paint.userData.ownColor = true; // 처마 아래라서 초록 나무에 눈색을 입히지 않아요 (seasons.ts)
  add(all, paint);
  const glow = (color: string, power: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power });
  const lamp = new THREE.BoxGeometry(0.2, 0.27, 0.2);
  lamp.deleteAttribute("uv");
  lamp.translate(0, 2.13, 0.1);
  add([lamp], glow("#FFC76B", 0.9));
  add([star], glow("#E8B93C", 0.55));
  const bulbs = [glow("#FFD98A", 1.2), glow("#FFF2C8", 1.2)];
  bulbs.forEach((m, k) => add(lights[k], m));
  return bulbs;
}
