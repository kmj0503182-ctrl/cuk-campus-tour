// 투어 캐릭터 3명과 학교 잠바(학잠) 모델. 단위는 캐릭터 기준(키 약 2.7)이고, 장면에서 CHAR_SCALE로 줄여 써요.
import * as THREE from "three";

export type CharacterId = "short" | "long" | "wheel";
export const CHAR_SCALE = 0.54;

export const CHARACTERS: { id: CharacterId; name: string; note: string; color: string }[] = [
  { id: "short", name: "짧은 머리", note: "초록 옷", color: "#2F9E62" },
  { id: "long", name: "긴 머리", note: "주황 옷", color: "#F08A3C" },
  { id: "wheel", name: "휠체어", note: "노랑 옷 · 경사로와 엘리베이터로 이동", color: "#F4C93A" },
];

export type Rig = {
  group: THREE.Group;
  body: THREE.Group; // 걸을 때 위아래로 움직이는 몸통
  legs: THREE.Group[]; // 엉덩이 관절
  shins: THREE.Group[]; // 무릎 아래
  arms: THREE.Group[]; // 어깨 관절(없으면 빈 배열)
  wheels: THREE.Group[]; // 휠체어 바퀴
};

const NAVY = "#17244F";
const SKIN = "#F5D3B8";

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...extra });
}

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ---------- 학잠 무늬 ----------
// 각진 대학 글자체: 0~1 × 0~1.2 칸 안의 획. 기기 글꼴에 상관없이 똑같이 보이도록 직접 그려요.
const GLYPHS: Record<string, [number, number][][]> = {
  C: [[[0.88, 0.4], [0.88, 0.27], [0.68, 0.1], [0.32, 0.1], [0.12, 0.28], [0.12, 0.92], [0.32, 1.1], [0.68, 1.1], [0.88, 0.93], [0.88, 0.8]]],
  A: [[[0.12, 1.1], [0.5, 0.12], [0.88, 1.1]], [[0.28, 0.78], [0.72, 0.78]], [[-0.02, 1.1], [0.28, 1.1]], [[0.72, 1.1], [1.02, 1.1]]],
  T: [[[0.06, 0.38], [0.06, 0.1], [0.94, 0.1], [0.94, 0.38]], [[0.5, 0.1], [0.5, 1.1]], [[0.28, 1.1], [0.72, 1.1]]],
  H: [[[0.2, 0.1], [0.2, 1.1]], [[0.8, 0.1], [0.8, 1.1]], [[0.2, 0.6], [0.8, 0.6]], [[0.03, 0.1], [0.37, 0.1]], [[0.63, 0.1], [0.97, 0.1]], [[0.03, 1.1], [0.37, 1.1]], [[0.63, 1.1], [0.97, 1.1]]],
  O: [[[0.32, 0.1], [0.68, 0.1], [0.88, 0.28], [0.88, 0.92], [0.68, 1.1], [0.32, 1.1], [0.12, 0.92], [0.12, 0.28], [0.32, 0.1], [0.5, 0.1]]],
  L: [[[0.28, 0.1], [0.28, 1.1], [0.92, 1.1], [0.92, 0.78]], [[0.08, 0.1], [0.5, 0.1]], [[0.08, 1.1], [0.5, 1.1]]],
  I: [[[0.5, 0.1], [0.5, 1.1]], [[0.26, 0.1], [0.74, 0.1]], [[0.26, 1.1], [0.74, 1.1]]],
  U: [[[0.18, 0.1], [0.18, 0.9], [0.36, 1.1], [0.64, 1.1], [0.82, 0.9], [0.82, 0.1]], [[0.0, 0.1], [0.36, 0.1]], [[0.64, 0.1], [1.0, 0.1]]],
  N: [[[0.18, 1.1], [0.18, 0.1], [0.82, 1.1], [0.82, 0.1]], [[0.0, 1.1], [0.36, 1.1]], [[0.0, 0.1], [0.24, 0.1]], [[0.64, 0.1], [1.0, 0.1]]],
  V: [[[0.12, 0.1], [0.5, 1.08], [0.88, 0.1]], [[-0.04, 0.1], [0.3, 0.1]], [[0.7, 0.1], [1.04, 0.1]]],
  ".": [[[0.1, 1.04], [0.3, 1.04]]],
};

