// Meshy의 걷기 동작은 느긋해서 앱의 이동 속도로 그대로 틀면 미끄러져 보여요. 빠를수록 발을 빨리 구르고 보폭을 키워요.
import * as THREE from "three";

const LIMBS = [["LeftUpLeg", 1], ["RightUpLeg", 1], ["LeftArm", 0.6], ["RightArm", 0.6]] as const;

export type Gait = {
  rate: (speed: number) => number; // 걷기 동작을 몇 배로 틀지. speed는 1초에 가는 거리(키의 몇 배)
  before: () => void; // mixer.update 앞: 지난번에 더한 만큼을 되돌려요
  after: (speed: number, weight: number) => void; // mixer.update 뒤: 팔다리를 더 크게 흔들어요
};

/** 처음 자세일 때 불러야 해요. 뼈 이름이나 걷기 동작이 다르면 null */
export function buildGait(root: THREE.Object3D, clip: THREE.AnimationClip): Gait | null {
  root.updateWorldMatrix(true, true);
  const front = root.getWorldQuaternion(new THREE.Quaternion());
  const limbs = LIMBS.flatMap(([name, share]) => {
    const bone = root.getObjectByName(name);
    const track = clip.tracks.find((t) => t.name === `${name}.quaternion`);
    if (!bone?.parent || !track) return [];
    // 앞뒤로 흔들리는 축(모델의 x축)을 부모 뼈 기준으로 바꿔요
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(front).applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    const still = bone.quaternion.clone().invert();
    const d = new THREE.Quaternion();
    const swing = (q: THREE.Quaternion) => {
      d.copy(q).multiply(still);
      const a = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
      return Math.atan2(Math.sin(a), Math.cos(a));
    };
    const list: number[] = [];
    for (let i = 0; i < track.values.length; i += 4) list.push(swing(new THREE.Quaternion().fromArray(track.values, i)));
    const mid = (Math.max(...list) + Math.min(...list)) / 2;
    return [{ bone, axis, share, swing, list, mid, saved: null as THREE.Quaternion | null }];
  });
  if (limbs.length < LIMBS.length) return null;

  // 동작 하나에 걸음이 여러 번 들어 있어서, 다리가 앞으로 나가는 횟수를 세요
  const { list, mid } = limbs[0];
  const slack = (Math.max(...list) - mid) * 0.3;
  let turns = 0;
  let ahead = list[0] > mid;
  for (const a of list) {
    if (!ahead && a > mid + slack) turns++;
    if (a > mid + slack) ahead = true;
    else if (a < mid - slack) ahead = false;
  }
  const cycle = clip.duration / Math.max(1, turns);
  const extra = new THREE.Quaternion();

  // 발끝이 앞뒤로 오가는 폭을 재서, 원래 빠르기로 틀 때 땅을 미는 속도(1초에 키의 몇 배)를 구해요
  const toe = root.getObjectByName("LeftToeBase") ?? root.getObjectByName("LeftFoot");
  if (!toe) return null;
  const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y;
  const probe = new THREE.AnimationMixer(root);
  probe.clipAction(clip).play();
  const back = front.clone().invert();
  let [near, far] = [Infinity, -Infinity];
  for (let i = 0; i < 48; i++) {
    probe.setTime((clip.duration * i) / 48);
    root.updateWorldMatrix(true, true);
    const z = toe.getWorldPosition(new THREE.Vector3()).applyQuaternion(back).z;
    near = Math.min(near, z);
    far = Math.max(far, z);
  }
  probe.stopAllAction();
  probe.uncacheRoot(root);
  const ground = (2 * (far - near)) / height / cycle;
  if (!(ground > 0)) return null;
  // 빠를수록 팔다리를 더 크게 흔들어요. 0.8이면 보폭이 1.5배쯤 돼요
  const swell = (speed: number) => Math.min(0.8, speed * 0.4);

  return {
    rate: (speed) => Math.max(0.8, Math.min(3.4, speed / (ground * (1 + 0.63 * swell(speed))))),
    before: () => {
      for (const l of limbs) {
        if (l.saved) l.bone.quaternion.copy(l.saved);
        l.saved = null;
      }
    },
    after: (speed, weight) => {
      const grow = swell(speed) * weight;
      if (grow < 0.001) return;
      for (const l of limbs) {
        l.saved = l.bone.quaternion.clone();
        l.bone.quaternion.premultiply(extra.setFromAxisAngle(l.axis, (l.swing(l.saved) - l.mid) * grow * l.share));
      }
    },
  };
}
