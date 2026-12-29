// 고를 수 있는 계절. 3D 라이브러리를 쓰지 않는 화면 쪽에서도 불러요
export const SEASONS = [
  { id: "spring", name: "봄" },
  { id: "summer", name: "여름" },
  { id: "autumn", name: "가을" },
  { id: "winter", name: "겨울" },
] as const;
export type Season = (typeof SEASONS)[number]["id"];

export function seasonOf(date: Date): Season {
  const m = date.getMonth() + 1;
  return m < 3 || m === 12 ? "winter" : m < 6 ? "spring" : m < 9 ? "summer" : "autumn";
}
