// 캠퍼스 투어 데이터. 건물 소개와 접근성 정보는 이 배열만 고치면 화면 전체에 반영됩니다.
// 건물 모양과 위치는 campus-geo.json(오픈스트리트맵 건물 윤곽 + 학교 배리어프리 캠퍼스맵)에서 가져옵니다.

// 외벽 창 모양. grid·vertical은 기본 무늬, 나머지는 현장 사진을 보고 그린 무늬(facades.ts)
export type FacadeKind = "grid" | "vertical" | "ribbon" | "ribbonDark" | "paired" | "small" | "frame" | "stone" | "panel" | "plain" | "terracotta" | "dorm" | "curtain";

export type Building = {
  id: string;
  mapNo: string; // 학교 캠퍼스맵 번호
  name: string;
  shortName: string;
  intro: string;
  details: string[];
  access: string[];
  // 층수는 건물 윤곽에서 가장 높은 지면(위쪽 출입구 층 포함) 위로 센 값이에요.
  // 예: 김수환관은 4층 출입구가 높은 쪽 지면에 닿으므로 4~16층 = 13층, 그 아래 1~3층이 floorsBelow.
  floors: number;
  floorsBelow?: number; // 높은 쪽 지면보다 아래에 있는 층 (언덕에 걸친 건물)
  wingFloors?: number; // 별관(wings) 층수(높은 쪽 지면 위). 없으면 floors
  floorHeight?: number; // 층고(m). 없으면 FLOOR_HEIGHT_M
  evenRows?: boolean; // 건물 높이는 그대로 두고, 창 줄을 층수만큼만 벽 전체에 고르게 나눠요(언덕에 걸쳐 벽이 층수보다 긴 건물)
  tower?: number; // 높은 탑 부분 층수(높은 쪽 지면 위). 나머지 부분은 floors
  dome?: boolean;
  bodyFloors?: number; // 윤곽 전체를 올리는 층수(탑이 따로 있을 때). 없으면 floors
  // 윤곽 위로 더 높이 솟은 부분. floors는 건물의 가장 높은 지면 기준 층수
  blocks?: { poly: [number, number][]; floors: number; facade: FacadeKind; wall: string; roof: string }[];
  facade?: FacadeKind; // 창 모양. 없으면 grid(층마다 네모 창)
  brick?: boolean; // 벽돌 외벽(옅은 줄눈 무늬)
  roofPanels?: boolean; // 지붕 위 태양광 패널
  court?: [number, number][]; // 하늘이 뚫린 중정 윤곽(월드 좌표). 지붕과 몸체를 뚫어요
  roofTop?: string; // 지붕 면 색(없으면 roof). roof는 지붕 끝선 색으로도 써요
  unconfirmed?: string; // 층수가 현장 확인 전이면 그 이유. 화면에는 "층수 미확정"만 보여요
  homepage?: { label: string; href: string }; // 공식 홈페이지
  heightNote?: string; // 층수 안내에 덧붙일 메모
  baseAt?: [number, number]; // 층수를 세기 시작하는 지면 위치(월드 좌표). 없으면 건물 둘레에서 가장 높은 지면
  front?: [number, number]; // 건물 바로가기로 도착하는 출입구 앞(월드 좌표). 없으면 자동 계산
  wall: string;
  roof: string;
};

// 투어 기본 층고. 성당·도서관·콘서트홀처럼 천장이 높은 건물은 현장 확인 후 floorHeight로 따로 맞춰요.
export const FLOOR_HEIGHT_M = 3.7;

// 화면에 보여 줄 총 층수 문장
export function floorText(b: Building): string {
  if (!b.floors) return "";
  const above = b.tower ?? b.floors;
  const below = b.floorsBelow ?? 0;
  const total = above + below;
  let t = below
    ? `지상 ${total}층 (높은 쪽 출입구가 ${below + 1}층)`
    : `${total}층 건물`;
  if (b.heightNote) t += ` · ${b.heightNote}`;
  if (b.unconfirmed) t += ` · 층수 미확정`;
  return t;
}

// 캠퍼스 높이 3단: 0 아래(정문·김수환관 앞 광장) / 1 가운데(김수환관 4층 높이: 성당·안드레아·니콜스·마리아·밤비노·비르투스관)
// / 2 위(니콜스관 4층 높이: 다솔관·학생미래인재관·미카엘관·중앙도서관 쪽). 층 사이는 엘리베이터나 비르투스관·다솔관 사이 노란 오르막길로 오가요.
// lowAt/highAt: 출입구 위치(월드 좌표 [x, z]). shaftAt: 학교 캠퍼스맵의 승강기(하늘색 네모) 자리.
export type Lift = {
  id: string;
  building: string; // 승강기가 있는 건물
  lowLevel: 0 | 1 | 2;
  sameLevel?: boolean; // 캠퍼스 높이 단계는 같고 한 층만 다른 출입구(예: 도서관 1층 ↔ 2층). 자동 길찾기의 층 이동에는 쓰지 않아요
  yesUp?: string; // 확인 단추 문구(없으면 1층/4층 문구)
  yesDown?: string;
  name: string; // 지도 라벨
  highLabel: string; // 위층 출입구 라벨
  up: string;
  down: string;
  upDesc: string;
  downDesc: string;
  lowAt?: [number, number];
  highAt?: [number, number];
  shaftAt?: [number, number];
  side?: { at: [number, number]; r: number; label: string; yes: string }; // 위층의 다른 문(턱 없음). 휠체어는 이 문으로 나와요
  bridge?: boolean; // 위층 출입구가 유리 다리 지붕 위에 있는 승강기
};

