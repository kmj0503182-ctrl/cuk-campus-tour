// 건물·나무가 카메라와 캐릭터 사이를 가리면, 가린 부분에만 캐릭터 둘레로 구멍을 내서 어느 시점에서든 보이게 해요.
import * as THREE from "three";

const MARGIN = 0.35; // 캐릭터 바로 앞뒤의 물건은 자르지 않는 거리(칸)
const FOOT = 0.3; // 발 높이보다 이만큼 위에 있는 것만 잘라요(바닥은 그대로)
const HEAD = "uniform float uCut;\nuniform vec3 uCutEye;\nuniform vec4 uCutAt;\nuniform float uCutFoot;\nuniform mat4 uCutInv;\nuniform vec2 uCutSize;\n";
const BODY = `
  if (uCut > 0.01) {
    vec4 cutP = uCutInv * vec4(gl_FragCoord.xy / uCutSize * 2.0 - 1.0, gl_FragCoord.z * 2.0 - 1.0, 1.0);
    vec3 cutV = cutP.xyz / cutP.w - uCutEye;
    vec3 cutAxis = uCutAt.xyz - uCutEye;
    float cutLen = length(cutAxis);
    cutAxis /= cutLen;
    float cutT = dot(cutV, cutAxis);
    if (cutT < cutLen - ${MARGIN.toFixed(2)} && cutV.y + uCutEye.y > uCutFoot) {
      float cutR = length(cutV - cutAxis * cutT) / max(0.001, uCutAt.w * cutT / cutLen);
      float cutN = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      if ((1.0 - smoothstep(0.72, 1.0, cutR)) * uCut > cutN) discard;
    }
  }
`;

// 삼각형을 바닥 격자 칸에 나눠 담아, 선이 지나가는 칸만 검사해요(휴대폰에서도 가볍게)
const CELL = 4;
class TriGrid {
  private data: number[] = [];
  private tris = new Float32Array(0);
  private cells = new Map<number, number[]>();
  private stamp = new Int32Array(0);
  private turn = 0;

  add(mesh: THREE.Mesh) {
    mesh.updateWorldMatrix(true, false);
    const { index, attributes } = mesh.geometry as THREE.BufferGeometry;
    const pos = attributes.position;
    const n = index ? index.count : pos.count;
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let c = 0; c < copies; c++) {
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(c, m);
        m.premultiply(mesh.matrixWorld);
      } else m.copy(mesh.matrixWorld);
      for (let i = 0; i + 2 < n; i += 3) {
        const id = this.data.length / 9;
        let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
        for (let k = 0; k < 3; k++) {
          v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(m);
          this.data.push(v.x, v.y, v.z);
          x0 = Math.min(x0, v.x);
          x1 = Math.max(x1, v.x);
          z0 = Math.min(z0, v.z);
          z1 = Math.max(z1, v.z);
        }
        if (x1 - x0 > 250) {
          this.data.length -= 9; // 캠퍼스 밖 넓은 녹지 판
          continue;
        }
        for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++)
          for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) {
            const key = (a + 512) * 1024 + b + 512;
            const list = this.cells.get(key);
            if (list) list.push(id);
            else this.cells.set(key, [id]);
          }
      }
    }
  }

  build() {
    this.tris = new Float32Array(this.data);
    this.data = [];
    this.stamp = new Int32Array(this.tris.length / 9);
  }

  // 선이 minY보다 높은 곳에서 무언가에 막히는지
  hit(ray: THREE.Ray, far: number, minY: number) {
    const { origin: o, direction: d } = ray;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const at = new THREE.Vector3();
    this.turn++;
    let last = -1;
    const test = (key: number) => {
      if (key === last) return false;
      last = key;
      for (const id of this.cells.get(key) ?? []) {
        if (this.stamp[id] === this.turn) continue;
        this.stamp[id] = this.turn;
        const t = this.tris;
        const i = id * 9;
        a.set(t[i], t[i + 1], t[i + 2]);
        b.set(t[i + 3], t[i + 4], t[i + 5]);
        c.set(t[i + 6], t[i + 7], t[i + 8]);
        if (ray.intersectTriangle(a, b, c, false, at) && at.distanceTo(o) < far && at.y > minY) return true;
      }
      return false;
    };
    // 칸 경계를 하나씩 넘어가며 훑어요
    let x = Math.floor(o.x / CELL);
    let z = Math.floor(o.z / CELL);
    const [sx, sz] = [d.x < 0 ? -1 : 1, d.z < 0 ? -1 : 1];
    const [dx, dz] = [Math.abs(CELL / (d.x || 1e-9)), Math.abs(CELL / (d.z || 1e-9))];
    let tx = ((x + (sx > 0 ? 1 : 0)) * CELL - o.x) / (d.x || sx * 1e-9);
    let tz = ((z + (sz > 0 ? 1 : 0)) * CELL - o.z) / (d.z || sz * 1e-9);
    for (;;) {
      if (test((x + 512) * 1024 + z + 512)) return true;
      if (Math.min(tx, tz) > far) return false;
      if (tx < tz) {
        x += sx;
        tx += dx;
      } else {
        z += sz;
        tz += dz;
      }
    }
  }
}

