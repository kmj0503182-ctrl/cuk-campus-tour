// 캠퍼스 투어 데이터: 건물 소개와 접근성 정보는 이 배열만 고치면 화면 전체에 반영됩니다.
// position은 3D 지도 위 좌표(x: 왼쪽 -, 오른쪽 +, z: 위쪽 -, 아래쪽 +)이고 실제 배치를 단순화한 상징 배치입니다.

export type BuildingStyle = "gate" | "white-blocks" | "courtyard" | "library" | "tower" | "brick-glass";

export type Building = {
  id: string;
  name: string;
  shortName: string;
  intro: string;
  details: string[];
  access: string[];
  position: [number, number];
  size: [number, number, number]; // 가로, 높이, 세로
  rotation: number; // 라디안
  style: BuildingStyle;
  wall: string;
  roof: string;
  accent: string;
};

// 접근성 정보 출처: 2023 장애대학생 교육복지지원 실태 자체조사보고서(가톨릭대학교 성심교정)
export const ACCESS_SOURCE =
  "출처: 2023 장애대학생 교육복지지원 실태 자체조사보고서(성심교정). 지금과 다를 수 있으니 장애학생지원센터(니콜스관 N109)에 확인해 주세요.";

export const BUILDINGS: Building[] = [
  {
    id: "plaza",
    name: "정문 & 성심광장",
    shortName: "성심광장",
    intro: "남색 현판이 달린 두 돌기둥 정문을 지나면 캠퍼스의 중심 광장이 나와요. 광장의 등불 게시판에 응원 메모를 남겨 보세요.",
    details: ["정문에서 각 건물로 이어지는 보행 접근로", "응원 메모 등불 존"],
    access: [
      "건물로 가는 보행 접근로: 대부분의 건물에서 보행 안전 통로와 유효폭·기울기 '적정'",
      "장애인 전용 주차구역: 김수환관 B1 10면, 미카엘관 앞 7면, 성심관·콘서트홀 5면, 학생미래인재관 4면 등",
      "장애인 전동보장구 충전기: 마리아관 외 2곳(2023년 설치)",
      "장애학생지원센터: 니콜스관 1층 N109",
    ],
    position: [0, 0],
    size: [7, 5, 2],
    rotation: 0,
    style: "gate",
    wall: "#DAD7D0",
    roof: "#1F3A93",
    accent: "#E8846B",
  },
  {
    id: "nichols",
    name: "니콜스관",
    shortName: "니콜스관",
    intro: "강의실과 학생지원팀, 장애학생지원센터가 있는 흰색 강의동이에요. 장애학생에게 가장 먼저 소개하고 싶은 건물이에요.",
    details: [
      "학생지원팀·장애학생지원센터 사무실 (1층 N109)",
      "장애학생 전용 휴게실 (N438, N439)",
      "일반 강의실과 계단식 강의실",
    ],
    access: [
      "주출입구: 1층 자동문, 계단 없이 들어갈 수 있어요",
      "승강기: 있음",
      "장애인 화장실: N115",
      "점형블록·점자 안내판: 1층 출입구(학생지원팀 쪽)",
      "강의실 휠체어 좌석: 적정",
    ],
    position: [-21, 3],
    size: [14, 9, 9],
    rotation: 0.12,
    style: "white-blocks",
    wall: "#F3F3EF",
    roof: "#C9CED8",
    accent: "#2F5DA8",
  },
  {
    id: "dasol",
    name: "다솔관",
    shortName: "다솔관",
    intro: "가운데 중정을 품은 붉은 벽돌 강의동이에요. 경사지에 있어 주출입구가 3층에 있어요.",
    details: ["강의실과 학과 사무실", "건물 가운데 중정"],
    access: [
      "주출입구: 3층, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: D233 옆",
      "강의실 진입: 경사로 없음",
      "주출입구 점형블록: 미설치",
    ],
    position: [-19, -19],
    size: [12, 13, 12],
    rotation: -0.2,
    style: "courtyard",
    wall: "#C65A4B",
    roof: "#ECE6DC",
    accent: "#2F5DA8",
  },
  {
    id: "library",
    name: "중앙도서관 (베리타스관)",
    shortName: "중앙도서관",
    intro: "초록 지붕선이 두른 3층 도서관이에요. 정문 출입구가 2층에 있고, 열람실과 개가식 서가를 휠체어로 이용할 수 있어요.",
    details: ["제1·제2열람실과 개가식 서가", "자료검색실", "장애학생용 휠체어 전용 책상과 전동 높낮이 책상"],
    access: [
      "주출입구: 2층 정문, 계단 없이 들어갈 수 있어요",
      "승강기: 있음 (도서관 중앙)",
      "장애인 화장실: L224 옆",
      "열람실·서가·자료검색실 휠체어 이용: 적정",
      "점형블록·점자 안내판: 미설치",
    ],
    position: [1, -25],
    size: [16, 9, 11],
    rotation: 0,
    style: "library",
    wall: "#ECE9F3",
    roof: "#3E7D5E",
    accent: "#3B78C2",
  },
  {
    id: "kimsuhwan",
    name: "김수환추기경국제관",
    shortName: "김수환관",
    intro: "유리 띠가 세로로 지나는 캠퍼스에서 가장 높은 건물이에요. 기숙사와 식당, 컨퍼런스룸이 함께 있어요.",
    details: ["기숙사 (장애학생 객실 4실)", "2층 학생식당, 1층 기숙사식당", "컨퍼런스룸과 강의실"],
    access: [
      "주출입구: 1층 입구, 4층 출입구도 계단 없이 이용 가능",
      "승강기: 있음 (후문 쪽)",
      "장애인 화장실: K104",
      "장애인 전용 주차구역: B1 주차장 10면",
      "점자 안내판: 1층 출입구",
      "강의실 진입: 경사로 없음",
    ],
    position: [21, -15],
    size: [12, 20, 9],
    rotation: -0.15,
    style: "tower",
    wall: "#E07E63",
    roof: "#F1EEE6",
    accent: "#2F5DA8",
  },
  {
    id: "sophie",
    name: "학생미래인재관",
    shortName: "학생미래인재관",
    intro: "파란 유리와 붉은 벽돌이 어우러진 학생 생활의 중심이에요. 식당과 대강당 Hall 1855가 있어요. (소피이바라관)",
    details: ["2층 학생식당, 1층 교직원식당", "대강당 Hall 1855", "1층 주차장"],
    access: [
      "주출입구: 1층, 계단 없이 들어갈 수 있어요",
      "승강기: 2023년 조사 당시 미설치",
      "장애인 화장실: B108 옆",
      "Hall 1855 휠체어 출입·객석: 적정",
      "식당 키오스크와 휠체어 좌석: 적정",
      "점자 안내판: 외부 계단 쪽 / 주출입구 점형블록: 미설치",
    ],
    position: [21, 9],
    size: [15, 8, 10],
    rotation: 0.18,
    style: "brick-glass",
    wall: "#C65A4B",
    roof: "#ECE6DC",
    accent: "#3B78C2",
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