export const ELEVATORS: Lift[] = [
  {
    // 김수환관 승강기는 두 곳이에요(층별 안내도·점자안내판·캠퍼스맵). 먼저 컨벤션센터 쪽:
    // 정문에서 완만한 오르막 광장을 지나 1층(성심컨벤션센터 정면)에서 타면 4층 출입구로 나가요.
    id: "kimsuhwan",
    building: "kimsuhwan",
    lowLevel: 0,
    name: "컨벤션센터 엘리베이터 (1층 ↔ 4층)",
    highLabel: "컨벤션센터 뒤쪽 4층 출입구 · 엘리베이터",
    up: "컨벤션센터 엘리베이터에 탑승해 4층으로 이동하시겠습니까?",
    down: "컨벤션센터 엘리베이터에 탑승해 1층(정문 쪽)으로 내려가시겠습니까?",
    upDesc: "컨벤션센터 뒤쪽 4층으로 나가요. 붉은 마당에 뒷문과 둥근 지붕 옆문이 나란히 있어요. 신데렐라 계단을 올라온 곳과 높이가 같고, 안드레아관과 스테파노기숙사, 예수성심성당이 가까워요. 니콜스관·마리아관·밤비노관도 이쪽으로 가요.",
    downDesc: "1층으로 나가면 완만한 오르막 광장을 따라 창업보육센터를 지나 정문으로 이어져요.",
    lowAt: [-38.5, 47.6],
    highAt: [-35.5, 31.1], // 컨벤션센터 뒷문의 두 단 바로 앞 (사용자 표시, 사진 4225)
    shaftAt: [-36.5, 34.6],
    // 뒷문 오른쪽, 둥근 지붕 아래 마당 쪽 문. 뒷문과 같은 공간이에요 (사용자 확인, 사진 4225)
    side: { at: [-38.62, 32.6], r: 0.62, label: "컨벤션센터 4층 옆문 · 엘리베이터", yes: "4층 옆문(둥근 지붕)으로 이동" },
  },
  {
    // 유리 다리 건너 김수환관 쪽: 1층은 다리 위 문에서 내려다볼 때 신데렐라 계단 오른쪽 유리문, 4층은 유리 다리 지붕 위 (사용자 확인, 사진 4225·4226).
    id: "kimsuhwan-main",
    building: "kimsuhwan",
    lowLevel: 0,
    bridge: true,
    name: "김수환관 엘리베이터 (1층 ↔ 4층)",
    highLabel: "김수환관 4층 출입구 · 엘리베이터 (유리 다리 위)",
    up: "김수환관 엘리베이터에 탑승해 4층으로 이동하시겠습니까?",
    down: "김수환관 엘리베이터에 탑승해 1층(정문 쪽)으로 내려가시겠습니까?",
    upDesc: "4층으로 나가면 유리 다리 위예요. 다리를 건너 회색 돌길을 따라가면 컨벤션센터 뒤쪽 붉은 마당과 안드레아관, 예수성심성당으로 이어져요.",
    downDesc: "1층으로 나가면 신데렐라 계단 옆 유리문이에요. 김수환관 앞 광장에서 완만한 내리막을 따라 정문으로 이어져요.",
    lowAt: [-50, 46.2],
    highAt: [-44, 36],
  },
  {
    // 마리아관: 1층에서 타고 4층으로 올라가면 니콜스관 4층과 이어지고,
    // 니콜스관으로 나오면 다솔관과 학생미래인재관 사이 오르막길이 나와요. 비르투스관·다솔관 사이 노란 오르막길로도 걸어 올라갈 수 있어요.
    id: "maria",
    building: "maria",
    lowLevel: 1,
    name: "마리아관 엘리베이터 (1층 ↔ 4층 · 니콜스관 4층 연결)",
    highLabel: "니콜스관 4층 출입구",
    up: "엘리베이터에 탑승해 4층(니콜스관 4층 연결)으로 이동하시겠습니까?",
    down: "엘리베이터에 탑승해 마리아관 1층으로 내려가시겠습니까?",
    upDesc: "마리아관 4층은 니콜스관 4층과 이어져요. 니콜스관으로 나가면 다솔관과 학생미래인재관 사이 오르막길이 나와요. 비르투스관과 다솔관 사이 노란 오르막길로도 걸어 올라갈 수 있어요.",
    downDesc: "마리아관 1층으로 나가면 믿음의길이에요. 안드레아관 옆길로 이어지고, 김수환관 4층 출입구를 거쳐 정문 쪽으로 갈 수 있어요.",
    shaftAt: [-13.2, 19.6],
    lowAt: [-12.9, 13.7], // 믿음의길 다리 아래 자동문 앞 (사진 4176·4177, 사용자 표시 2026-12-29)
    highAt: [-12.7, -12.2], // 니콜스관 4층 출입구 차양 바로 앞 (사용자 표시, 2026-12-30)
  },
  {
    // 중앙도서관: 뒤쪽 1층 출입구로 들어가 엘리베이터로 2층 정문으로 나가면 옆 계단을 피할 수 있어요 (2026-12-23 확인).
    id: "library",
    building: "library",
    lowLevel: 2,
    sameLevel: true,
    name: "도서관 엘리베이터 (1층 ↔ 2층 정문)",
    highLabel: "도서관 2층 정문",
    up: "1층 도서관 엘리베이터로 2층 정문으로 이동하시겠습니까?",
    down: "2층 도서관 엘리베이터로 1층 뒤쪽 출입구로 이동하시겠습니까?",
    yesUp: "네, 2층으로 이동",
    yesDown: "네, 1층으로 이동",
    upDesc: "2층 정문으로 나가면 도서관 앞 광장과 지혜의길이에요. 도서관 옆 계단을 피해 갈 수 있어요.",
    downDesc: "1층 출입구로 나가면 평지에서 경사로를 따라 도서관 뒤쪽 주차 구역으로 내려가요.",
    lowAt: [22.8, -46.8],
    highAt: [31, -39.45], // 정문 계단 위 문 앞. 실내 입장 초록 동그라미와 나란히 있어요(경사로로도 올라와요)
  },
];