function glyph(ctx: CanvasRenderingContext2D, ch: string, size: number, weight = 0.23) {
  // 글자 가운데 아래가 원점
  ctx.save();
  ctx.translate(-size / 2, -size * 1.2);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = size * weight;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  for (const line of GLYPHS[ch] ?? []) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x * size, y * size) : ctx.moveTo(x * size, y * size)));
    ctx.stroke();
  }
  ctx.restore();
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 시보리(목·소매·밑단) 줄무늬
function stripes(ctx: CanvasRenderingContext2D, y: number, w: number, h: number) {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, y, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, y + h * 0.24, w, h * 0.17);
  ctx.fillRect(0, y + h * 0.58, w, h * 0.17);
}

// 몸판을 한 바퀴 펼친 그림: 양 끝이 앞 중심, 가운데가 등
function jacketBody() {
  const W = 2048;
  const H = 600;
  return canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, W, H);
    stripes(ctx, H * 0.86, W, H * 0.14);
    // 앞 중심 여밈과 흰 단추 (이음매라 양 끝에 반씩)
    for (const x of [0, W]) {
      ctx.fillStyle = "#0E1838";
      ctx.fillRect(x - 3, 0, 6, H);
      ctx.fillStyle = "#FFFFFF";
      for (const y of [0.08, 0.26, 0.44, 0.62, 0.78, 0.93]) {
        ctx.beginPath();
        ctx.arc(x, H * y, 15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 왼쪽 가슴 C
    ctx.save();
    ctx.translate(250, H * 0.47);
    glyph(ctx, "C", 125, 0.25);
    ctx.restore();
    // 비스듬한 주머니
    for (const [x, s] of [[330, 1], [W - 330, -1]]) {
      ctx.save();
      ctx.translate(x, H * 0.68);
      ctx.rotate(-0.42 * s);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-13, -72, 26, 144);
      ctx.fillStyle = NAVY;
      ctx.fillRect(-2, -66, 4, 132);
      ctx.restore();
    }
    // 등판: 둥글게 배열한 CATHOLIC, UNIV., Since 1855
    const cx = W / 2;
    const word = "CATHOLIC";
    const R = 330;
    const size = 88;
    word.split("").forEach((ch, i) => {
      const a = ((i - (word.length - 1) / 2) * 0.305) as number;
      ctx.save();
      ctx.translate(cx + Math.sin(a) * R, H * 0.36 + R - Math.cos(a) * R);
      ctx.rotate(a);
      glyph(ctx, ch, size);
      ctx.restore();
    });
    const second = ["U", "N", "I", "V", "."];
    const pos = [-148, -46, 40, 124, 196];
    second.forEach((ch, i) => {
      ctx.save();
      ctx.translate(cx + pos[i], H * 0.64);
      glyph(ctx, ch, 84);
      ctx.restore();
    });
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "italic 600 46px 'Segoe Script', 'Snell Roundhand', 'Brush Script MT', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Since 1855", cx, H * 0.75);
  });
}

function ribTexture() {
  return canvasTexture(64, 64, (ctx) => stripes(ctx, 0, 64, 64));
}

// 팔: 어깨가 원점, 아래로 늘어진 모양
function buildArm(side: 1 | -1, sleeve: THREE.Material, cuff: THREE.Material | null) {
  const arm = new THREE.Group();
  arm.position.set(side * 0.44, 1.7, 0);
  const tilt = new THREE.Group();
  tilt.rotation.z = side * 0.3;
  arm.add(tilt);
  add(tilt, new THREE.SphereGeometry(0.15, 10, 8), sleeve);
  add(tilt, new THREE.CylinderGeometry(0.15, 0.125, 0.6, 10), sleeve, 0, -0.3, 0);
  if (cuff) add(tilt, new THREE.CylinderGeometry(0.128, 0.118, 0.13, 12), cuff, 0, -0.63, 0);
  add(tilt, new THREE.IcosahedronGeometry(0.115, 1), mat(SKIN), 0, cuff ? -0.75 : -0.66, 0);
  return arm;
}

