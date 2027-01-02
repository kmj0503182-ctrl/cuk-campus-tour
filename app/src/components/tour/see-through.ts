// 건물·나무가 카메라와 캐릭터 사이를 가리면, 가린 것이 캐릭터 둘레에서 유리처럼 은은하게 비쳐 보이게 해요.
// 가린 것을 뺀 장면을 캐릭터 둘레만 먼저 그려 두고, 보통 장면 위에 부드럽게 겹쳐요(가려졌을 때만 한 번 더 그려요).
import * as THREE from "three";
import { FIT } from "./characters";

const MARGIN = 0.35; // 캐릭터 바로 앞뒤의 물건은 자르지 않는 거리(칸)
const CLEAR = 0.9; // 가운데가 비치는 정도(1이면 가린 것이 아예 안 보여요)
const FOOT = 0.3; // 발 높이보다 이만큼 위에 있는 것만 잘라요(바닥은 그대로)
const HEAD = "uniform float uCut;\nuniform vec3 uCutEye;\nuniform vec4 uCutAt;\nuniform float uCutFoot;\nuniform mat4 uCutInv;\nuniform vec2 uCutSize;\n";
const BODY = `
  if (uCut > 0.5) {
    vec4 cutP = uCutInv * vec4(gl_FragCoord.xy / uCutSize * 2.0 - 1.0, gl_FragCoord.z * 2.0 - 1.0, 1.0);
    vec3 cutV = cutP.xyz / cutP.w - uCutEye;
    vec3 cutAxis = uCutAt.xyz - uCutEye;
    float cutLen = length(cutAxis);
    cutAxis /= cutLen;
    float cutT = dot(cutV, cutAxis);
    if (cutT < cutLen - ${MARGIN.toFixed(2)} && cutV.y + uCutEye.y > uCutFoot) {
      if (length(cutV - cutAxis * cutT) < uCutAt.w * 1.1 * cutT / cutLen) discard;
    }
  }
`;

// 삼각형을 바닥 격자 칸에 나눠 담아, 선이 지나가는 칸만 검사해요(휴대폰에서도 가볍게)
const CELL = 4;
export class TriGrid {
  private data: number[] = [];
  private owners: string[] = []; // 삼각형마다 어느 건물 것인지
  private tris = new Float32Array(0);
  private cells = new Map<number, number[]>();
  private stamp = new Int32Array(0);
  private turn = 0;