// 니콜스관 4층에서 나와 다솔관과 학생미래인재관 사이로 오르는 길
export const UPHILL_PATH = {
  label: "다솔관 · 학생미래인재관 사이 오르막길",
  points: [
    [-12, -14.6],
    [-11.8, -19],
    [-11.3, -24],
    [-11, -30],
  ] as [number, number][],
};

// 엘리베이터를 타지 않고 걸어서 층 사이를 오갈 수 있는 야외 계단
export type Stair = {
  id: string;
  label: string;
  from: [number, number]; // 아래쪽 입구(월드 좌표 [x, z])
  to: [number, number]; // 계단 끝(월드 좌표 [x, z])
  landing?: [number, number]; // 위쪽 참 끝(선택)
  width: number; // 계단 폭(칸)
  steps: number; // 단 수
  look?: "granite" | "brick"; // 디딤판 색. 없으면 흰색
  rise?: number; // 계단 끝이 지면보다 높을 때 그 높이(칸). 건물 출입구 앞 참처럼 허공에 뜬 계단용
};

export const STAIRS: Stair[] = [
  {
    id: "kimsuhwan-stairs",
    label: "신데렐라 계단",
    from: [-43.85, 46.6],
    to: [-43.85, 38.4],
    landing: [-43.85, 36],
    width: 2.5,
    steps: 20,
    look: "granite",
  },
  {
    // 유리 다리를 지나 안드레아관·성당 쪽으로 이어지는 위쪽 계단 (사진 3902·3903 뒤쪽)
    id: "kimsuhwan-stairs-upper",
    label: "신데렐라 계단 위쪽",
    // 유리벽에서 벽돌 담까지 모두 계단이고 경사로는 없어요 (사용자 확인, 2026-12-30)
    from: [-43.07, 34.4],
    to: [-43.07, 26.6],
    landing: [-43.07, 26],
    width: 3.24,
    steps: 18,
    look: "granite",
  },
  {
    // 약학관 앞 전기차 충전 주차장 → 성심관 앞 주차장 (사진 3972·위성사진, 2026-12-24 확인)
    id: "pharmacy-stairs",
    label: "약학관 앞 벽돌 계단",
    from: [53.9, -58.7],
    to: [56.1, -58.7],
    landing: [56.7, -58.7],
    width: 1.6,
    steps: 12,
    look: "brick",
  },
  {
    id: "library-stairs",
    label: "도서관 옆 계단 (광장으로)",
    from: [21.5, -43.2],
    to: [21.5, -39.8],
    landing: [21.5, -39],
    width: 2.2,
    steps: 20,
  },
  {
    // 지혜의길에서 건물 모서리로 오르는 돌계단. 올라서면 벽을 따라 문까지 평평해요 (시설조사 사진 3-1-1, 2026-12-30)
    id: "cluster-stairs",
    label: "첨단학과클러스터 입구 계단",
    from: [5.75, -26.2],
    to: [3.6, -26.2],
    landing: [3, -26.2],
    width: 1.3,
    steps: 10,
    rise: 1.06,
    look: "granite",
  },
];

// 성모동산(스동) 옆 벽돌 계단: 다솜길 → 니콜스관 앞마당 (사진 GPS로 잡은 어림 위치. 잔디밭이 더 넓다는 사용자 확인으로 니콜스관 쪽으로 옮겼어요, 2026-12-30)
export const BRICK_STAIRS = {
  label: "성모동산(스동) 옆 벽돌 계단",
  points: [
    [7.3, -3.2],
    [6.5, -0.7],
    [5.2, 0.55],
    [3.2, 1.65],
    [1.75, 5.77],
    [-1.4, 7.8],
  ] as [number, number][],
};

// 첨단학과클러스터 옆 급경사 오르막 (지혜의길 → 1m쯤 높은 주차장)
export const STEEP_DRIVE = {
  label: "급경사 오르막 · 휠체어 진입 어려움",
  points: [
    [4.3, -29.35],
    [-0.2, -29.35],
  ] as [number, number][],
};

// 도서관 뒤쪽 경사로 (주차 구역 → 1층 출입구 평지)
export const LIBRARY_RAMP = {
  label: "경사로 · 도서관 1층 출입구",
  from: [23, -53.6] as [number, number],
  to: [23, -49.2] as [number, number],
};

// 도서관 1층 출입구 맞은편(미카엘관 벽 쪽) 흡연구역
export const SMOKING_AREA = { label: "흡연구역", at: [19.85, -47] as [number, number] };

// 성모동산(스동) 단상 아래 흡연구역 (사진 4181~4183, 자리는 사용자가 화면에 표시 2026-12-29). facing은 가림막이 바라보는 쪽
export const SMOKING_YARD = { label: "흡연구역 · 스동 단상 아래", at: [1.4, 16.8] as [number, number], facing: [-0.5, 0.866] as [number, number] };
// 흡연구역 둘레와 그 옆 잔디: 나무를 심지 않아 앞이 트여요
export const SMOKING_CLEAR: [number, number][] = [[-7.2, 15], [-2, 13.8], [4.4, 13.8], [4.6, 23.6], [1, 24.2], [-5, 25.5], [-7.2, 23]];

// 믿음의길: 니콜스관과 안드레아관 사이 길. 마리아관이 위를 다리처럼 지나가요 (2026-12-23 사진 4027~4030)
export const UNDERPASS = {
  label: "믿음의길 · 마리아관 아래 통로",
  bridge: { x: [-15.5, -9.75], z: [9.4, 14.95] } as { x: [number, number]; z: [number, number] },
  entrance: { x: [-15.6, -9.85], z: [8.35, 11.4] } as { x: [number, number]; z: [number, number] }, // 니콜스관 1층 출입구 앞
  terrace: { x: [-9.82, -3], z: [9.75, 11.7] } as { x: [number, number]; z: [number, number] },
};