function buildHead(body: THREE.Group, hairColor: string) {
  add(body, new THREE.IcosahedronGeometry(0.48, 1), mat(SKIN), 0, 2.2, 0);
  const cap = add(
    body,
    new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(hairColor),
    0,
    2.28,
    0,
  );
  cap.rotation.x = -0.25;
  const eye = new THREE.MeshBasicMaterial({ color: "#2A2230" });
  for (const x of [-0.16, 0.16]) add(body, new THREE.SphereGeometry(0.06, 6, 4), eye, x, 2.2, 0.44);
}

// 뒷머리: 머리 뒤쪽을 감싸는 껍질
function backHair(body: THREE.Group, color: string, bottom: number) {
  const top = 2.36;
  const h = top - bottom;
  const m = mat(color, { side: THREE.DoubleSide });
  const start = Math.PI * 0.4;
  add(body, new THREE.CylinderGeometry(0.5, 0.47, h, 12, 1, true, start, Math.PI * 1.2), m, 0, bottom + h / 2, -0.02);
  const tip = add(body, new THREE.SphereGeometry(0.47, 12, 5, Math.PI * 0.9, Math.PI * 1.2, Math.PI / 2, Math.PI / 2), m, 0, bottom, -0.02);
  tip.scale.y = 0.25;
}

function buildWheelchair(group: THREE.Group) {
  const wheels: THREE.Group[] = [];
  const dark = mat("#262A31");
  const metal = mat("#AEB6BF", { metalness: 0.3, roughness: 0.5 });
  const cloth = mat("#39414D");
  const rod = (a: [number, number, number], b: [number, number, number], r: number, m: THREE.Material) => {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, 6);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    add(group, g, m, ...a);
  };
  add(group, new THREE.BoxGeometry(1.06, 0.1, 0.95), cloth, 0, 0.58, 0.02);
  add(group, new THREE.BoxGeometry(1.0, 0.42, 0.07), cloth, 0, 0.88, -0.56);
  for (const s of [-1, 1]) {
    const x = s * 0.53;
    rod([x, 0.5, -0.56], [x, 1.22, -0.6], 0.032, metal);
    rod([x, 1.2, -0.58], [x, 1.2, -0.8], 0.04, dark); // 손잡이
    rod([x, 0.52, -0.5], [x, 0.52, 0.55], 0.032, metal);
    rod([x, 0.52, 0.5], [s * 0.42, 0.24, 0.82], 0.03, metal);
    rod([x, 0.52, 0.42], [x, 0.16, 0.46], 0.03, metal);
    add(group, new THREE.BoxGeometry(0.3, 0.04, 0.26), dark, s * 0.2, 0.26, 0.86); // 발판
    // 큰 바퀴와 손으로 미는 테, 바큇살
    const wheel = new THREE.Group();
    wheel.position.set(s * 0.68, 0.52, -0.12);
    const tire = new THREE.TorusGeometry(0.47, 0.05, 8, 24);
    tire.rotateY(Math.PI / 2);
    add(wheel, tire, dark);
    const rim = new THREE.TorusGeometry(0.4, 0.02, 6, 24);
    rim.rotateY(Math.PI / 2);
    add(wheel, rim, metal, s * 0.07, 0, 0);
    const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8);
    hub.rotateZ(Math.PI / 2);
    add(wheel, hub, metal);
    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.BoxGeometry(0.018, 0.9, 0.022);
      spoke.rotateX((k / 6) * Math.PI);
      add(wheel, spoke, metal);
    }
    group.add(wheel);
    wheels.push(wheel);
    // 앞 작은 바퀴
    const caster = new THREE.Group();
    caster.position.set(x, 0.13, 0.48);
    const small = new THREE.TorusGeometry(0.095, 0.035, 6, 14);
    small.rotateY(Math.PI / 2);
    add(caster, small, dark);
    group.add(caster);
    wheels.push(caster);
  }
  return wheels;
}

