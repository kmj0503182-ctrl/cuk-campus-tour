# 성심교정 3D 투어

가톨릭대학교 성심교정을 **로우폴리 3D로 걸어 다니며 건물과 이동 경로를 살펴보는** 온라인 캠퍼스 투어입니다.
언덕 위 캠퍼스가 낯선 신입생과 장애학생이 계단을 피해 이동하는 길을 미리 볼 수 있도록 만들었습니다.

- 바로가기: https://cuk-campus-tour.kmj0503182.workers.dev/

## 주요 기능

- **3D 캠퍼스**: 건물 위치, 층수, 지형의 높낮이를 반영한 캠퍼스 (낮·노을 분위기)
- **건물 안내**: 건물별 편의시설과 접근성 정보, 2026 시설조사 메모
- **엘리베이터 경로**: 정문에서 김수환관 엘리베이터를 타고 윗길 건물로 이어지는 길
- **급경사로 표시**: 전동휠체어를 권장하는 급한 경사로를 노란색으로 표시
- **전체 지도**: 캠퍼스맵 위에서 내 위치 확인
- **응원 메모**: 성당 앞 광장에 메모를 남기고 읽기

## 투어에 담긴 곳

<!-- 자동 생성 시작: scripts/update-readme.mjs -->
<!-- 자동 생성 끝 -->

## 사용 방법

| 하고 싶은 것 | 방법 |
| --- | --- |
| 걷기 | 바닥을 클릭하거나 터치, PC는 W A S D 또는 방향키 |
| 둘러보기 | 화면을 드래그 |
| 확대·축소 | 마우스 휠, 두 손가락 벌리기·오므리기 |
| 건물 안내 보기 | 건물을 누르거나 '건물 바로가기'에서 선택 |

> 학생이 만든 투어라 실제 배치나 경사와 다를 수 있습니다. 층수를 확인하지 못한 건물은 "층수 미확정"으로 표시합니다.

## 사용 기술

- 3D: Three.js
- 화면·서버: React 19, TypeScript, TanStack Start, Tailwind CSS
- 데이터베이스·배포: Cloudflare D1(응원 메모), Cloudflare Workers, GitHub Actions

## 개발과 배포

```bash
cd app
bun install
bun run build && bunx wrangler@4 dev --local  # 로컬에서 확인
bun run typecheck                             # 올리기 전 오류 확인
```

`main` 브랜치에 푸시하면 GitHub Actions가 Cloudflare Workers에 자동 배포합니다. 처음 준비하는 방법은 [DEPLOY.md](./DEPLOY.md)에 있습니다.

## 자료 출처

지도 데이터는 © OpenStreetMap contributors (ODbL)입니다. 캠퍼스맵과 엠블럼의 저작권은 가톨릭대학교에 있습니다. 자세한 조건은 [DATA_LICENSE.md](./DATA_LICENSE.md)에 있습니다.

## 만든 사람

김민주 · 가톨릭대학교 사회복지학과 ([GitHub](https://github.com/kmj0503182-ctrl))
장애학생지원센터 직무인턴으로 활동하며 만들었습니다.
