// 과잠 고르기에 쓰는 학과 목록. outfit이 있는 학과만 고를 수 있고, 나머지는 "준비 중"으로 보여요.
export type VarsityId =
  | "special-edu"
  | "medbio"
  | "ice"
  | "public"
  | "biotech"
  | "business"
  | "chinese"
  | "international"
  | "energy"
  | "philosophy"
  | "space"
  | "bmsw"
  | "ai"
  | "computer"
  | "clothing"
  | "economics"
  | "social"
  | "korean"
  | "liberal"
  | "data"
  | "tax"
  | "accounting"
  | "psychology"
  | "japanese"
  | "english"
  | "child"
  | "math"
  | "french"
  | "physics"
  | "history"
  | "law"
  | "bmce"
  | "chemistry"
  | "biologics"
  | "aibme"
  | "itf"
  | "intl-business"
  | "food"
  | "sociology"
  | "music"
  | "pharmacy";
export type OutfitId = "school" | VarsityId;
export type Department = { name: string; outfit?: VarsityId };

// 가톨릭대학교 홈페이지 "입학·교육 > 대학" 메뉴의 분류와 순서를 따랐어요 (2026년 12월 확인).
// https://www.catholic.ac.kr/ko/academics/edu_undergraduate1.do
// 간호대학, 의과대학, 신학대학은 넣지 않아요.
export const COLLEGES: { name: string; departments: Department[] }[] = [
  {
    name: "인문사회계열",
    departments: [
      { name: "국어국문학과", outfit: "korean" },
      { name: "철학과", outfit: "philosophy" },
      { name: "국사학과", outfit: "history" },
      { name: "영어영문학부", outfit: "english" },
      { name: "중국언어문화학과", outfit: "chinese" },
      { name: "일어일본문화학과", outfit: "japanese" },
      { name: "프랑스어문화학과", outfit: "french" },
      { name: "사회복지학과", outfit: "social" },
      { name: "심리학과", outfit: "psychology" },
      { name: "사회학과", outfit: "sociology" },
      { name: "아동학과", outfit: "child" },
      { name: "특수교육과", outfit: "special-edu" },
      { name: "국제학부", outfit: "international" },
      { name: "법학과", outfit: "law" },
      { name: "경제학과", outfit: "economics" },
      { name: "행정학과", outfit: "public" },
      { name: "글로벌경영학과" },
      { name: "한국어문화학과" },
    ],
  },
  {
    name: "자연공학계열",
    departments: [
      { name: "화학과", outfit: "chemistry" },
      { name: "수학과", outfit: "math" },
      { name: "물리학과", outfit: "physics" },
      { name: "에너지환경공학과", outfit: "energy" },
      { name: "공간디자인·소비자학과", outfit: "space" },
      { name: "의류학과", outfit: "clothing" },
      { name: "식품영양학과", outfit: "food" },
    ],
  },
  {
    name: "예체능계열",
    departments: [
      { name: "음악과", outfit: "music" },
      { name: "성악과" },
      { name: "예술미디어융합학과" },
    ],
  },
  {
    name: "경영대학",
    departments: [
      { name: "경영학과", outfit: "business" },
      { name: "회계학과", outfit: "accounting" },
      { name: "국제경영학과", outfit: "intl-business" },
      { name: "세무회계금융학과", outfit: "tax" },
      { name: "IT파이낸스학과", outfit: "itf" },
    ],
  },
  {
    name: "바이오헬스융합대학",
    departments: [
      { name: "생명공학과", outfit: "biotech" },
      { name: "바이오메디컬화학공학과", outfit: "bmce" },
      { name: "바이오로직스공학부", outfit: "biologics" },
      { name: "AI의공학과", outfit: "aibme" },
      { name: "의생명과학과", outfit: "medbio" },
      { name: "바이오메디컬소프트웨어학과", outfit: "bmsw" },
    ],
  },
  {
    name: "AI전자정보융합대학",
    departments: [
      { name: "컴퓨터정보공학부", outfit: "computer" },
      { name: "미디어기술콘텐츠학과" },
      { name: "정보통신전자공학부", outfit: "ice" },
      { name: "인공지능학과", outfit: "ai" },
      { name: "데이터사이언스학과", outfit: "data" },
    ],
  },
  {
    name: "자유전공",
    departments: [{ name: "자유전공학부", outfit: "liberal" }],
  },
  {
    name: "약학대학",
    departments: [{ name: "약학과", outfit: "pharmacy" }],
  },
];

/** 과잠이 준비된 학과만 찾아 줘요 */
export function findDepartment(name: string | null | undefined): Required<Department> | null {
  for (const college of COLLEGES)
    for (const { name: found, outfit } of college.departments)
      if (found === name && outfit) return { name: found, outfit };
  return null;
}