// 자동 길찾기가 지나가지 않는 곳(계단·풀밭 언덕). 방향키나 계단을 눌러서는 갈 수 있어요.
export const NO_AUTO_ROUTE: [number, number][][] = [
  [[-4.4, -10.1], [1, -8.8], [3.4, -4.2], [4.4, -2.9], [1.4, 1.2], [0.4, 4], [0.2, 0.9], [-0.35, -1.4], [-1.9, -4], [-3.4, -6.7], [-5, -9.6]], // 벽돌 길과 벽돌 계단 사이 숲 비탈
  [[-10.1, -9.6], [-7.1, -9.6], [-5.85, -6.8], [-4.9, -5], [-3.75, -3.1], [-2.45, -0.8], [-1.95, 1], [-1.95, 3], [-2.2, 4.3], [-5.6, 4.3], [-9.3, 2.8]], // 벽돌 길과 니콜스관 사이 화단
  [[-1.2, 9], [-2, 7.6], [0.3, 5], [1.4, 1.2], [4.4, -2.9], [18, -2.9], [18.5, 3], [21, 8], [16, 13], [6, 13], [2, 9.5]],
  [[-7.6, -32], [4.2, -31.2], [4.2, -25.2], [2.5, -25.2], [2.5, -27.2], [-7.6, -27.2]], // 첨단학과클러스터 앞 주차장과 계단
  [[6.75, -25.2], [22.9, -25.2], [18.3, -16.2], [12.4, -15.6], [6.75, -21.2]], // 학생미래인재관 북쪽 숲
  [[19, -43.6], [24.2, -43.6], [24.2, -39.4], [19, -39.4]],
  [[-45.6, 47], [-41.4, 47], [-41.4, 25.6], [-45.6, 25.6]],
  [[53.6, -59.7], [57, -59.7], [57, -57.7], [53.6, -57.7]],
];

// 성모동산(스동)의 비탈: 경사가 심해 휠체어로는 갈 수 없어요 (사용자 확인, 2026-12-30). 다솜길 난간 안쪽부터 단상과 아래 평지 앞까지예요
export const STEEP_HILL = {
  notice: "스머프동산은 경사가 심해 휠체어로 갈 수 없어요",
  area: [[8.1, -3.35], [21.4, -3.35], [22.4, -1.5], [22.2, 3], [22.9, 8], [22.9, 12], [21, 14.2], [16, 15.2], [11.2, 14.6], [9.2, 16.9], [2.6, 14.4], [2.4, 9.8], [1.2, 9], [0.6, 8.4], [3, 6.9], [4.5, 2.6], [6.1, 1.6], [7.7, -0.4]] as [number, number][],
};

// 2026 장애학생지원센터 시설조사(진행 중) 중 접근로·주차 항목 메모
export const SURVEY_2026: Record<string, string[]> = {
  kimsuhwan: [
    "정문 기둥 앞(횡단보도~버스정류장) 경사 7~10°, 기둥 안쪽 3~5°. 차가 함께 다니는 길이에요",
    "광장 들머리 철제 경사로: 최대 8°",
    "김수환관 → 스테파노기숙사: 3~5°",
    "정문에서 김수환관으로 오는 길: 횡단보도와 인도가 경사로로 이어지지 않아요",
    "지하 1층 장애인 전용 주차구역 8면",
  ],
  nichols: ["안드레아관 → 니콜스관: 학생지원팀 쪽 출입구 경사로 6~10°(가까운 길), 학생생활상담소 쪽 출입구 경사로 4~6°", "카페 하랑 앞 리프트: 안에서 휠체어를 돌리기 어렵고 문이 무거워요", "주출입구 접근로(자동문): 적정", "건물 앞 장애인 전용 주차구역은 없어요"],
  maria: ["마루광장 쪽 출입구: 계단 두 단 옆에 나무 경사로가 있어요", "1층 주출입구와 주차장 출입구 접근로: 적정", "장애인 전용 주차구역: 적정"],
  sophie: [
    "1층 리프트: 버튼을 계속 눌러야 움직이고 문과 고정장치가 없어 조심해야 해요",
    "1층 정문·식당 쪽문: 횡단보도와 보행로가 끊겨 있어요",
    "2층 동방 쪽문(중앙도서관 쪽) 경사가 가팔라요. 횡단보도에서 난간을 따라 내려가면 유리문이 있어요",
    "장애인 전용 주차구역 4면",
  ],
  andrea: [
    "스테파노기숙사 → 안드레아관: 2~6°",
    "기숙사동으로 바로 가는 엘리베이터 출입구는 마리아관 방향이에요",
    "김수환관 방향 출입구는 김수환관 엘리베이터로 갈 수 있어요. 문 앞은 계단이고, 붉은 마당 쪽에서 경사로로 내려가요",
    "지하 1층 장애인 전용 주차구역 2면",
  ],
  library: [
    "주출입구 접근로 기울기가 가팔라 보여 시설팀에 측정을 요청했어요",
    "도서관 앞 장애인 주차 2면, 바닥 도색이 흐려요",
  ],
  concert: ["주출입구 접근로: 보행로와 차도 구분이 부족해요", "장애인 전용 주차구역: 적정"],
};

// 수정 사항을 받는 연락처(화면 아래 '수정 제안')
export const CONTACT_EMAIL = "kmj0503182@gmail.com";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

export const MEMO_BUILDING = "church";

