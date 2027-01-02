// 학교 캠퍼스맵(장애인용 2026-11-30판) 그림과, 그 위에서 건물 번호가 놓인 자리.
// 좌표는 1755×988 기준이에요. campus-geo.json의 map(origin·pxPerUnit)과 같은 기준이라 그림을 바꿀 때 함께 맞춰야 해요.
export const CAMPUS_MAP = { href: "/assets/campus-map-full.webp", width: 1755, height: 988, origin: [760, 520], pxPerUnit: 5.30885 };
// 지도 창에는 로고와 글자 범례를 뺀 이 부분만 크게 보여 줘요
export const MAP_VIEW = { x: 285, y: 45, w: 1045, h: 912 };

export const MAP_PINS: Record<string, [number, number]> = {
  gate: [544, 867],
  changup: [514, 817],
  kimsuhwan: [449, 707],
  convention: [564, 728],
  andrea: [619, 622],
  maria: [693, 653],
  nichols: [637, 554],
  bambino: [654, 493],
  dasol: [632, 414],
  virtus: [603, 490],
  sophie: [798, 437],
  cluster: [745, 398],
  michael: [834, 276],
  "michael-lab": [763, 284],
  library: [927, 281],
  seongsim: [1107, 122],
  pharmacy: [963, 152],
  concert: [1169, 291],
  paul: [526, 411],
  intl: [542, 339],
  church: [409, 584],
};

// 한눈에 볼 때는 번호끼리 겹치지 않게 살짝 벌려요(가운데가 69 넘게 떨어져야 390px 휴대폰에서 안 겹쳐요). 크게 보면 제자리예요
const NUDGE: Record<string, [number, number]> = {
  changup: [-2, -14],
  andrea: [-13, 4],
  nichols: [-7, 6],
  bambino: [8, 2],
  virtus: [-10, -4],
  sophie: [14, 9],
};
export function pinAt(id: string, zoomed: boolean): [number, number] {
  const [x, y] = MAP_PINS[id];
  const [dx, dy] = (!zoomed && NUDGE[id]) || [0, 0];
  return [x + dx, y + dy];
}
