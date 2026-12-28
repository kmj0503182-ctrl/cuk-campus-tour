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
  // doors·guessed: 벽 방향 좌표로 비우는 구간. look: glass 유리벽, books 책장(shelfSide 쪽 면에 책이 보임)
  walls: { from: Px; to: Px; doors?: [number, number][]; guessed?: [number, number][]; look?: "glass" | "books"; shelfSide?: 1 | -1 }[];
  blocks: { area: [number, number, number, number]; height: number; color: string }[]; // 기둥, 안내데스크, 게이트 기둥처럼 네모난 것
  narrow: [number, number, number, number][]; // 휠체어로는 지나지 않는 좁은 게이트
  rooms: IndoorRoom[];
  spots: { kind: "lift" | "toilet" | "exit" | "aed" | "gate"; at: Px; name: string; facing?: 1 | -1 }[]; // facing: 엘리베이터 문이 보는 쪽(1은 그림 아래쪽)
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
    start: [327, 357],
    exit: [305, 380, 349, 393],
    walls: [
      { from: [4, 4], to: [711, 4] },
      { from: [4, 4], to: [4, 389] },
      { from: [711, 4], to: [711, 389] },
      // 정문: 유리문 두 겹
      { from: [4, 389], to: [241, 389] },
      { from: [241, 389], to: [413, 389], doors: [[305, 349]], look: "glass" },
      { from: [413, 389], to: [711, 389] },
      { from: [272, 369], to: [416, 369], doors: [[305, 349]], look: "glass" },
      // 출입 게이트 옆 유리 칸막이
      { from: [272, 335], to: [272, 389], look: "glass" },
      { from: [416, 335], to: [416, 389], look: "glass" },
      { from: [350, 335], to: [416, 335], look: "glass" },
      { from: [4, 118], to: [191, 118], doors: [[109, 140]] },
      { from: [191, 118], to: [524, 118], doors: [[429, 460]], look: "glass" },
      { from: [524, 118], to: [711, 118] },
      { from: [539, 4], to: [539, 118] },
      { from: [191, 118], to: [191, 273], look: "books", shelfSide: 1 },
      { from: [524, 118], to: [524, 273], guessed: [[166, 190]], look: "books", shelfSide: -1 },
      // 메인로비와 메인스퀘어 사이는 벽 없이 트여 있어요
      { from: [4, 273], to: [191, 273], guessed: [[128, 162]] },
      { from: [524, 273], to: [711, 273], guessed: [[530, 564]] },
      { from: [569, 273], to: [569, 389] },
      { from: [68, 118], to: [68, 168] },
      { from: [4, 168], to: [107, 168] },
      { from: [107, 168], to: [107, 273], guessed: [[204, 236]] },
      { from: [647, 118], to: [647, 165] },
      { from: [647, 165], to: [711, 165] },
    ],
    rooms: [
      { id: "lobby", name: "메인로비", area: [4, 273, 569, 389], labelAt: [345, 300], goTo: [330, 302], note: "출입 게이트를 지나면 나와요. 좌석 발권 없이 쓸 수 있어요. 24시간 이용할 수 있고 편하게 대화해도 돼요." },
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
      { kind: "aed", at: [291, 354], name: "안내데스크 · AED" },
      { kind: "gate", at: [336, 335], name: "넓은 게이트" },
      { kind: "exit", at: [155, 193], name: "비상구" },
      { kind: "lift", at: [155, 252], facing: -1, name: "엘리베이터" },
      { kind: "lift", at: [594, 130], facing: 1, name: "엘리베이터" },
      { kind: "exit", at: [594, 193], name: "비상구" },
      { kind: "toilet", at: [668, 193], name: "여자 화장실" },
      { kind: "toilet", at: [668, 246], name: "남자 화장실" },
    ],
    blocks: [
      { area: [250, 266, 265, 281], height: 1.9, color: "#D9C6A5" }, // 대리석 기둥
      { area: [415, 266, 430, 281], height: 1.9, color: "#D9C6A5" },
      { area: [419, 284, 426, 291], height: 1.1, color: "#E6DCC8" }, // 흉상 받침
      { area: [420.5, 285.5, 424.5, 289.5], height: 1.65, color: "#6B4A2E" }, // 흉상
      { area: [273, 343, 281, 366], height: 1.05, color: "#F6F3EC" }, // 안내데스크
      ...[274, 290, 306, 322].map((x) => ({ area: [x - 1.7, 326, x + 1.7, 345] as [number, number, number, number], height: 1, color: "#AEB6BE" })), // 출입 게이트
      { area: [370, 322, 381, 330], height: 1.7, color: "#3A3F47" }, // 안내 화면
    ],
    narrow: [[274, 326, 322, 345]],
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
    caveat: "층별 배치도와 2026년 9월 현장 사진을 보고 만들었어요. 주황 바닥은 위치를 확인하지 못해 임시로 낸 통로예요. 실제 문 위치, 문턱, 통로 폭은 다를 수 있어요.",
  },
};
