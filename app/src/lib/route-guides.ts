// '가는 길 보기': 정문에서 건물까지, 계단 없이 휠체어로 가는 길.
// 점은 투어 좌표([x, z], 1칸 = 3m)이고 학교 지도의 길 위에서 골랐어요. 자동 길찾기는 급경사를 피하려다 길 밖 잔디를 지나기도 해서 쓰지 않아요.
// 경사 숫자는 campus-data.ts의 시설조사 값(SURVEY_2026, access)만 옮겨요. 재지 않은 곳은 숫자를 적지 않아요.
// 점이나 시설물을 옮기면 휠체어 캐릭터로 끝까지 걸어 볼 것.
import { CAMPUS_MAP } from "./campus-map";

export type RoutePoint = [number, number];
export type RouteStep = {
  title: string;
  note?: string;
  warn?: string; // 조심할 점
  steep?: boolean; // 학교 지도의 노란 급경사로를 지나는 구간
} & ({ path: RoutePoint[]; lift?: undefined } | { lift: string; path?: undefined }); // lift: 타고 올라갈 승강기(ELEVATORS의 id)

export type RouteGuide = {
  id: string; // 건물 id
  goal: string; // 도착하는 문
  arrive: string; // 도착했을 때의 안내
  note?: string; // 떠나기 전에 알아야 할 것
  steps: RouteStep[];
};

// 정문 → 컨벤션센터 1층 → 4층 → 안드레아관 앞
const TO_UPPER: RouteStep[] = [
  {
    title: "정문에서 횡단보도를 건너 벽돌 광장으로 가요",
    warn: "정문 기둥 앞은 경사가 7~10°, 안쪽은 3~5°예요. 차가 함께 다니는 길이고, 횡단보도와 인도는 경사로로 이어지지 않아요.",
    steep: true,
    path: [[-46.64, 70.13], [-42.6, 65.9], [-38.7, 61.6], [-38.7, 59.2]],
  },
  {
    title: "벽돌 광장을 지나 성심컨벤션센터 1층으로 가요",
    note: "노란 점자블록을 따라가면 유리문이 나와요.",
    warn: "광장 들머리의 철제 경사로는 최대 8°예요.",
    path: [[-38.7, 59.2], [-37.5, 57], [-37.5, 47.6]],
  },
  {
    title: "컨벤션센터 엘리베이터를 타고 4층으로 올라가요",
    note: "4층에서는 둥근 지붕이 있는 옆문으로 나가요. 뒷문은 문 앞에 계단이 있어요.",
    lift: "kimsuhwan",
  },
  {
    title: "옆문 앞 경사로를 내려와 안드레아관 앞길로 가요",
    warn: "안드레아관까지는 2~6° 경사가 있어요.",
    path: [[-39, 35.15], [-40.3, 35.15], [-40.5, 34.1], [-40.58, 23.82], [-41.58, 22.82], [-39.58, 15.82], [-37.58, 12.82]],
  },
];

// 안드레아관 앞 → 마리아관 1층 → 니콜스관 4층
const TO_TOP: RouteStep[] = [
  {
    title: "믿음의길을 따라 마리아관 1층으로 가요",
    note: "마리아관이 다리처럼 지나가는 곳 아래에 자동문이 있어요.",
    path: [[-37.58, 12.82], [-13.58, 12.82], [-12.9, 13.7]],
  },
  {
    title: "마리아관 엘리베이터를 타고 4층으로 올라가요",
    note: "4층은 니콜스관 4층과 이어져 있어요. 니콜스관 4층 출입구로 나가요.",
    lift: "maria",
  },
];

export const ROUTE_GUIDES: RouteGuide[] = [
  {
    id: "nichols",
    goal: "1층 학생생활상담소 쪽 출입구",
    arrive: "니콜스관에 도착했어요. 장애학생지원센터(N109)는 1층 안으로 이어져 있어요.",
    steps: [
      ...TO_UPPER,
      {
        title: "믿음의길로 들어서서 학생생활상담소 쪽 출입구로 가요",
        note: "낮은 계단 왼쪽에 경사로(4~6°)가 있어요. 학생지원팀 쪽 출입구의 경사로(6~10°)보다 완만해요.",
        path: [[-37.58, 12.82], [-29.95, 12.6], [-29.95, 10], [-29.05, 9.99]],
      },
    ],
  },
  {
    id: "sophie",
    goal: "1층 정문",
    arrive: "학생미래인재관 정문에 도착했어요. 1층과 2층 사이는 리프트로 오갈 수 있어요.",
    steps: [
      ...TO_UPPER,
      ...TO_TOP,
      {
        title: "다솜길을 따라 학생미래인재관 정문으로 가요",
        note: "정문의 낮은 계단 오른쪽에 경사로가 있어요.",
        warn: "정문 앞은 횡단보도와 보행로가 끊겨 있어요. 차를 조심하세요.",
        path: [[-12.7, -12.2], [-9, -12.3], [-2, -12], [1, -10.6], [2.6, -8], [4, -5.6], [11.42, -5.6], [11.42, -7.18], [9.42, -7.18], [8, -7]],
      },
    ],
  },
  {
    id: "library",
    goal: "2층 정문",
    arrive: "중앙도서관 2층 정문에 도착했어요.",
    note: "도서관이 있는 지혜의길로 올라가는 길은 모두 급경사예요. 전동휠체어를 권장하고, 수동휠체어는 도와주는 사람과 함께 가세요.",
    steps: [
      ...TO_UPPER,
      ...TO_TOP,
      {
        title: "다솔관 옆 오르막을 올라 지혜의길로 가요",
        warn: "지도에 노란색으로 표시된 급경사로예요.",
        steep: true,
        path: [[-12.7, -12.2], [-12.6, -15], [-11.58, -17.18], [-12.2, -22], [-12, -30], [-9.5, -34.2]],
      },
      {
        title: "지혜의길을 따라 중앙도서관 앞 광장으로 가요",
        warn: "광장은 길가 턱이 높아요. 미카엘관 쪽 끝의 낮춘 턱으로 들어가세요.",
        path: [[-9.5, -34.2], [-5.58, -34.18], [-4, -35.2], [1.5, -35], [4.2, -31.5], [7, -27.5], [26, -27.5], [26, -30], [27, -33.9]],
      },
      {
        title: "계단 오른쪽 경사로를 올라 2층 정문으로 가요",
        warn: "난간이 있지만 다소 가팔라요.",
        path: [[27, -33.9], [33, -34.5], [35.42, -34.5], [35.42, -39.18], [32.6, -39.18]],
      },
    ],
  },
];

export const findRoute = (id: string | null) => ROUTE_GUIDES.find((g) => g.id === id) ?? null;

const metres = (path: RoutePoint[]) => path.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) * 3 : 0), 0);
const round10 = (m: number) => Math.round(m / 10) * 10;
export function routeSummary(g: RouteGuide) {
  const sum = (steps: RouteStep[]) => round10(steps.reduce((m, s) => m + (s.path ? metres(s.path) : 0), 0));
  return { length: sum(g.steps), steep: sum(g.steps.filter((s) => s.steep)), lifts: g.steps.filter((s) => s.lift).length };
}

// 투어 좌표 → 학교 지도 그림(campus-map.ts의 1755×988 기준) 위의 자리
export const onCampusMap = ([x, z]: RoutePoint): RoutePoint => [CAMPUS_MAP.origin[0] + x * CAMPUS_MAP.pxPerUnit, CAMPUS_MAP.origin[1] + z * CAMPUS_MAP.pxPerUnit];
