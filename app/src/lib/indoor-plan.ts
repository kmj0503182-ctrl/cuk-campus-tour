// 실내 배치 데이터. 좌표는 원본 배치도 그림의 픽셀이고, 화면에서는 scale(1픽셀 = 몇 m)을 곱해요.
// 배치도에 없는 것은 지어내지 않아요. 걸어 다니려고 임시로 낸 통로는 guessed로 표시해 화면에서도 구분해 보여 줘요.
export type Px = [number, number];

export type IndoorRoom = {
  id: string;
  name: string;
  area: [number, number, number, number]; // x1, y1, x2, y2
  labelAt: Px;
  goTo?: Px; // 바로가기 단추로 걸어갈 자리. 없으면 들어갈 수 없는 방
  note: string;
};

export type IndoorPlan = {
  id: string;
  building: string;
  title: string;
  floorName: string;
  size: Px;
  scale: number;
  start: Px;
  exit: [number, number, number, number]; // 이 안으로 걸어가면 밖으로 나가요
  walls: { from: Px; to: Px; doors?: [number, number][]; guessed?: [number, number][] }[]; // doors·guessed: 벽 방향 좌표로 비우는 구간
  rooms: IndoorRoom[];
  spots: { kind: "lift" | "toilet" | "exit"; at: Px; name: string }[];
  tables: [number, number, number, number][];
  strokes: Px[][]; // 글자 모양 책상의 가운데 선
  chairs: { at: Px; yaw: number }[];
  source: { label: string; href: string };
  caveat: string;
};

const arc = (cx: number, cy: number, r: number, from: number, to: number): Px[] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
const row = (x: number, ys: number[], yaw: number) => ys.map((y) => ({ at: [x, y] as Px, yaw }));

export const INDOOR_PLANS: Record<string, IndoorPlan> = {
  library: {
    id: "library-2f",
    building: "library",
    title: "중앙도서관 2층",
    floorName: "2층 (정문 출입구 층)",
    size: [715, 393],
    scale: 53 / 715, // 건물 윤곽의 가로 길이(약 53m)에 맞춤
    start: [327, 366],
    exit: [241, 379, 413, 393],
    walls: [
      { from: [4, 4], to: [711, 4] },
      { from: [4, 4], to: [4, 389] },
      { from: [711, 4], to: [711, 389] },
      { from: [4, 389], to: [711, 389], doors: [[241, 413]] },
      { from: [4, 118], to: [711, 118], doors: [[109, 140], [429, 460]] },
      { from: [539, 4], to: [539, 118] },
      { from: [191, 118], to: [191, 273] },
      { from: [524, 118], to: [524, 273] },
      { from: [4, 273], to: [711, 273], guessed: [[128, 162], [336, 378], [530, 564]] },
      { from: [569, 273], to: [569, 389] },
      { from: [68, 118], to: [68, 168] },
      { from: [4, 168], to: [107, 168] },
      { from: [107, 168], to: [107, 273], guessed: [[204, 236]] },
      { from: [647, 118], to: [647, 165] },
      { from: [647, 165], to: [711, 165] },
    ],
    rooms: [
      { id: "lobby", name: "메인로비", area: [4, 273, 569, 389], labelAt: [345, 318], goTo: [345, 345], note: "좌석 발권 없이 쓸 수 있어요. 24시간 이용할 수 있고 편하게 대화해도 돼요." },
      { id: "square", name: "메인스퀘어", area: [191, 118, 524, 273], labelAt: [356, 185], goTo: [356, 215], note: "60석이에요. 앱이나 2층 출입구 좌석배정시스템에서 좌석을 발권해요. 24시간 이용할 수 있어요." },
      { id: "reading", name: "제1자유열람실", area: [4, 4, 539, 118], labelAt: [290, 50], goTo: [290, 78], note: "290석이에요. 좌석을 발권해서 쓰고 대화와 통화는 할 수 없어요. 안쪽 책상 배치는 확인 전이라 비워 뒀어요." },
      { id: "lounge", name: "휴게실", area: [4, 168, 107, 273], labelAt: [55, 205], goTo: [60, 225], note: "정문으로 들어와 왼쪽 안에 있어요. 안쪽 가구 배치는 확인 전이라 비워 뒀어요." },
      { id: "west", name: "왼쪽 엘리베이터 앞", area: [68, 118, 191, 273], labelAt: [150, 218], goTo: [150, 215], note: "엘리베이터, 화장실, 비상구가 있어요." },
      { id: "east", name: "오른쪽 엘리베이터 앞", area: [524, 118, 711, 273], labelAt: [600, 225], goTo: [600, 218], note: "엘리베이터, 화장실, 비상구가 있어요." },
      { id: "lumen", name: "루멘홀", area: [539, 4, 711, 118], labelAt: [625, 60], note: "" },
      { id: "media", name: "미디어실", area: [569, 273, 711, 389], labelAt: [640, 330], note: "" },
      { id: "locker", name: "락커룸", area: [647, 118, 711, 165], labelAt: [679, 142], note: "" },
      { id: "cafe", name: "카페", area: [4, 118, 68, 168], labelAt: [36, 145], note: "" },
    ],
    spots: [
      { kind: "toilet", at: [92, 143], name: "여자 화장실" },
      { kind: "toilet", at: [155, 143], name: "남자 화장실" },
      { kind: "exit", at: [155, 193], name: "비상구" },
      { kind: "lift", at: [155, 245], name: "엘리베이터" },
      { kind: "lift", at: [594, 149], name: "엘리베이터" },
      { kind: "exit", at: [594, 193], name: "비상구" },
      { kind: "toilet", at: [668, 193], name: "여자 화장실" },
      { kind: "toilet", at: [668, 246], name: "남자 화장실" },
    ],
    tables: [[224, 136, 246, 252], [287, 136, 309, 252], [403, 135, 425, 252], [465, 135, 487, 252]],
    strokes: [
      arc(140, 327, 22, -45, -315),
      [[174, 302], ...arc(189, 330, 15, 180, 0), [204, 302]],
      [[230, 302], [230, 353]],
      [[262, 302], [237, 327], [262, 352]],
      [[437, 308], [428, 318], [428, 332], [440, 341], [455, 338], [463, 328], [470, 316], [483, 310], [497, 314], [503, 328], [497, 343], [485, 349]],
    ],
    chairs: [
      ...row(211, [150, 191, 232], 1),
      ...row(272, [150, 191, 232], 1),
      ...row(442, [157, 198, 239], -1),
      ...row(504, [157, 198, 239], -1),
      ...row(19, [300, 358], 1),
      ...row(65, [290, 368], -1),
    ],
    source: { label: "중앙도서관 층별 이용안내", href: "https://library.catholic.ac.kr/webcontent/info/57" },
    caveat: "주황 바닥은 배치도에 문이 그려져 있지 않아 임시로 낸 통로예요. 실제 문 위치, 문턱, 복도 폭은 다를 수 있어요.",
  },
};
