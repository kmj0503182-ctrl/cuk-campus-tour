// 지혜의길 남쪽: 첨단학과클러스터 앞 돋운 주차장, 학생미래인재관 2층 쪽문으로 내려가는 길, 그 둘레 숲.
// 2026-09-21 시설조사 사진(3-1-1)과 2026-12-23 현장 사진(3994~3997), 사용자가 화면에 표시한 자리(2026-12-30). 치수는 어림이에요.
type Pt = [number, number];

// 주차장은 둘레 땅보다 1m쯤 높아요. 캠퍼스맵의 노란 네모 자리예요
export const LOT = { x: [-7.4, -0.2] as Pt, z: [-31.75, -27.2] as Pt, y: 12.53 };
// 지혜의길에서 주차장으로 오르는 짧고 가파른 찻길
export const LOT_DRIVE = { x: [-0.2, 4.3] as Pt, z: [-30, -28.7] as Pt };
// 바깥 계단을 올라와 문까지 벽을 따라 걷는 길
export const LOT_WALK = { x: [-1.75, 4.05] as Pt, z: [-28.6, -27.1] as Pt };

export function lotDriveY(x: number, ground: (x: number, z: number) => number, z: number) {
  const [top, foot] = LOT_DRIVE.x;
  const k = Math.max(0, Math.min(1, (x - top) / (foot - top)));
  return Math.max(ground(x, z) + 0.02, LOT.y * (1 - k) + (ground(foot, z) + 0.02) * k);
}

const within = (r: { x: Pt; z: Pt }, x: number, z: number) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1];
// 급경사는 찻길과 쪽문 길이고 주차장 위는 평평해요. 모두 아니면 null (바닥 그림이 늦게 와도 안내가 빠지지 않아요)
export function lotSteep(x: number, z: number): boolean | null {
  if (within(LOT_DRIVE, x, z)) return true;
  const [a, b] = SIDE_PATH;
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dz);
  const t = ((x - a[0]) * dx + (z - a[1]) * dz) / len;
  if (t >= 0 && t <= len && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / len <= 0.88) return true;
  return within(LOT, x, z) || within(LOT_WALK, x, z) ? false : null;
}

// 횡단보도에서 쪽문으로 내려가는 보도블록 길의 중심선 (캠퍼스맵의 노란 길)
export const SIDE_PATH: [Pt, Pt] = [[25, -25.7], [19.95, -15.7]];
export const SIDE_DOOR_Y = 11.1;

// 길은 횡단보도에서 문까지 고르게 내려가요. 동쪽 땅이 더 낮아 그쪽에 난간이 있어요
export function sidePathY(x: number, z: number, ground: (x: number, z: number) => number) {
  const [a, b] = SIDE_PATH;
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  const top = ground(a[0], a[1]) + 0.02;
  return Math.max(ground(x, z) + 0.02, top + (SIDE_DOOR_Y - top) * k);
}

// 낙엽이 깔린 숲 바닥: 길 서쪽(건물과 지혜의길 사이)과 동쪽. 자동 길찾기는 서쪽 숲을 지나지 않아요
export const GROVE_FLOOR: Pt[][] = [
  [[6.75, -25.4], [23.9, -25.4], [19.1, -16.2], [18.7, -15.35], [17.7, -14.6], [12.5, -14.75], [6.75, -20.6]],
  [[26.4, -24.8], [29, -24.8], [27.4, -17], [24, -15.4], [21.6, -15.4]],
];
// 소나무·전나무 (x, z, 크기)
export const GROVE_PINES: [number, number, number][] = [
  [8.3, -23.9, 1.05], [11.6, -24.1, 1.15], [15.2, -23.7, 1], [18.6, -24.2, 1.1], [9.9, -20.9, 0.95], [13.4, -21.6, 1.2], [17, -21.3, 1.05], [19.9, -21.9, 0.95],
  [12.1, -17.9, 1], [15.9, -18.6, 1.15], [18.2, -18.9, 0.9], [24.6, -21.3, 1.05], [24, -17.3, 1.15],
  [-6.8, -32.7, 1], [-4.9, -32.9, 1.15], [-3, -32.7, 1.05], [-1.2, -32.9, 1.1],
];
// 잎이 지는 나무
export const GROVE_TREES: [number, number, number][] = [
  [9.9, -23.1, 0.85], [13.4, -23.8, 0.95], [17, -23.5, 0.9], [20.6, -23.6, 0.85], [8.1, -22, 0.8], [11.7, -19.9, 0.9], [15.3, -20.4, 0.95], [18.6, -20.4, 0.85],
  [13.9, -18.1, 0.85], [17.1, -16.9, 0.8], [26, -19.4, 0.9], [22.7, -18.9, 0.8],
];