  add(mesh: THREE.Mesh, owner = "") {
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
        this.owners.push(owner);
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

  // 선이 minY보다 높은 곳에서 무언가에 막히는지. label: 이름표를 볼 때. 보이는 앞면만 치고, skip 건물과 비쳐 보이는(open) 자리는 막지 않아요
  // best를 주면 멈추지 않고 가장 가까운 곳까지의 거리를 담아요
  hit(ray: THREE.Ray, far: number, minY: number, label?: { skip?: string; open: (at: THREE.Vector3) => boolean }, best?: { far: number }) {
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
        if (label?.skip !== undefined && this.owners[id] === label.skip) continue;
        const t = this.tris;
        const i = id * 9;
        a.set(t[i], t[i + 1], t[i + 2]);
        b.set(t[i + 3], t[i + 4], t[i + 5]);
        c.set(t[i + 6], t[i + 7], t[i + 8]);
        if (ray.intersectTriangle(a, b, c, !!label, at) && at.distanceTo(o) < far && at.y > minY && !label?.open(at)) {
          if (!best) return true;
          far = best.far = at.distanceTo(o);
        }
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

// 그림자 줄무늬를 막는 보정(normalBias)은 면의 앞쪽으로 밀어요. 양면으로 그리는 면은 앞뒤가 뒤집혀 만들어지기도 해서,
// 늘 햇빛 쪽으로 밀게 해요. 그림자 행렬의 셋째 줄은 햇빛에서 멀어지는 방향이에요
const PUSH = "shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias";
const SHADOW_TO_SUN = `
  #if defined( DOUBLE_SIDED ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 awayFromSun = vec3( directionalShadowMatrix[ 0 ][ 0 ].z, directionalShadowMatrix[ 0 ][ 1 ].z, directionalShadowMatrix[ 0 ][ 2 ].z );
    float sunSide = dot( inverseTransformDirection( transformedNormal, viewMatrix ), awayFromSun ) > 0.0 ? -1.0 : 1.0;
  #else
    float sunSide = 1.0;
  #endif
  ${THREE.ShaderChunk.shadowmap_vertex.replace(PUSH, `sunSide * ${PUSH}`)}
`;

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
    { cut: { value: 0 }, fade: 0, tris: new TriGrid(), hidden: false },
    { cut: { value: 0 }, fade: 0, tris: new TriGrid(), hidden: false },
  ];
  private fade = { value: 0 };
  private behind: THREE.FramebufferTexture | null = null; // 가린 것을 뺀 그림
  private overlayScene = new THREE.Scene();
  private overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private overlay = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: null }, uFade: this.fade },
      vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFade;
        varying vec2 vUv;
        void main() {
          float r = length(vUv * 2.0 - 1.0);
          gl_FragColor = vec4(texture2D(uMap, vUv).rgb, (1.0 - smoothstep(0.2, 1.0, r)) * uFade * ${CLEAR.toFixed(2)});
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private ray = new THREE.Ray();
  private timer = 0;

  constructor(scene: THREE.Scene, ground: THREE.Mesh, skip: THREE.Object3D[]) {
    this.overlay.frustumCulled = false;
    this.overlayScene.add(this.overlay);
    const seen = new Set<THREE.Material>();
    const walk = (o: THREE.Object3D) => {
      if (skip.includes(o) || o.userData.bench) return;
      if (o instanceof THREE.Mesh) {
        const group = this.groups[o === ground ? 1 : 0];
        // 잘게 나뉜 나무는 따로 준 성긴 모양으로 따져요(null이면 건너뛰어요)
        const shape = o.userData.hitShape as THREE.Mesh | null | undefined;
        if (shape !== null) group.tris.add(shape ?? o);
        for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]) {
          if (seen.has(m)) continue;
          seen.add(m);
          m.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, this.shared, { uCut: group.cut });
            shader.vertexShader = shader.vertexShader.replace("#include <shadowmap_vertex>", SHADOW_TO_SUN);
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

  update(dt: number, camera: THREE.PerspectiveCamera, feet: THREE.Vector3, renderer: THREE.WebGLRenderer, on: boolean, instant: boolean, hold = false) {
    camera.updateMatrixWorld();
    const { uCutEye, uCutAt, uCutFoot, uCutInv, uCutSize } = this.shared;
    const eye = uCutEye.value.copy(camera.position);
    const far = Math.hypot(feet.x - eye.x, feet.y + 0.8 * FIT - eye.y, feet.z - eye.z);
    // 멀리서 봐도 화면에서 너무 작아지지 않게
    uCutAt.value.set(feet.x, feet.y + 0.8 * FIT, feet.z, Math.max(2.8 * FIT, far * 0.12));
    uCutFoot.value = feet.y + FOOT;
    uCutInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    renderer.getDrawingBufferSize(uCutSize.value);

    this.timer -= dt;
    if (this.timer <= 0 && !hold) {
      this.timer = 0.1;
      for (const g of this.groups) g.hidden = on && this.covered(g.tris, eye, feet);
    }
    for (const g of this.groups) {
      const to = on && g.hidden ? 1 : 0;
      g.fade += (to - g.fade) * (instant || !on ? 1 : Math.min(1, dt * 7));
      if (Math.abs(to - g.fade) < 0.01) g.fade = to;
    }
    this.fade.value = Math.max(...this.groups.map((g) => g.fade));
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const at = this.shared.uCutAt.value;
    const mid = new THREE.Vector3(at.x, at.y, at.z).applyMatrix4(camera.matrixWorldInverse);
    const { x: W, y: H } = this.shared.uCutSize.value;
    if (this.fade.value === 0 || mid.z > -camera.near) {
      renderer.render(scene, camera);
      return;
    }
    // 캐릭터 둘레 정사각형(화면 픽셀, 왼쪽 아래 기준)
    const r = ((at.w / -mid.z) * H) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const size = Math.max(2, Math.ceil(r) * 2);
    mid.applyMatrix4(camera.projectionMatrix);
    const x = Math.round(((mid.x + 1) / 2) * W - size / 2);
    const y = Math.round(((mid.y + 1) / 2) * H - size / 2);
    // 1) 가린 것을 뺀 장면을 그 네모만큼만 그려서 옮겨 담아요
    const pr = renderer.getPixelRatio();
    const area = [x / pr, y / pr, size / pr, size / pr] as const;
    for (const g of this.groups) g.cut.value = g.fade > 0 ? 1 : 0;
    camera.setViewOffset(W, H, x, H - y - size, size, size);
    renderer.setViewport(...area);
    renderer.setScissor(...area);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
    if (this.behind?.image.width !== size) {
      this.behind?.dispose();
      this.behind = new THREE.FramebufferTexture(size, size);
      this.overlay.material.uniforms.uMap.value = this.behind;
    }
    renderer.copyFramebufferToTexture(this.behind!, new THREE.Vector2(x, y));
    // 2) 보통 장면 (그림자는 방금 그린 것을 다시 써요)
    for (const g of this.groups) g.cut.value = 0;
    camera.clearViewOffset();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W / pr, H / pr);
    renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    // 3) 둘을 부드럽게 겹쳐요
    renderer.autoClear = false;
    renderer.setViewport(...area);
    renderer.render(this.overlayScene, this.overlayCam);
    renderer.setViewport(0, 0, W / pr, H / pr);
    renderer.autoClear = true;
  }

  dispose() {
    this.behind?.dispose();
    this.overlay.geometry.dispose();
    this.overlay.material.dispose();
  }

  // 그 자리에서 볼 때 가려지는 정도. 캐릭터가 조금이라도 가리면 크게, 둘레 바닥이 가리면 조금씩 더해요(0이면 훤히 보여요). limit에 닿으면 그만 세요
  hiddenFrom(eye: THREE.Vector3, feet: THREE.Vector3, limit = Infinity) {
    const len = Math.hypot(feet.x - eye.x, feet.z - eye.z) || 1;
    const [fx, fz] = [(feet.x - eye.x) / len, (feet.z - eye.z) / len];
    const dir = new THREE.Vector3();
    let sum = 0;
    // [옆, 앞뒤, 높이, 무게]
    for (const [side, ahead, up, cost] of [[0, 0, 1.3, 10], [0, 0, 0.8, 10], [0, 0, 0.35, 10], [-0.3, 0, 0.9, 10], [0.3, 0, 0.9, 10], [-1.6, 0, 0.6, 1], [1.6, 0, 0.6, 1], [0, -1.6, 0.6, 1], [-1.3, -1.3, 0.6, 1], [1.3, -1.3, 0.6, 1]]) {
      dir.set(feet.x + (fx * ahead - fz * side) * FIT - eye.x, feet.y + up * FIT - eye.y, feet.z + (fx * side + fz * ahead) * FIT - eye.z);
      const far = dir.length() - MARGIN;
      this.ray.set(eye, dir.normalize());
      if (this.groups.some((g) => g.tris.hit(this.ray, far, feet.y + FOOT))) sum += cost;
      if (sum >= limit) break;
    }
    return sum;
  }

  // 머리·몸통·다리 일곱 점 가운데 둘 이상 가려졌는지
  private covered(tris: TriGrid, eye: THREE.Vector3, feet: THREE.Vector3) {
    const len = Math.hypot(feet.x - eye.x, feet.z - eye.z) || 1;
    const [sx, sz] = [-(feet.z - eye.z) / len, (feet.x - eye.x) / len];
    let hits = 0;
    for (const [side, up] of [[0, 1.3], [0, 0.8], [0, 0.35], [-0.3, 1.1], [0.3, 1.1], [-0.25, 0.6], [0.25, 0.6]]) {
      const dir = new THREE.Vector3(feet.x + sx * side * FIT - eye.x, feet.y + up * FIT - eye.y, feet.z + sz * side * FIT - eye.z);
      const far = dir.length() - MARGIN;
      this.ray.set(eye, dir.normalize());
      if (tris.hit(this.ray, far, feet.y + FOOT) && ++hits === 2) return true;
    }
    return false;
  }

  // 땅에 닿기까지의 거리(far까지 막히지 않으면 far)
  toGround(ray: THREE.Ray, far: number) {
    const best = { far };
    this.groups[1].tris.hit(ray, far, -Infinity, undefined, best);
    return best.far;
  }

  // 언덕이 이름표를 가리는지
  hill(ray: THREE.Ray, far: number) {
    return this.groups[1].tris.hit(ray, far, -Infinity, { open: (at) => this.hides(at, true) });
  }

  // 비쳐 보이는 곳은 눌러도 뒤에 보이는 것이 눌리게 해요
  hides(p: THREE.Vector3, ground = false) {
    if (this.groups[ground ? 1 : 0].fade < 0.5 || p.y < this.shared.uCutFoot.value) return false;
    const eye = this.shared.uCutEye.value;
    const at = this.shared.uCutAt.value;
    const axis = new THREE.Vector3(at.x, at.y, at.z).sub(eye);
    const len = axis.length();
    axis.divideScalar(len);
    const v = p.clone().sub(eye);
    const t = v.dot(axis);
    return t < len - MARGIN && v.addScaledVector(axis, -t).length() < (at.w * 0.6 * t) / len;
  }
}