// 자동심장충격기(AED) 설치 위치. 학교 안내 페이지의 표를 그대로 옮겼어요(2026-12-28 확인): https://www.catholic.ac.kr/ko/campuslife/aed.do
export const AED_AT: Record<string, string[]> = {
  nichols: ["4층 카페 하랑 앞"],
  dasol: ["2층 안내실 옆 로비"],
  sophie: ["1층 CUK 드림라운지 앞"],
  michael: ["본관 1층 로비"],
  pharmacy: ["1층 안내실 옆"],
  seongsim: ["2층 출입구 좌측"],
  concert: ["2층 로비 출입구 옆"],
  maria: ["1층 출입구 방풍문 안"],
  library: ["2층 출입구 안내데스크"],
  kimsuhwan: ["1층 주출입구 방풍문 앞", "스테파노기숙사 4층 안내실 앞", "스테파노기숙사 10층 엘리베이터 앞"],
  andrea: ["1층 주 출입구 로비", "6층 엘리베이터 앞"],
  virtus: ["1층 보건실 앞"],
};
// 학교 목록에 없는 곳은 투어 지도에서 직선거리로 가까운 건물을 대신 안내해요
export const AED_NEAR: Record<string, string[]> = {
  gate: ["kimsuhwan"],
  church: ["kimsuhwan"],
  bambino: ["nichols", "virtus"],
  cluster: ["sophie"],
  "michael-lab": ["michael"],
  changup: ["kimsuhwan"],
  convention: ["kimsuhwan"],
  intl: ["dasol"],
  paul: ["dasol"],
};

