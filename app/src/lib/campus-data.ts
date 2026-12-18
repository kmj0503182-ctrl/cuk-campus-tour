// 캠퍼스 투어 데이터. 건물 소개와 접근성 정보는 이 배열만 고치면 화면 전체에 반영됩니다.
// 건물 모양과 위치는 campus-geo.json(오픈스트리트맵 건물 윤곽 + 학교 배리어프리 캠퍼스맵)에서 가져옵니다.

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
  tower?: number; // 높은 탑 부분 층수(높은 쪽 지면 위). 나머지 부분은 floors
  dome?: boolean;
  facade?: "grid" | "vertical"; // 창 모양. 없으면 grid(층마다 네모 창)
  brick?: boolean; // 벽돌 외벽(옅은 줄눈 무늬)
  roofPanels?: boolean; // 지붕 위 태양광 패널
  roofTop?: string; // 지붕 면 색(없으면 roof). roof는 지붕 끝선 색으로도 써요
  unconfirmed?: string; // 층수가 현장 확인 전이면 그 이유
  heightNote?: string; // 층수 안내에 덧붙일 메모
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
    ? `지상 ${total}층 (높은 쪽 출입구가 ${below + 1}층, 그 위로 ${above}개 층)`
    : `${total}층 건물`;
  if (b.heightNote) t += ` · ${b.heightNote}`;
  if (b.unconfirmed) t += ` · 층수 미확정: ${b.unconfirmed}`;
  return t;
}

export const ACCESS_SOURCE =
  "출처: 2023 장애대학생 교육복지지원 실태 자체조사보고서(성심교정), 2026 장애학생지원센터 시설조사, 학교 배리어프리 캠퍼스맵. 지금과 다를 수 있으니 장애학생지원센터(니콜스관 N109)에 확인해 주세요.";

// 캠퍼스 높이 3단: 0 아래(정문·김수환관 앞 광장) / 1 가운데(김수환관 4층 높이: 성당·안드레아·니콜스·마리아·밤비노·비르투스관)
// / 2 위(니콜스관 4층 높이: 다솔관·학생미래인재관·미카엘관·중앙도서관 쪽). 층 사이는 엘리베이터나 비르투스관·다솔관 사이 노란 오르막길로 오가요.
// lowAt/highAt: 출입구 위치(월드 좌표 [x, z]). shaftAt: 학교 캠퍼스맵의 승강기(하늘색 네모) 자리.
export type Lift = {
  id: string;
  building: string; // 승강기가 있는 건물
  lowLevel: 0 | 1;
  name: string; // 지도 라벨
  highLabel: string; // 위층 출입구 라벨
  up: string;
  down: string;
  upDesc: string;
  downDesc: string;
  lowAt?: [number, number];
  highAt?: [number, number];
  shaftAt?: [number, number];
};

