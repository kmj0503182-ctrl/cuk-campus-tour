// 과잠 고르기에 쓰는 학과 목록. outfit이 있는 학과만 고를 수 있고, 나머지는 "준비 중"으로 보여요.
export type OutfitId = "school" | "special-edu";
export type Department = { name: string; outfit?: Exclude<OutfitId, "school"> };

// 가톨릭대학교 홈페이지 "입학·교육 > 대학" 메뉴의 분류와 순서를 따랐어요 (2026년 12월 확인).
// https://www.catholic.ac.kr/ko/academics/edu_undergraduate1.do
// 의과대학과 신학대학 페이지에는 학과 이름이 따로 없어 통용되는 이름을 적었어요.
export const COLLEGES: { name: string; departments: Department[] }[] = [
  {
    name: "인문사회계열",
    departments: [
      { name: "국어국문학과" },
      { name: "철학과" },
      { name: "국사학과" },
      { name: "영어영문학부" },
      { name: "중국언어문화학과" },
      { name: "일어일본문화학과" },
      { name: "프랑스어문화학과" },
      { name: "사회복지학과" },
      { name: "심리학과" },
      { name: "사회학과" },
      { name: "아동학과" },
      { name: "특수교육과", outfit: "special-edu" },
      { name: "국제학부" },
      { name: "법학과" },
      { name: "경제학과" },
      { name: "행정학과" },
      { name: "글로벌경영학과" },
      { name: "한국어문화학과" },
    ],
  },
  {
    name: "자연공학계열",
    departments: [
      { name: "화학과" },
      { name: "수학과" },
      { name: "물리학과" },
      { name: "에너지환경공학과" },
      { name: "공간디자인·소비자학과" },
      { name: "의류학과" },
      { name: "식품영양학과" },
    ],
  },
  {
    name: "예체능계열",
    departments: [
      { name: "음악과" },
      { name: "성악과" },
      { name: "예술미디어융합학과" },
    ],
  },
  {
    name: "경영대학",
    departments: [
      { name: "경영학과" },
      { name: "회계학과" },
      { name: "국제경영학과" },
      { name: "세무회계금융학과" },
      { name: "IT파이낸스학과" },
    ],
  },
  {
    name: "바이오헬스융합대학",
    departments: [
      { name: "생명공학과" },
      { name: "바이오메디컬화학공학과" },
      { name: "바이오로직스공학부" },
      { name: "AI의공학과" },
      { name: "의생명과학과" },
      { name: "바이오메디컬소프트웨어학과" },
    ],
  },
  {
    name: "AI전자정보융합대학",
    departments: [
      { name: "컴퓨터정보공학부" },
      { name: "미디어기술콘텐츠학과" },
      { name: "정보통신전자공학부" },
      { name: "인공지능학과" },
      { name: "데이터사이언스학과" },
    ],
  },
  {
    name: "자유전공",
    departments: [
      { name: "자유전공학부" },
    ],
  },
  {
    name: "약학대학",
    departments: [
      { name: "약학과" },
    ],
  },
  {
    name: "간호대학",
    departments: [
      { name: "간호학과" },
    ],
  },
  {
    name: "의과대학",
    departments: [
      { name: "의예과·의학과" },
    ],
  },
  {
    name: "신학대학",
    departments: [
      { name: "신학과" },
    ],
  },
];

/** 과잠이 준비된 학과만 찾아 줘요 */
export function findDepartment(name: string | null | undefined): Required<Department> | null {
  for (const college of COLLEGES)
    for (const { name: found, outfit } of college.departments) if (found === name && outfit) return { name: found, outfit };
  return null;
}