export const BUILDINGS: Building[] = [
  {
    id: "gate",
    mapNo: "1",
    name: "정문",
    shortName: "정문",
    intro: "지봉로에서 들어오는 캠퍼스 입구예요. 남색 현판이 달린 두 돌기둥을 지나면 진리의길 오르막이 시작돼요.",
    details: ["정문에서 북동쪽으로 진리의길을 따라 오르막", "캠퍼스는 정문(해발 약 40m)에서 북쪽 성심관·약학관(약 90m) 쪽으로 높아져요"],
    access: [
      "지도의 노란 길은 급한 경사로예요. 전동휠체어 이용을 권장해요",
      "장애인 전용 주차구역: 김수환관 B1 10면, 미카엘관 앞 7면, 성심관·콘서트홀 5면, 학생미래인재관 4면 등",
      "전동휠체어 충전 장소: 니콜스관 1층 외",
      "장애학생지원센터: 니콜스관 1층 N109",
    ],
    floors: 0,
    wall: "#DAD7D0",
    roof: "#1F3A93",
  },
  {
    id: "church",
    mapNo: "22",
    name: "예수성심성당",
    shortName: "예수성심성당",
    intro: "초록 팔각 지붕의 캠퍼스 성당이에요. 성당 앞이 예수성심광장이에요.",
    details: ["성당 앞 예수성심광장(23)과 잔디밭(24)"],
    access: [
      "주출입구: 성당 광장 1층, 계단 없이 들어갈 수 있어요",
      "성당 앞 광장: 스테파노기숙사 쪽이 세 단 높고 계단 옆에 경사로가 없어요. 안드레아관 쪽 옆길이나 기숙사 앞길로 돌아가면 턱 없이 이어져요",
      "광장 바닥: 울퉁불퉁한 돌 포장이라 휠체어로는 천천히 가야 해요. 가장자리 길이 편해요",
      "장애인 화장실: C122, C123",
      "주출입구 점형블록: 있음 (1층 출입구)",
      "성당 휠체어 출입·객석: 적정",
    ],
    floors: 1,
    heightNote: "팔각 지붕",
    dome: true,
    facade: "plain",
    wall: "#B7A995",
    roof: "#C5C285",
  },
  {
    id: "kimsuhwan",
    mapNo: "3",
    name: "김수환추기경국제관",
    shortName: "김수환관",
    intro: "주황색 벽의 높은 탑 옆면에 유리 계단실이 붙은 건물이에요. 앞 광장의 신데렐라 계단이 유리 다리 아래로 이어져요.",
    details: ["강의실과 연구실, 기숙사가 함께 있어요", "스테파노기숙사 장애학생 객실 4실"],
    access: [
      "주출입구: 1층, 4층 출입구도 계단 없이 이용 가능",
      "4층 출입구는 예수성심광장 쪽이고, 스테파노기숙사 입구가 함께 있어요",
      "승강기: 두 곳 (컨벤션센터 쪽, 유리 다리 건너 김수환관 쪽)",
      "장애인 화장실: K104",
      "장애인 전용 주차구역: B1 주차장 10면",
      "점자 안내판: 1층 출입구 / 강의실 진입: 경사로 없음",
    ],
    floors: 13,
    floorsBelow: 3,
    heightNote: "1~3층 강의실·컨벤션, 4~16층 스테파노기숙사",
    facade: "ribbon",
    front: [-50.1, 46.3],
    bodyFloors: 1,
    blocks: [
      { poly: [[-57.5, 36.4], [-45.4, 36.9], [-45.5, 44.3], [-57.5, 43.95]], floors: 13, facade: "terracotta", wall: "#CF6B41", roof: "#4A4F54" },
      { poly: [[-63.2, 22.6], [-45, 23.4], [-45.1, 31.2], [-63.2, 30.6]], floors: 13, facade: "paired", wall: "#9C5444", roof: "#6A6661" }, // 스테파노기숙사: 김수환관과 한 건물, 16층까지 (2026-12-24 확인)
    ],
    wall: "#A9533D",
    roof: "#6A6661",
  },
  {
    id: "andrea",
    mapNo: "5",
    name: "안드레아관 (기숙사)",
    shortName: "안드레아관",
    intro: "물결처럼 휘어진 붉은 벽돌 기숙사예요. 앞쪽에 안드레아 마루광장이 있어요.",
    details: ["기숙사 (장애학생 객실 3실)", "안드레아 마루광장(5-1)"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (정문 쪽)",
      "장애인 화장실: B103 옆",
      "주출입구 점형블록: 있음",
    ],
    floors: 10,
    heightNote: "지하 2층, 지상 10층",
    brick: true,
    facade: "dorm",
    wall: "#A9705F",
    roof: "#8E5C4E",
  },
  {
    id: "maria",
    mapNo: "6",
    name: "마리아관",
    shortName: "마리아관",
    intro: "길게 뻗은 붉은 벽돌 강의동이에요. 니콜스관 옆에서 남북으로 이어져요.",
    details: [
      "3~4층이 믿음의길 위를 다리처럼 지나 니콜스관과 이어지고, 그 아래로 걸어서 지나갈 수 있어요","강의실", "장애인 호출벨, 전동보장구 충전기 설치"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (정문 쪽)",
      "장애인 화장실: M420 옆, 1층 남자화장실 호출벨·슬로프",
      "주출입구 점형블록: 있음",
      "강의실 휠체어 좌석: 적정",
    ],
    floors: 4,
    brick: true,
    facade: "ribbonDark",
    wall: "#A9553F",
    roof: "#8CC7A1",
  },
  {
    id: "nichols",
    mapNo: "7",
    name: "니콜스관",
    shortName: "니콜스관",
    intro: "강의실과 학생지원팀, 장애학생지원센터가 있는 흰색 강의동이에요. 장애학생에게 가장 먼저 소개하고 싶은 건물이에요.",
    details: [
      "강의실",
      "장애학생이 이용할 수 있는 휴게실은 밤비노관 3층(BA308)에 있어요",
      "전동휠체어 충전 장소 (1층)",
    ],
    access: [
      "주출입구: 1층 자동문, 계단 없이 들어갈 수 있어요",
      "1층 출입구(믿음의길, 마리아관 아래): 낮은 계단 옆에 난간 있는 경사로가 있어요",
      "승강기: 있음",
      "장애인 화장실: N115",
      "점형블록·점자 안내판: 1층 출입구(학생지원팀 쪽)",
      "강의실 휠체어 좌석: 적정",
    ],
    floors: 5,
    evenRows: true,
    front: [-12.4, 10.9],
    facade: "frame",
    wall: "#F0EFEA",
    roof: "#F4F4F0",
  },
  {
    id: "bambino",
    mapNo: "8",
    name: "밤비노관",
    shortName: "밤비노관",
    intro: "니콜스관 뒤편의 아담한 흰 건물이에요. 주출입구가 3층에 있어요.",
    details: ["3층 휴게실은 장애학생도 이용할 수 있어요", "강의실", "경사지에 있어 3층으로 들어가요"],
    access: [
      "주출입구: 3층, 계단 없이 들어갈 수 있어요",
      "주출입구 점형블록: 있음 (3층)",
      "3층 입구의 고르지 못한 바닥은 보강됐어요 / 계단 난간은 있지만 점자 안내판은 없어요",
    ],
    floors: 3,
    evenRows: true,
    heightNote: "옥상 출입 가능(흡연 구역)",
    front: [-18.1, -11.6], // 3층 출입구로 이어지는 통로 위 (사진 4154, 2026-12-29)
    wall: "#F1F0EB",
    roof: "#E3DED4",
  },
  {
    id: "dasol",
    mapNo: "9",
    name: "다솔관",
    shortName: "다솔관",
    intro: "가운데 중정을 품은 붉은 벽돌 강의동이에요. 경사지에 있어 주출입구가 3층에 있어요.",
    details: ["강의실과 학과 사무실", "건물 가운데 중정", "앞길은 다솔길(급한 경사로)"],
    access: [
      "주출입구: 3층, 계단 없이 들어갈 수 있어요",
      "2층 출입구(니콜스관 4층 앞 네거리 쪽)는 앞이 돌계단이에요",
      "입구까지 오르막이 급해요. 수동휠체어는 도와주는 사람과 함께 이동하세요",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: D233 옆",
      "강의실 진입: 경사로 없음 / 주출입구 점형블록: 미설치",
    ],
    floors: 5,
    floorsBelow: 2,
    heightNote: "메인 입구(2층)는 언덕 아래, 서브 입구(3층)는 언덕 위",
    brick: true,
    facade: "paired",
    wall: "#B4694E",
    roofPanels: true,
    // 학교 캠퍼스맵 평면도에서 옮긴 중정 윤곽(약 26m × 35m, 2026-12-29)
    court: [[-28.96, -32.41], [-27.25, -34.32], [-25.28, -34.25], [-24.75, -33.65], [-24.28, -34.25], [-20.31, -34.18], [-20.49, -23.18], [-20.81, -22.65], [-24.03, -22.72], [-24.71, -23.22], [-25.39, -22.69], [-27.96, -22.54], [-28.93, -22.97]],
    roofTop: "#CFCFCA",
    roof: "#C98B6C",
  },
  {
    id: "virtus",
    mapNo: "10",
    name: "비르투스관",
    shortName: "비르투스관",
    intro: "보건실이 있는 3층 흰 건물이에요.",
    details: ["강의실과 교수 연구실"],
    access: [
      "1층 출입구 앞이 양쪽 모두 계단이에요. 휠체어로는 니콜스관 4층을 거쳐 돌아와야 해요",
      "출입문: 당겨서 여는 여닫이문",
      "1층에서 2층: 계단만 있어요",
      "장애인 세면대: BI208",
    ],
    floors: 3,
    front: [-23.8, -8.8],
    wall: "#F4F4F0",
    roof: "#E3DED4",
  },
  {
    id: "sophie",
    mapNo: "11",
    name: "학생미래인재관 (소피이바라관)",
    shortName: "학생미래인재관",
    intro: "파란 유리와 붉은 벽돌이 어우러진 학생 생활의 중심이에요. 식당과 대강당 Hall 1855가 있어요.",
    details: [
      "1층 주차장",
      "안쪽 계단으로 3층까지 올라가 철문을 지나면 첨단학과클러스터로 이어져요",
    ],
    access: [
      "주출입구: 1층, 낮은 계단 오른쪽 경사로로 들어갈 수 있어요",
      "리프트: 1층과 2층을 잇는 리프트 2대 / 3층은 계단으로만 올라갈 수 있어요",
      "3층 철문: 열려 있으면 휠체어가 지나갈 폭은 충분하지만, 닫혀 있는 날도 있으니 미리 확인하세요",
      "승강기: 없음",
      "장애인 화장실: B108 옆",
      "Hall 1855 휠체어 출입·객석: 적정 / 식당 키오스크와 휠체어 좌석: 적정",
    ],
    floors: 3,
    heightNote: "다솜길 쪽 1층 출입구 기준",
    baseAt: [4.2, -9.6],
    front: [7.8, -6.1],
    brick: true,
    facade: "ribbon",
    wall: "#A54733",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#5A5651",
  },
  {
    id: "cluster",
    mapNo: "11",
    name: "첨단학과클러스터 (학생미래인재관 3층)",
    shortName: "첨단학과클러스터",
    intro: "학생미래인재관에 딸린 단일층 공간이에요. 지혜의길에서 옆 오르막을 올라 들어가면 바로 학생미래인재관 3층 높이예요.",
    details: ["학생미래인재관 3층과 철문으로 이어져 있어요", "같은 건물이지만 언덕 때문에 두 출입구가 2개 층만큼 차이 나요"],
    access: [
      "출입구: 둘레보다 1m쯤 높은 주차장 앞에 있어요. 문 앞에 낮은 단 두 개와 난간 있는 경사로가 함께 있어요",
      "주차장으로 가는 길: 돌계단이나 옆 오르막길이에요. 오르막길은 경사가 급해 휠체어로 들어가기 어려워요",
      "학생미래인재관 연결: 3층 철문이 닫혀 있는 날도 있으니 미리 확인하세요",
    ],
    floors: 1,
    heightNote: "학생미래인재관 3층 높이",
    floorHeight: 8.4,
    baseAt: [-3, -29.8],
    front: [5.8, -30],
    brick: true,
    facade: "plain",
    wall: "#A54733",
    roofTop: "#B9B4AC",
    roof: "#3F5A50",
  },
  {
    id: "michael",
    mapNo: "13",
    name: "미카엘관 (행정동)",
    shortName: "미카엘관",
    intro: "4층 행정동이에요. 미카엘홀이 있고, 서쪽에 9층 교수연구동이 붙어 있어요.",
    details: ["학교 행정부서가 모여 있어요", "옆에 미카엘관 교수연구동(14)"],
    access: [
      "주출입구: 1층. 정문 바로 앞은 한 단 턱이 있어 건물 양쪽 끝 경사로로 올라가세요",
      "교수연구동 쪽 나무 경사로는 끝에 낮은 턱이 있어 앞바퀴가 걸릴 수 있어요",
      "지혜의길에서 들어오는 회색 돌길: 턱이 낮고 완만해요 (보도블록 파손 구간 있음)",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: H105",
      "미카엘홀 휠체어 출입·객석: 적정 / 앞 장애인 주차 7면",
    ],
    front: [12.3, -39.2],
    floors: 4,
    facade: "panel",
    wall: "#E3DBD5",
    roof: "#CFC6BF",
  },
  {
    id: "michael-lab",
    mapNo: "14",
    name: "미카엘관 교수연구동",
    shortName: "교수연구동",
    intro: "미카엘관 본관 서쪽에 붙은 9층 연구동이에요. 가운데 작은 마당이 있어요.",
    details: ["교수 연구실", "미카엘관 본관(13)과 이어져 있어요"],
    access: ["출입구 앞 나무 경사로: 끝에 낮은 턱이 있어 앞바퀴가 걸릴 수 있어요", "나머지 편의시설 정보는 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    front: [5.6, -38.9],
    floors: 9,
    heightNote: "미카엘관 본관 출입구 지면 기준",
    facade: "panel",
    wall: "#E3DBD5",
    roof: "#CFC6BF",
  },
  {
    id: "library",
    mapNo: "15",
    name: "중앙도서관 (베리타스관)",
    shortName: "중앙도서관",
    intro: "초록 지붕선을 두른 5층 도서관이에요. 정문 출입구가 2층에 있어요.",
    details: ["개가식 서가와 자료검색실", "휠체어 전용 책상과 전동 높낮이 책상"],
    homepage: { label: "중앙도서관 홈페이지", href: "https://library.catholic.ac.kr/" },
    access: [
      "주출입구: 2층 정문. 계단 오른쪽에 난간 있는 경사로가 있지만 다소 가팔라요",
      "앞 광장은 길가 턱이 높아요. 미카엘관 쪽 끝의 낮춘 턱으로 들어오세요",
      "갈림길에서 도서관으로 바로 오르는 길은 급경사예요. 휠체어는 콘서트홀 쪽 완만한 길로 돌아가세요",
      "올라오는 길(진리의길): 인도 턱에 경사로가 없어 휠체어는 차도를 지나게 되니 차를 조심하세요",
      "뒤쪽 1층 출입구: 미카엘관과 도서관 사이 경사로를 올라가면 평지로 이어져요",
      "앞 광장까지: 바깥길은 계단이니 1층으로 들어가 엘리베이터를 타고 2층 정문으로 나가세요",
      "승강기: 있음 (도서관 중앙)",
      "장애인 화장실: L224 옆",
      "열람실·서가·자료검색실 휠체어 이용: 적정 / 점형블록·점자 안내판: 미설치",
    ],
    floors: 5,
    evenRows: true,
    front: [29.8, -36.8],
    facade: "stone",
    wall: "#D9D6D2",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#557B6C",
  },
  {
    id: "seongsim",
    mapNo: "16",
    name: "성심관",
    shortName: "성심관",
    intro: "초록 지붕의 붉은 벽돌 건물로, 캠퍼스 북쪽 높은 곳에 있어요. 모니카홀이 있어요.",
    details: ["강의실"],
    access: [
      "주출입구: 3층(모니카홀 앞), 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (복도 중앙)",
      "장애인 화장실: SH111",
      "모니카홀 휠체어 출입·객석: 적정 / 지하1층 장애인 주차 5면(콘서트홀과 함께)",
    ],
    floors: 6,
    brick: true,
    facade: "paired",
    wall: "#A9614A",
    roof: "#4F7A6B",
  },
  {
    id: "pharmacy",
    mapNo: "17",
    name: "정진석 약학관",
    shortName: "약학관",
    intro: "세로 창이 리듬감 있게 이어진 붉은 벽돌 약학관이에요. 캠퍼스 북쪽 진리의길 끝에 있어요.",
    details: ["도서관 쪽 모퉁이 바깥 계단을 내려가 왼쪽으로 돌면 후문 쪽 내리막이에요", "약학대학 강의실과 실험실"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (정문 쪽)",
      "장애인 화장실: NP124, NP125",
      "점형블록: 1층 / 점자 안내판: 1층 계단 / 강의실 진입: 경사로 없음",
      "장애인 전용 주차구역: 2면",
    ],
    floors: 5,
    brick: true,
    facade: "vertical",
    front: [46.7, -62.4],
    wall: "#B25039",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#ECE6DC",
  },
  {
    id: "concert",
    mapNo: "18",
    name: "콘서트홀",
    shortName: "콘서트홀",
    intro: "파란 팔각 지붕을 얹은 붉은 벽돌 공연장이에요. 테니스장 옆 캠퍼스 동쪽에 있어요.",
    details: ["음악과 수업과 공연이 열려요"],
    access: [
      "주출입구: 1층 정문(주차장 쪽), 계단 없이 들어갈 수 있어요",
      "장애인 화장실: CH111",
      "공연장 휠체어 출입·객석: 적정",
    ],
    floors: 3,
    unconfirmed: "거리뷰 기준 약 3층 높이, 현장 확인 전",
    facade: "plain",
    wall: "#A34A3A",
    roof: "#8E3F33",
    roofTop: "#DDE3E6",
  },
  {
    id: "changup",
    mapNo: "2",
    name: "창업보육센터",
    shortName: "창업보육센터",
    intro: "정문 가까이에 있는 좁고 긴 흰 건물이에요.",
    details: ["창업 지원 공간"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
    ],
    floors: 3,
    facade: "panel",
    wall: "#F4F4F0",
    roof: "#E3DED4",
  },
  {
    id: "convention",
    mapNo: "",
    name: "성심컨벤션센터",
    shortName: "컨벤션센터",
    intro: "신데렐라 계단을 사이에 두고 유리 다리로 김수환관과 이어진 컨벤션센터예요. 정문 쪽 엘리베이터가 이 건물에 있어요.",
    details: ["행사·회의 공간"],
    access: ["출입구 앞 나무 경사로: 끝에 낮은 턱이 있어 앞바퀴가 걸릴 수 있어요", "나머지 편의시설 정보는 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 2,
    floorsBelow: 3,
    unconfirmed: "사진 기준 어림, 층수는 현장 확인 전",
    facade: "curtain",
    front: [-34, 47.9],
    wall: "#7F9A9C",
    roof: "#4A4F54",
  },
  {
    id: "intl",
    mapNo: "",
    name: "국제교류관",
    shortName: "국제교류관",
    intro: "다솔관 가까이에 있는 건물이에요.",
    details: [],
    access: ["출입구 앞 나무 경사로: 끝에 낮은 턱이 있어 앞바퀴가 걸릴 수 있어요", "나머지 편의시설 정보는 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 3,
    unconfirmed: "OpenStreetMap 값(3층), 현장 확인 전",
    wall: "#E8E6E0",
    roof: "#C9CCCB",
  },
  {
    id: "paul",
    mapNo: "",
    name: "바오로관",
    shortName: "바오로관",
    intro: "국제교류관 옆에 있는 건물이에요.",
    details: [],
    access: ["출입구 앞 나무 경사로: 끝에 낮은 턱이 있어 앞바퀴가 걸릴 수 있어요", "나머지 편의시설 정보는 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 3,
    unconfirmed: "OpenStreetMap 값(3층), 현장 확인 전",
    wall: "#E8E6E0",
    roof: "#C9CCCB",
  },
];

export const MEMO_COLORS = [
  { id: "peach", label: "복숭아", hex: "#F7C6A8" },
  { id: "butter", label: "버터", hex: "#F8E3A1" },
  { id: "mint", label: "민트", hex: "#BFE3CF" },
  { id: "sky", label: "하늘", hex: "#BFD8F2" },
  { id: "lilac", label: "라일락", hex: "#DCCDF0" },
] as const;

export type MemoColorId = (typeof MEMO_COLORS)[number]["id"];

export const MEMO_MAX = 50;
export const DEFAULT_NICKNAME = "익명의 가대인";

export function memoHex(color: string): string {
  return MEMO_COLORS.find((c) => c.id === color)?.hex ?? MEMO_COLORS[0].hex;
}