export class SeeThrough {
  private shared = {
    uCutEye: { value: new THREE.Vector3() },
    uCutAt: { value: new THREE.Vector4() },
    uCutFoot: { value: 0 },
    uCutInv: { value: new THREE.Matrix4() },
    uCutSize: { value: new THREE.Vector2(1, 1) },
  };
  // 지형은 건물과 따로 판정해요(언덕이 가릴 때만 언덕을 잘라요)
  private groups = [
    { cut: { value: 0 }, tris: new TriGrid(), hidden: false },
    { cut: { value: 0 }, tris: new TriGrid(), hidden: false },
  ];
  private ray = new THREE.Ray();
  private timer = 0;

  constructor(scene: THREE.Scene, ground: THREE.Mesh, skip: THREE.Object3D[]) {
    const seen = new Set<THREE.Material>();
    const walk = (o: THREE.Object3D) => {
      if (skip.includes(o) || o.userData.bench) return;
      if (o instanceof THREE.Mesh) {
        const group = this.groups[o === ground ? 1 : 0];
        group.tris.add(o);
        for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]) {
          if (seen.has(m)) continue;
          seen.add(m);
          m.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.shared, { uCut: group.cut });
            shader.fragmentShader = HEAD + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${BODY}`);
          };
          m.customProgramCacheKey = () => "see-through";
        }
      }
      o.children.forEach(walk);
    };
    walk(scene);
    for (const g of this.groups) g.tris.build();
  }

  update(dt: number, camera: THREE.PerspectiveCamera, feet: THREE.Vector3, renderer: THREE.WebGLRenderer, on: boolean, instant: boolean) {
    camera.updateMatrixWorld();
    const { uCutEye, uCutAt, uCutFoot, uCutInv, uCutSize } = this.shared;
    const eye = uCutEye.value.copy(camera.position);
    const far = Math.hypot(feet.x - eye.x, feet.y + 0.8 - eye.y, feet.z - eye.z);
    // 멀리서 봐도 화면에서 너무 작아지지 않게
    uCutAt.value.set(feet.x, feet.y + 0.8, feet.z, Math.max(1.5, far * 0.065));
    uCutFoot.value = feet.y + FOOT;
    uCutInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    renderer.getDrawingBufferSize(uCutSize.value);

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.1;
      for (const g of this.groups) g.hidden = on && this.covered(g.tris, eye, feet);
    }
    for (const g of this.groups) {
      const to = on && g.hidden ? 1 : 0;
      g.cut.value += (to - g.cut.value) * (instant || !on ? 1 : Math.min(1, dt * 10));
      if (Math.abs(to - g.cut.value) < 0.01) g.cut.value = to;
    }
  }

  // 머리·몸통·다리 일곱 점 가운데 둘 이상 가려졌는지
  private covered(tris: TriGrid, eye: THREE.Vector3, feet: THREE.Vector3) {
    const len = Math.hypot(feet.x - eye.x, feet.z - eye.z) || 1;
    const [sx, sz] = [-(feet.z - eye.z) / len, (feet.x - eye.x) / len];
    let hits = 0;
    for (const [side, up] of [[0, 1.3], [0, 0.8], [0, 0.35], [-0.3, 1.1], [0.3, 1.1], [-0.25, 0.6], [0.25, 0.6]]) {
      const dir = new THREE.Vector3(feet.x + sx * side - eye.x, feet.y + up - eye.y, feet.z + sz * side - eye.z);
      const far = dir.length() - MARGIN;
      this.ray.set(eye, dir.normalize());
      if (tris.hit(this.ray, far, feet.y + FOOT) && ++hits === 2) return true;
    }
    return false;
  }

  // 구멍 난 곳은 눌러도 뒤에 보이는 것이 눌리게 해요
  hides(p: THREE.Vector3, ground = false) {
    if (this.groups[ground ? 1 : 0].cut.value < 0.5 || p.y < this.shared.uCutFoot.value) return false;
    const eye = this.shared.uCutEye.value;
    const at = this.shared.uCutAt.value;
    const axis = new THREE.Vector3(at.x, at.y, at.z).sub(eye);
    const len = axis.length();
    axis.divideScalar(len);
    const v = p.clone().sub(eye);
    const t = v.dot(axis);
    return t < len - MARGIN && v.addScaledVector(axis, -t).length() < (at.w * 0.86 * t) / len;
  }
}
