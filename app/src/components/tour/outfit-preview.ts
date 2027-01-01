// 과잠 고르기 창에 보여 줄 옷 그림. 옷을 고를 때만 불러와요.
import * as THREE from "three";
import { bands, carve, clamp, curve, merge, mix, shade, sheet, smax, tube, type Box, type Part, type Sdf, type V3, type Weight } from "./character-mesh";
import { OUTFITS, bodyTexture } from "./outfits";
import type { OutfitId } from "../../lib/departments";

const onBody: Weight = () => [0, 0, 0]; // 뼈 없이 가만히 있는 모양

// ---------- 옷 그림에 쓰는 잠바 ----------
const HEM = 0.64; // 밑단 높이
const POW = 2.35; // 원보다 조금 네모난 몸통 단면
const SHAPE = curve([[0.6, 0.44, 0.35], [0.7, 0.457, 0.37], [0.78, 0.477, 0.39], [0.92, 0.475, 0.39], [1.2, 0.44, 0.365], [1.42, 0.39, 0.33], [1.55, 0.33, 0.29], [1.64, 0.26, 0.25], [1.74, 0.215, 0.215]]); // [높이, 반폭, 반깊이]

const torso: Sdf = (x, y, z) => {
  const [w, d] = [SHAPE(y, 1), SHAPE(y, 2)];
  const q = Math.pow(Math.pow(Math.abs(x) / w, POW) + Math.pow(Math.abs(z) / d, POW), 1 / POW);
  return smax(smax((q - 1) * Math.min(w, d) * 0.92, HEM - y, 0.07), y - 1.7, 0.06);
};

/** 몸통 겉면의 점. a는 앞(0)에서 캐릭터 왼쪽(+)으로 도는 각도 */
function onTorso(a: number, y: number): V3 {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const r = 1 / Math.pow(Math.pow(Math.abs(s) / SHAPE(y, 1), POW) + Math.pow(Math.abs(c) / SHAPE(y, 2), POW), 1 / POW);
  return [s * r, y, c * r];
}

// 왼팔 기준
const SLEEVE: [number, number, number, number][] = [[0.3, 1.47, 0, 0.13], [0.42, 1.28, 0.0, 0.148], [0.525, 1.07, 0.01, 0.158], [0.575, 0.98, 0.015, 0.135]];
const WRIST: V3 = [0.606, 0.885, 0.02];
const ARM_DIR: V3 = [0.2, -1, 0.05];

const mirror = (f: Sdf, s: number): Sdf => (s > 0 ? f : (x, y, z) => f(-x, y, z));
const boxFor = (s: number, [lo, hi]: Box): Box => (s > 0 ? [lo, hi] : [[-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]]]);

function buildJacket(outfit: OutfitId): { solid: Part[]; print: Part } {
  const sleeve = tube(SLEEVE);
  const [wx, wy, wz] = WRIST;
  const dir = new THREE.Vector3(...ARM_DIR).normalize();
  const solid: Part[] = [];
  const look = OUTFITS[outfit];
  for (const s of [1, -1]) {
    solid.push(carve(mirror(sleeve, s), boxFor(s, [[0.12, 0.74, -0.24], [0.8, 1.66, 0.42]]), 0.052, look.sleeve, onBody));
    // 소매 시보리
    const r = (t: number) => 0.088 + 0.036 * Math.pow(Math.sin(Math.PI * clamp(t, 0.0, 1)), 0.45);
    solid.push(...bands([s * wx, wy, wz], [s * dir.x, dir.y, dir.z], (t) => [mix(-0.095, 0.045, t), r(t)], look.cuff, onBody, 1, 22));
  }
  // 목 시보리: 앞이 살짝 벌어진 띠
  const collar = look.collar;
  const around = (u: number, t: number) => {
    const gap = mix(look.open[0], look.open[1], Math.min(t * 1.25, 1));
    return mix(gap, Math.PI * 2 - gap, u);
  };
  collar.forEach((c, i) =>
    solid.push(
      sheet(
        36, 1,
        (u, v) => {
          const t = (i + v) / collar.length;
          const a = around(u, t);
          const front = Math.pow(Math.max(0, Math.cos(a)), 3);
          const y = mix(1.565, 1.735, Math.sin(Math.min(t * 1.25, 1) * Math.PI * 0.5)) - front * 0.075 - (t > 0.8 ? (t - 0.8) * 0.2 : 0);
          const r = mix(0.315, 0.225, t) + 0.018 * Math.sin(t * Math.PI);
          return [Math.sin(a) * r * 1.05, y, Math.cos(a) * r];
        },
        (u, v) => {
          const a = around(u, (i + v) / collar.length);
          return [Math.sin(a) * 0.12, 1.55, Math.cos(a) * 0.12];
        },
        () => c,
        onBody,
      ),
    ),
  );
  // 글자가 들어가는 몸판. 밑단은 안으로 둥글게 말아 넣어요.
  const print = sheet(
    52, 22,
    (u, v) => {
      const a = u * Math.PI * 2;
      const y = mix(1.7, HEM, Math.min(v / 0.96, 1));
      const p = onTorso(a, y);
      const roll = clamp((v - 0.93) / 0.07);
      const k = 1 - roll * roll * 0.3;
      return [p[0] * k, y - Math.sin(roll * Math.PI) * 0.012, p[2] * k];
    },
    (_, v) => [0, mix(1.55, HEM + 0.15, v), 0],
    () => "#FFFFFF",
    onBody,
  );
  for (let i = 1; i < print.uv.length; i += 2) print.uv[i] = 1 - print.uv[i];
  // 안쪽을 채워 아래에서 봐도 비어 보이지 않게
  solid.push(carve((x, y, z) => torso(x, y, z) + 0.035, [[-0.52, HEM - 0.05, -0.44], [0.52, 1.8, 0.44]], 0.1, look.lining, onBody));
  return { solid, print };
}

// 제 색으로 살짝 빛나게 해서 그늘진 쪽이 어두워지지 않게 해요
function clay(extra: THREE.MeshStandardMaterialParameters) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...extra });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.27, 0.2, 0.22);",
    );
  };
  return m;
}

// 과잠 고르기 창에 보여 줄 옷 그림: 캐릭터 없이 옷만 앞과 뒤에서 그려요
export function renderOutfit(outfit: OutfitId): { front: string; back: string } {
  const { solid, print } = buildJacket(outfit);
  shade([...solid, print]);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(solid), clay({ roughness: 0.68 })));
  group.add(new THREE.Mesh(merge([print]), clay({ map: bodyTexture(outfit), roughness: 0.78 })));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(480, 420, false);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight("#FFF9F0", 1.7);
  sun.position.set(1.5, 3, 6);
  scene.add(new THREE.HemisphereLight("#ffffff", "#E9E6E2", 2), sun, group);
  const camera = new THREE.PerspectiveCamera(16, 480 / 420, 0.1, 30);
  camera.position.set(0, 1.42, 4.9);
  camera.lookAt(0, 1.19, 0);
  const shot = (yaw: number) => {
    group.rotation.y = yaw;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  };
  const out = { front: shot(0), back: shot(Math.PI) };
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.MeshStandardMaterial).map?.dispose();
    (o.material as THREE.Material).dispose();
  });
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
