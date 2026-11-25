// 캠퍼스 투어 데이터: 건물 소개와 접근성 정보는 이 배열만 고치면 화면 전체에 반영됩니다.
// position은 3D 지도 위 좌표(x: 왼쪽 -, 오른쪽 +, z: 위쪽 -, 아래쪽 +)이고 실제 배치를 단순화한 상징 배치입니다.

export type BuildingStyle = "gate" | "lecture" | "classic" | "library" | "tower" | "modern";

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

export const BUILDINGS: Building[] = [
  {
    id: "plaza",
    name: "정문 & 성심광장",
    shortName: "성심광장",
    intro: "투어의 출발점이에요. 광장 가운데 등불 게시판에 응원 메모를 남길 수 있어요.",
    details: ["정문을 지나면 바로 이어지는 캠퍼스의 중심 광장", "응원 메모 등불 존"],
    access: [
      "정문에서 광장까지 단차 없는 평지 보행로 (예시)",
      "광장 주변 벤치와 그늘 휴게 공간 (예시)",
      "실제 경사로·점자블록 정보는 확인 후 수정해 주세요",
    ],
    position: [0, 0],
    size: [7, 5, 2],
    rotation: 0,
    style: "gate",
    wall: "#F3E6D3",
    roof: "#0B2A6F",
    accent: "#E8846B",
  },
  {
    id: "nichols",
    name: "니콜스관",
    shortName: "니콜스관",
    intro: "강의실과 학생지원 공간이 모여 있는, 하루에도 여러 번 지나게 되는 강의동이에요.",
    details: ["일반 강의실과 계단식 강의실", "학생지원 창구와 증명서 발급기"],
    access: [
      "엘리베이터: 정보 입력 예정",
      "주출입구 경사로: 정보 입력 예정",
      "장애인 화장실: 정보 입력 예정",
    ],
    position: [-21, 3],
    size: [14, 8, 7],
    rotation: 0.12,
    style: "lecture",
    wall: "#EFD9C2",
    roof: "#B5654E",
    accent: "#0B2A6F",
  },
  {
    id: "dasol",
    name: "다솔관",
    shortName: "다솔관",
    intro: "여러 학과의 강의와 연구실이 있는 아담한 강의동이에요.",
    details: ["강의실과 학과 사무실", "조용한 복도 휴게 공간"],
    access: [
      "엘리베이터: 정보 입력 예정",
      "출입구 단차: 정보 입력 예정",
      "휴게 공간: 정보 입력 예정",
    ],
    position: [-19, -19],
    size: [10, 9, 8],
    rotation: -0.2,
    style: "classic",
    wall: "#F6E7B8",
    roof: "#6E9C7E",
    accent: "#B5654E",
  },
  {
    id: "library",
    name: "중앙도서관 (베리타스관)",
    shortName: "중앙도서관",
    intro: "열람실과 자료실이 있는 캠퍼스의 공부 거점이에요. 시험 기간에는 늘 붐벼요.",
    details: ["열람실과 그룹 스터디룸", "도서 대출 반납 키오스크"],
    access: [
      "엘리베이터: 정보 입력 예정",
      "장애학생 전용 열람석: 정보 입력 예정",
      "키오스크 높이와 음성 안내: 정보 입력 예정",
    ],
    position: [1, -25],
    size: [16, 10, 9],
    rotation: 0,
    style: "library",
    wall: "#C9775C",
    roof: "#7A3E31",
    accent: "#F6E7B8",
  },
  {
    id: "kimsuhwan",
    name: "김수환추기경국제관",
    shortName: "김수환관",
    intro: "강의 공간과 기숙사가 함께 있는 캠퍼스에서 가장 높은 건물이에요.",
    details: ["국제 교류 프로그램 공간", "기숙사와 식당"],
    access: [
      "엘리베이터: 정보 입력 예정",
      "기숙사 출입구 경사로: 정보 입력 예정",
      "식당 이용 동선: 정보 입력 예정",
    ],
    position: [21, -15],
    size: [10, 15, 9],
    rotation: -0.15,
    style: "tower",
    wall: "#F1EEE6",
    roof: "#0B2A6F",
    accent: "#E8846B",
  },
  {
    id: "sophie",
    name: "학생미래인재관",
    shortName: "학생미래인재관",
    intro: "학생 식당과 카페, 대강당이 있는 학생 생활의 중심이에요. (소피이바라관)",
    details: ["학생 식당과 카페", "대강당과 동아리 공간"],
    access: [
      "엘리베이터: 정보 입력 예정",
      "식당 키오스크 접근성: 정보 입력 예정",
      "휴게 라운지: 정보 입력 예정",
    ],
    position: [21, 9],
    size: [13, 7, 9],
    rotation: 0.18,
    style: "modern",
    wall: "#DDEBF0",
    roof: "#4F7FA8",
    accent: "#F2B880",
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