export const ELEVATORS: Lift[] = [
  {
    // 김수환관: 정문에서 완만한 오르막 광장을 지나 1층(동관 정면)에서 타면 4층 출입구로 나가요.
    id: "kimsuhwan",
    building: "kimsuhwan",
    lowLevel: 0,
    name: "김수환관 엘리베이터 (1층 ↔ 4층)",
    highLabel: "김수환관 4층 출입구",
    up: "엘리베이터에 탑승해 김수환관 4층으로 이동하시겠습니까?",
    down: "엘리베이터에 탑승해 김수환관 1층(정문 쪽)으로 내려가시겠습니까?",
    upDesc: "4층 출입구로 나가면 왼쪽이 예수성심성당, 오른쪽이 안드레아관이에요. 니콜스관·마리아관·밤비노관도 이쪽으로 가요.",
    downDesc: "1층으로 나가면 완만한 오르막 광장을 따라 창업보육센터를 지나 정문으로 이어져요.",
    lowAt: [-38.5, 48.6],
    shaftAt: [-37, 33.2],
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
    downDesc: "마리아관 1층으로 나가면 안드레아관 옆길로 이어지고, 김수환관 4층 출입구를 거쳐 정문 쪽으로 갈 수 있어요.",
    shaftAt: [-13.2, 19.6],
    lowAt: [-14.9, 25.2],
    highAt: [-12, -14.6],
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
};

export const STAIRS: Stair[] = [
  {
    id: "kimsuhwan-stairs",
    label: "계단 (1층 ↔ 4층 사잇길)",
    from: [-43.9, 43.2],
    to: [-43.5, 38.8],
    landing: [-43.3, 37.6],
    width: 1.5,
    steps: 16,
  },
];

// 2026 장애학생지원센터 시설조사(진행 중) 중 접근로·주차 항목 메모
export const SURVEY_2026: Record<string, string[]> = {
  kimsuhwan: [
    "정문에서 김수환관으로 오는 길: 횡단보도와 인도가 경사로로 이어지지 않아 개선이 필요해요",
    "지하 1층 장애인 전용 주차구역 8면 확인",
  ],
  nichols: ["주출입구 접근로(자동문): 적정", "건물 앞 장애인 전용 주차구역은 없어요"],
  maria: ["1층 주출입구와 주차장 출입구 접근로: 적정", "장애인 전용 주차구역: 적정"],
  sophie: [
    "1층 정문·식당 쪽문: 횡단보도와 보행로가 끊겨 있어 연결이 필요해요",
    "2층 동방 쪽문(중앙도서관 쪽) 경사가 가팔라 기울기 측정을 요청했어요",
    "장애인 전용 주차구역 4면",
  ],
  andrea: [
    "기숙사동으로 바로 가는 엘리베이터 출입구는 마리아관 방향이에요",
    "김수환관 방향 출입구는 김수환관 엘리베이터로 갈 수 있어요",
    "지하 1층 장애인 전용 주차구역 2면",
  ],
  library: [
    "주출입구 접근로 기울기가 가팔라 보여 시설팀에 측정을 요청했어요",
    "도서관 앞 장애인 주차 2면, 바닥 도색이 흐려 개선이 필요해요",
  ],
  concert: ["주출입구 접근로: 보행로와 차도 구분이 부족해 개선이 필요해요", "장애인 전용 주차구역: 적정"],
};

// 화면의 "출처·라이선스" 대화상자에 그대로 보여 줘요. 새 자료를 쓰면 여기에 한 줄 추가해 주세요.
export type Credit = { what: string; source: string; license?: string; href?: string };
export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const CREDITS: Credit[] = [
  {
    what: "건물 윤곽(평면 모양과 위치)",
    source: "© OpenStreetMap contributors",
    license: "ODbL 1.0. 이 투어의 campus-geo.json은 OpenStreetMap 데이터를 가공한 파생 데이터예요",
    href: OSM_COPYRIGHT_URL,
  },
  {
    what: "건물 층수",
    source: "제작자 현장 확인(2026). 확인 전인 건물은 안내 카드에 '층수 미확정'으로 표시해요",
  },
  {
    what: "건물 높이",
    source: "층수 × 층고 3.7m로 어림한 값이에요. 실제 높이와 다를 수 있어요",
  },
  {
    what: "지붕 색 · 태양광 패널, 운동장 · 코트 색",
    source: "위성사진을 보고 색과 재질만 참고했어요(사진을 그대로 쓰거나 따라 그리지 않았어요)",
  },
  {
    what: "지면 높이",
    source:
      "출입구 층 사이 높이 차이로 만든 단 모양 지형에, 실제 고도의 큰 흐름(정문 약 40m → 북쪽 약 85m)을 완만하게 더했어요. 실제 경사 수치는 현장 측정값만 안내해요",
  },
  {
    what: "고도 자료",
    source: "AWS Terrain Tiles (Mapzen/Tilezen, SRTM 등 공개 고도 자료 기반)",
    href: "https://registry.opendata.aws/terrain-tiles/",
  },
  {
    what: "전체 지도",
    source: "가톨릭대학교 배리어프리 캠퍼스맵. 저작권은 가톨릭대학교에 있어요",
  },
  {
    what: "바닥 그림",
    source:
      "가톨릭대학교 배리어프리 캠퍼스맵(포장면·잔디·노란 경사로)에 © OpenStreetMap contributors의 도로·운동장·주거지 자료(Overture Maps 배포본)를 더해 그렸어요",
    href: OSM_COPYRIGHT_URL,
  },
  {
    what: "편의시설 · 접근성 정보",
    source:
      "2023 장애대학생 교육복지지원 실태 자체조사보고서(성심교정), 2026 장애학생지원센터 시설조사, 학교 배리어프리 캠퍼스맵",
  },
  { what: "가톨릭대학교 엠블럼", source: "저작권은 가톨릭대학교에 있어요" },
  { what: "3D 그래픽", source: "three.js", license: "MIT 라이선스", href: "https://threejs.org/" },
];

export const MEMO_BUILDING = "church";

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
    intro: "초록 팔각 지붕의 캠퍼스 성당이에요. 성당 앞 예수성심광장에 방문객의 응원 메모 등불이 걸려 있어요.",
    details: ["성당 앞 예수성심광장(23)과 잔디밭(24)", "응원 메모 등불 존"],
    access: [
      "주출입구: 성당 광장 1층, 계단 없이 들어갈 수 있어요",
      "장애인 화장실: C122, C123",
      "주출입구 점형블록: 있음 (1층 출입구)",
      "성당 휠체어 출입·객석: 적정",
      "승강기: 2023년 조사 당시 미설치",
    ],
    floors: 1,
    heightNote: "팔각 지붕",
    dome: true,
    wall: "#E8C79B",
    roof: "#7FB05A",
  },
  {
    id: "kimsuhwan",
    mapNo: "3",
    name: "김수환추기경국제관",
    shortName: "김수환관",
    intro: "유리 띠가 세로로 지나는 높은 탑이 있는 건물이에요. 기숙사와 식당, 컨퍼런스룸이 함께 있어요.",
    details: ["기숙사 (장애학생 객실 4실)", "2층 학생식당, 1층 기숙사식당", "컨퍼런스룸과 강의실"],
    access: [
      "주출입구: 1층, 4층 출입구도 계단 없이 이용 가능",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: K104",
      "장애인 전용 주차구역: B1 주차장 10면",
      "점자 안내판: 1층 출입구 / 강의실 진입: 경사로 없음",
    ],
    floors: 13,
    floorsBelow: 3,
    heightNote: "1~3층 강의실·컨벤션, 4~16층 기숙사",
    wall: "#D9775C",
    roof: "#7DBFA8",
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
    wall: "#C9604F",
    roof: "#F4F1EA",
  },
  {
    id: "maria",
    mapNo: "6",
    name: "마리아관",
    shortName: "마리아관",
    intro: "길게 뻗은 흰 강의동이에요. 니콜스관 옆에서 남북으로 이어져요.",
    details: ["강의실", "장애인 호출벨, 전동보장구 충전기 설치"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (정문 쪽)",
      "장애인 화장실: M420 옆, 1층 남자화장실 호출벨·슬로프",
      "주출입구 점형블록: 있음",
      "강의실 휠체어 좌석: 적정",
    ],
    floors: 4,
    wall: "#F2F1EC",
    roof: "#8CC7A1",
  },
  {
    id: "nichols",
    mapNo: "7",
    name: "니콜스관",
    shortName: "니콜스관",
    intro: "강의실과 학생지원팀, 장애학생지원센터가 있는 흰색 강의동이에요. 장애학생에게 가장 먼저 소개하고 싶은 건물이에요.",
    details: [
      "학생지원팀·장애학생지원센터 사무실 (1층 N109)",
      "장애학생 전용 휴게실 (4층 N438, N439)",
      "전동휠체어 충전 장소 (1층)",
    ],
    access: [
      "주출입구: 1층 자동문, 계단 없이 들어갈 수 있어요",
      "승강기: 있음",
      "장애인 화장실: N115",
      "점형블록·점자 안내판: 1층 출입구(학생지원팀 쪽)",
      "강의실 휠체어 좌석: 적정",
    ],
    floors: 5,
    wall: "#F3F3EF",
    roof: "#8CC7A1",
  },
  {
    id: "bambino",
    mapNo: "8",
    name: "밤비노관",
    shortName: "밤비노관",
    intro: "니콜스관 뒤편의 아담한 흰 건물이에요. 주출입구가 3층에 있어요.",
    details: ["경사지에 있어 3층으로 들어가요"],
    access: [
      "주출입구: 3층, 계단 없이 들어갈 수 있어요",
      "주출입구 점형블록: 있음 (3층)",
      "승강기·장애인 화장실: 2023년 조사 당시 미설치",
    ],
    floors: 3,
    heightNote: "옥상 출입 가능(흡연 구역)",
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
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: D233 옆",
      "강의실 진입: 경사로 없음 / 주출입구 점형블록: 미설치",
    ],
    floors: 5,
    floorsBelow: 2,
    heightNote: "메인 입구(2층)는 언덕 아래, 서브 입구(3층)는 언덕 위",
    brick: true,
    wall: "#C65A4B",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#ECE6DC",
  },
  {
    id: "virtus",
    mapNo: "10",
    name: "비르투스관",
    shortName: "비르투스관",
    intro: "보건실이 있는 3층 흰 건물이에요.",
    details: ["보건실"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "장애인 세면대: BI208",
      "승강기·장애인 화장실: 2023년 조사 당시 미설치",
    ],
    floors: 3,
    wall: "#F4F4F0",
    roof: "#E3DED4",
  },
  {
    id: "sophie",
    mapNo: "11",
    name: "학생미래인재관 (소피이바라관)",
    shortName: "학생미래인재관",
    intro: "파란 유리와 붉은 벽돌이 어우러진 학생 생활의 중심이에요. 식당과 대강당 Hall 1855가 있어요.",
    details: ["2층 학생식당, 1층 교직원식당", "대강당 Hall 1855", "1층 주차장"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 2023년 조사 당시 미설치",
      "장애인 화장실: B108 옆",
      "Hall 1855 휠체어 출입·객석: 적정 / 식당 키오스크와 휠체어 좌석: 적정",
    ],
    floors: 4,
    brick: true,
    wall: "#C65A4B",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#3F6FB5",
  },
  {
    id: "michael",
    mapNo: "13",
    name: "미카엘관 (행정동)",
    shortName: "미카엘관",
    intro: "4층 행정동이에요. 미카엘홀이 있고, 서쪽에 9층 교수연구동이 붙어 있어요.",
    details: ["행정 부서", "미카엘홀", "옆에 미카엘관 교수연구동(14)"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: H105",
      "미카엘홀 휠체어 출입·객석: 적정 / 앞 장애인 주차 7면",
    ],
    floors: 4,
    wall: "#F3F3EF",
    roof: "#D5D8D6",
  },
  {
    id: "michael-lab",
    mapNo: "14",
    name: "미카엘관 교수연구동",
    shortName: "교수연구동",
    intro: "미카엘관 본관 서쪽에 붙은 9층 연구동이에요. 가운데 작은 마당이 있어요.",
    details: ["교수 연구실", "미카엘관 본관(13)과 이어져 있어요"],
    access: ["편의시설 정보는 아직 조사 전이에요. 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 9,
    heightNote: "미카엘관 본관 출입구 지면 기준",
    wall: "#F3F3EF",
    roof: "#D5D8D6",
  },
  {
    id: "library",
    mapNo: "15",
    name: "중앙도서관 (베리타스관)",
    shortName: "중앙도서관",
    intro: "초록 지붕선을 두른 5층 도서관이에요. 정문 출입구가 2층에 있어요.",
    details: ["제1·제2열람실과 개가식 서가", "자료검색실", "휠체어 전용 책상과 전동 높낮이 책상"],
    access: [
      "주출입구: 2층 정문, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (도서관 중앙)",
      "장애인 화장실: L224 옆",
      "열람실·서가·자료검색실 휠체어 이용: 적정 / 점형블록·점자 안내판: 미설치",
    ],
    floors: 5,
    wall: "#ECE9F3",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#3E7D5E",
  },
  {
    id: "seongsim",
    mapNo: "16",
    name: "성심관",
    shortName: "성심관",
    intro: "갈색 지붕의 주황 벽돌 건물로, 캠퍼스 북쪽 높은 곳에 있어요. 모니카홀이 있어요.",
    details: ["강의실", "모니카홀"],
    access: [
      "주출입구: 3층(모니카홀 앞), 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (복도 중앙)",
      "장애인 화장실: SH111",
      "모니카홀 휠체어 출입·객석: 적정 / 지하1층 장애인 주차 5면(콘서트홀과 함께)",
    ],
    floors: 6,
    brick: true,
    wall: "#D98A55",
    roof: "#7A3B2E",
  },
  {
    id: "pharmacy",
    mapNo: "17",
    name: "정진석 약학관",
    shortName: "약학관",
    intro: "세로 창이 리듬감 있게 이어진 붉은 벽돌 약학관이에요. 캠퍼스 북쪽 진리의길 끝에 있어요.",
    details: ["약학대학 강의실과 실험실"],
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
    wall: "#C65A4B",
    roofPanels: true,
    roofTop: "#CFCFCA",
    roof: "#ECE6DC",
  },
  {
    id: "concert",
    mapNo: "18",
    name: "콘서트홀",
    shortName: "콘서트홀",
    intro: "파란 지붕의 공연장이에요. 테니스장 옆 캠퍼스 동쪽에 있어요.",
    details: ["콘서트홀 공연장"],
    access: [
      "주출입구: 1층 정문(주차장 쪽), 계단 없이 들어갈 수 있어요",
      "장애인 화장실: CH111",
      "공연장 휠체어 출입·객석: 적정",
      "승강기: 2023년 조사 당시 미설치",
    ],
    floors: 4,
    unconfirmed: "약 4층 추정, 현장 확인 전",
    wall: "#C65A4B",
    roof: "#2F6FB5",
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
      "승강기·장애인 화장실: 2023년 조사 당시 미설치",
    ],
    floors: 3,
    wall: "#F4F4F0",
    roof: "#E3DED4",
  },
  {
    id: "convention",
    mapNo: "",
    name: "성심컨벤션센터",
    shortName: "컨벤션센터",
    intro: "김수환관 바로 옆(동관)에 있는 컨벤션센터예요.",
    details: ["행사·회의 공간"],
    access: ["편의시설 정보는 아직 조사 전이에요. 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 1,
    floorsBelow: 3,
    unconfirmed: "사진·OSM 기준 추정, 현장 확인 전",
    wall: "#E8E6E0",
    roof: "#7DBFA8",
  },
  {
    id: "intl",
    mapNo: "",
    name: "국제교류관",
    shortName: "국제교류관",
    intro: "다솔관 가까이에 있는 건물이에요.",
    details: [],
    access: ["편의시설 정보는 아직 조사 전이에요. 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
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
    access: ["편의시설 정보는 아직 조사 전이에요. 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
    floors: 3,
    unconfirmed: "OpenStreetMap 값(3층), 현장 확인 전",
    wall: "#E8E6E0",
    roof: "#C9CCCB",
  },
  {
    id: "convent",
    mapNo: "",
    name: "수녀원",
    shortName: "수녀원",
    intro: "예수성심성당 가까이, 투어 지도 가장자리 바깥에 있는 수녀원이에요. 걸어서는 갈 수 없어요.",
    details: [],
    access: ["편의시설 정보는 아직 조사 전이에요. 장애학생지원센터(니콜스관 N109)에 확인해 주세요."],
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
