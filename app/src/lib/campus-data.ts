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
  floors: number;
  tower?: number; // 높은 탑 부분 층수
  dome?: boolean;
  wall: string;
  roof: string;
};

export const ACCESS_SOURCE =
  "출처: 2023 장애대학생 교육복지지원 실태 자체조사보고서(성심교정), 학교 배리어프리 캠퍼스맵. 지금과 다를 수 있으니 장애학생지원센터(니콜스관 N109)에 확인해 주세요.";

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
    floors: 2,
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
    floors: 6,
    tower: 11,
    wall: "#D9775C",
    roof: "#F1EEE6",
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
    floors: 8,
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
    floors: 5,
    wall: "#F2F1EC",
    roof: "#E7E3DA",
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
    roof: "#C9CED8",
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
    floors: 6,
    wall: "#C65A4B",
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
    wall: "#C65A4B",
    roof: "#3F6FB5",
  },
  {
    id: "michael",
    mapNo: "13",
    name: "미카엘관 (행정동)",
    shortName: "미카엘관",
    intro: "흰 탑이 솟은 행정동이에요. 미카엘홀이 있어요.",
    details: ["행정 부서", "미카엘홀", "옆에 미카엘관 교수연구동(14)"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: H105",
      "미카엘홀 휠체어 출입·객석: 적정 / 앞 장애인 주차 7면",
    ],
    floors: 3,
    tower: 8,
    wall: "#F3F3EF",
    roof: "#5BBEC6",
  },
  {
    id: "library",
    mapNo: "15",
    name: "중앙도서관 (베리타스관)",
    shortName: "중앙도서관",
    intro: "초록 지붕선을 두른 3층 도서관이에요. 정문 출입구가 2층에 있어요.",
    details: ["제1·제2열람실과 개가식 서가", "자료검색실", "휠체어 전용 책상과 전동 높낮이 책상"],
    access: [
      "주출입구: 2층 정문, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (도서관 중앙)",
      "장애인 화장실: L224 옆",
      "열람실·서가·자료검색실 휠체어 이용: 적정 / 점형블록·점자 안내판: 미설치",
    ],
    floors: 3,
    wall: "#ECE9F3",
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
    floors: 5,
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
    wall: "#C65A4B",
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
    floors: 5,
    wall: "#F4F4F0",
    roof: "#E3DED4",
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