export function buildCharacter(id: CharacterId, jacket: boolean): Rig {
  const info = CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const cloth = mat(info.color);
  add(body, new THREE.CylinderGeometry(0.42, 0.55, 1.2, 8), cloth, 0, 1.25, 0);

  if (id === "short") buildHead(body, "#3B2A22");
  else if (id === "long") {
    buildHead(body, "#6A3B22");
    backHair(body, "#6A3B22", jacket ? 1.82 : 1.62); // 학잠을 입으면 등판 글자가 보이게 조금 올려요
    for (const s of [-1, 1]) {
      // 얼굴 옆으로 내려온 머리카락
      const lock = add(body, new THREE.CapsuleGeometry(0.085, 0.55, 3, 8), mat("#6A3B22"), s * 0.45, 1.98, 0.14);
      lock.rotation.z = s * -0.04;
    }
  } else {
    buildHead(body, "#2C2A33");
    backHair(body, "#2C2A33", 1.95);
  }

  const arms: THREE.Group[] = [];
  if (jacket) {
    const rib = ribTexture();
    const ribMat = new THREE.MeshStandardMaterial({ map: rib, roughness: 0.9 });
    const shell = new THREE.CylinderGeometry(0.462, 0.56, 0.88, 28, 1, true);
    add(body, shell, new THREE.MeshStandardMaterial({ map: jacketBody(), roughness: 0.85, side: THREE.DoubleSide }), 0, 1.42, 0);
    add(body, new THREE.CylinderGeometry(0.44, 0.46, 0.15, 24, 1, true), new THREE.MeshStandardMaterial({ map: rib, roughness: 0.9, side: THREE.DoubleSide }), 0, 1.9, 0);
    const white = new THREE.MeshStandardMaterial({ color: "#FAFAF8", roughness: 0.8, emissive: "#FFFFFF", emissiveIntensity: 0.12 });
    for (const s of [1, -1] as const) arms.push(buildArm(s, white, ribMat));
  } else if (id === "wheel") {
    for (const s of [1, -1] as const) arms.push(buildArm(s, cloth, null));
  }
  for (const a of arms) body.add(a);

  // 가방은 학잠 등판 글자를 가리지 않게 학잠을 벗었을 때만 메요
  if (id !== "wheel" && !jacket) add(body, new THREE.BoxGeometry(0.72, 0.8, 0.36), mat("#E8846B"), 0, 1.35, -0.5);

  const legs: THREE.Group[] = [];
  const shins: THREE.Group[] = [];
  const pants = mat("#2E3A55");
  for (const x of [-0.2, 0.2]) {
    const leg = new THREE.Group();
    add(leg, new THREE.BoxGeometry(0.26, 0.37, 0.28), pants, 0, -0.175, 0);
    const shin = new THREE.Group();
    shin.position.y = -0.35;
    add(shin, new THREE.BoxGeometry(0.25, 0.35, 0.27), pants, 0, -0.175, 0);
    leg.add(shin);
    leg.position.set(x, 0.7, 0);
    group.add(leg);
    legs.push(leg);
    shins.push(shin);
  }

  let wheels: THREE.Group[] = [];
  if (id === "wheel") {
    wheels = buildWheelchair(group);
    legs.forEach((leg, i) => {
      leg.rotation.x = -1.5;
      leg.position.z = 0.42;
      leg.position.y = 0.76;
      shins[i].rotation.x = 1.42;
    });
    for (const a of arms) a.rotation.x = -0.45;
  }
  group.traverse((o) => (o.castShadow = true));
  return { group, body, legs, shins, arms, wheels };
}

export function disposeRig(rig: Rig) {
  rig.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const m = o.material as THREE.MeshStandardMaterial;
    m.map?.dispose();
    m.dispose();
  });
}

// 고르기 창에 보여 줄 캐릭터 그림. 잠깐 쓰는 작은 화면에 한 번씩 그려 그림으로 돌려줘요.
export function renderPortraits(jacket: boolean): Record<CharacterId, string> {
  const out = {} as Record<CharacterId, string>;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(240, 280, false);
  const camera = new THREE.PerspectiveCamera(30, 240 / 280, 0.1, 30);
  camera.position.set(1.9, 2.5, 6.2);
  camera.lookAt(0, 1.32, 0);
  for (const c of CHARACTERS) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight("#ffffff", "#D8E6D2", 2));
    const sun = new THREE.DirectionalLight("#FFF4E0", 2.2);
    sun.position.set(3, 5, 5);
    scene.add(sun);
    const rig = buildCharacter(c.id, jacket);
    scene.add(rig.group);
    renderer.render(scene, camera);
    out[c.id] = renderer.domElement.toDataURL("image/png");
    disposeRig(rig);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
