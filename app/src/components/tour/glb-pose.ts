// 뼈대가 든 캐릭터 .glb를 앉히고 눕혀요. 따로 만든 애니메이션 없이 뼈를 직접 접어요.
// Meshy가 붙이는 뼈 이름(LeftUpLeg, RightForeArm …)을 써요. 하나라도 없으면 null을 돌려줘요.
import * as THREE from "three";

export type PoseName = "sit" | "lie" | "ride"; // ride: 휠체어에 탄 자세

type V3 = [number, number, number];
const SIDES = [[1, "Left"], [-1, "Right"]] as const;
const NEED = SIDES.flatMap(([, n]) => ["Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot"].map((b) => n + b));

/** 두 손을 손잡이(holds: root의 부모 기준 왼쪽·오른쪽 자리)로 뻗는 함수. 걷기 동작을 틀고 난 뒤에 매번 불러요. 뼈 이름이 다르면 null */
export function buildReach(root: THREE.Object3D, holds: [V3, V3]): (() => void) | null {
  const limbs = SIDES.map(([, n]) => ["Arm", "ForeArm", "Hand"].map((b) => root.getObjectByName(n + b)));
  if (limbs.some((l) => l.some((b) => !b?.parent))) return null;
  const [from, to, goal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [turn, parent, own] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  return () => {
    root.updateWorldMatrix(true, true);
    limbs.forEach((l, i) => {
      const [arm, fore, hand] = l as THREE.Object3D[];
      // 위팔을 먼저, 그다음 아래팔을 손잡이 쪽으로 돌려요
      for (const [bone, end] of [[arm, fore], [fore, hand]]) {
        goal.set(...holds[i]).applyMatrix4(root.parent!.matrixWorld);
        bone.getWorldPosition(from);
        end.getWorldPosition(to);
        turn.setFromUnitVectors(to.sub(from).normalize(), goal.sub(from).normalize());
        bone.parent!.getWorldQuaternion(parent);
        bone.getWorldQuaternion(own);
        bone.quaternion.copy(parent.invert().multiply(turn.multiply(own)));
        bone.updateWorldMatrix(false, true);
      }
    });
  };
}

/** root: 앞이 +z, 위가 +y인 모델. 돌려받은 함수에 null을 넣으면 처음 자세로 돌아가요 */
export function buildPoser(root: THREE.Object3D): ((name: PoseName | null) => void) | null {
  const bones = new Map<string, THREE.Object3D>();
  root.traverse((o) => {
    if (o instanceof THREE.Bone) bones.set(o.name, o);
  });
  if (NEED.some((n) => !bones.has(n))) return null;
  const bone = (n: string) => bones.get(n)!;

  // 모델 기준 방향으로 다뤄서, 캐릭터가 어디를 보고 있든 같은 자세가 나와요
  const frame = new THREE.Quaternion();
  const turnOf = (o: THREE.Object3D) => frame.clone().invert().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
  const setTurn = (o: THREE.Object3D, q: THREE.Quaternion) => {
    o.quaternion.copy(turnOf(o.parent!).invert().multiply(q));
    o.updateWorldMatrix(false, true);
  };
  const refresh = () => {
    root.updateWorldMatrix(true, true);
    root.getWorldQuaternion(frame);
  };
  const aim = (from: string, to: string, dir: V3) => {
    const a = bone(from);
    const now = bone(to).getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3()));
    now.applyQuaternion(frame.clone().invert()).normalize();
    setTurn(a, new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(...dir).normalize()).multiply(turnOf(a)));
  };
  // 다리가 짧고 옷이 길어서, 무릎이 옷자락에 묻히지 않게 엉덩이 관절을 앞으로 빼요(키에 대한 비율)
  const slide = (n: string, up: number, front: number) => {
    const o = bone(n);
    const tall = height * root.getWorldScale(new THREE.Vector3()).y;
    const p = o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, up * tall, front * tall).applyQuaternion(frame));
    o.position.copy(o.parent!.worldToLocal(p));
    o.updateWorldMatrix(false, true);
  };

  refresh();
  const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y / root.getWorldScale(new THREE.Vector3()).y;
  const start = [...bones.values()].map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
  const hands = SIDES.map(([, n]) => turnOf(bone(`${n}Hand`)).invert());
  const feet = SIDES.map(([, n]) => turnOf(bone(`${n}Foot`)));

  const arms = (upper: V3, fore: V3) => {
    for (const [s, n] of SIDES) {
      aim(`${n}Arm`, `${n}ForeArm`, [s * upper[0], upper[1], upper[2]]);
      aim(`${n}ForeArm`, `${n}Hand`, [s * fore[0], fore[1], fore[2]]);
    }
  };
  // 손등이 위(누우면 앞)를 보게 아래팔과 손을 나눠 돌려요. 처음 자세에서 엄지는 앞(+z)을 봐요
  const palmsDown = () =>
    SIDES.forEach(([s, n], i) => {
      const [elbow, wrist] = [`${n}ForeArm`, `${n}Hand`].map((b) => bone(b).getWorldPosition(new THREE.Vector3()));
      const axis = wrist.sub(elbow).applyQuaternion(frame.clone().invert()).normalize();
      const thumb = new THREE.Vector3(0, 0, 1).applyQuaternion(turnOf(bone(`${n}Hand`)).multiply(hands[i])).projectOnPlane(axis);
      const want = new THREE.Vector3(-s, 0, 0).projectOnPlane(axis);
      const angle = Math.atan2(axis.dot(thumb.clone().cross(want)), thumb.dot(want));
      const roll = (b: string, share: number) => setTurn(bone(b), new THREE.Quaternion().setFromAxisAngle(axis, angle * share).multiply(turnOf(bone(b))));
      roll(`${n}ForeArm`, 0.3); // 팔꿈치가 꼬이지 않게 손에서 더 많이 돌려요
      roll(`${n}Hand`, 0.7);
    });
  const legs = (thigh: V3, shin: V3, toe: number) =>
    SIDES.forEach(([s, n], i) => {
      aim(`${n}UpLeg`, `${n}Leg`, [s * thigh[0], thigh[1], thigh[2]]);
      aim(`${n}Leg`, `${n}Foot`, [s * shin[0], shin[1], shin[2]]);
      setTurn(bone(`${n}Foot`), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), toe).multiply(feet[i]));
    });

  return (name) => {
    for (const { o, p, q, s } of start) {
      o.position.copy(p);
      o.quaternion.copy(q);
      o.scale.copy(s);
    }
    refresh();
    if (name === "sit") {
      for (const [, n] of SIDES) slide(`${n}UpLeg`, -0.02, 0.21);
      legs([0.1, 0.1, 1], [0, -1, 0.03], 0);
      arms([0.42, -1, 0.3], [-0.1, -0.5, 0.9]);
    } else if (name === "ride") {
      for (const [, n] of SIDES) slide(`${n}UpLeg`, -0.05, 0.19);
      legs([0.1, -0.7, 1], [0, -1, 0.3], -0.2);
      arms([0.5, -1, 0.15], [0.1, -0.62, 0.85]); // 손이 팔걸이에 와요
    } else if (name === "lie") {
      arms([0.45, -1, 0.05], [0.12, -1, 0.1]);
    }
    if (name) palmsDown();
  };
}
