# 데이터 출처와 라이선스

이 저장소의 코드와 별개로, 투어에 쓰인 데이터와 이미지는 아래 조건을 따릅니다.
화면에는 아래쪽에 `© OpenStreetMap contributors` 링크만 보여 주고, 나머지 출처는 이 문서에만 적습니다. 새 자료를 쓰면 여기에 추가해 주세요.

## OpenStreetMap 파생 데이터 (ODbL 1.0)

`app/src/lib/campus-geo.json`의 건물 윤곽(`buildings`, `wings`, `context`)은
OpenStreetMap 데이터를 좌표 변환하고 다듬은 파생 데이터베이스입니다.

- 출처: © OpenStreetMap contributors — https://www.openstreetmap.org/copyright
- 라이선스: Open Database License 1.0 — https://opendatacommons.org/licenses/odbl/1-0/
- 이 파일을 다시 쓰거나 고쳐 배포할 때도 같은 ODbL 조건과 출처 표기가 필요합니다.

성심컨벤션센터·국제교류관·바오로관·수녀원 윤곽도 같은 OpenStreetMap 자료(Overture Maps 배포본)에서 가져왔습니다.

가공 내용

- 위경도를 투어 좌표(1칸 = 3m)로 바꾸었습니다.
- 미카엘관 윤곽을 본관(`michael`)과 교수연구동(`michael-lab`)으로 나누었습니다(학교 캠퍼스맵 13·14번 위치 기준).
- 층수는 OpenStreetMap 값 대신 현장 확인 값을 씁니다(`app/src/lib/campus-data.ts`). 확인 전인 건물은 "층수 미확정"으로 표시합니다.

## 지형(`elev`)

- `grid`: 출입구 층 사이 높이 차이(김수환관 1층↔4층, 니콜스관 1층↔4층)를 기준으로 만든 단 모양 지형입니다. 화면에서는 층고 3.7m에 맞춰 같은 비율로 늘려 씁니다.
- `trendM`: 실제 지반고의 큰 흐름을 나타내는 완만한 평면입니다(단위 m, 정문 = 0, 최대 기울기 약 3.6%). 화면에서는 `grid`에 더해 씁니다.
  - 고도: AWS Terrain Tiles(Mapzen/Tilezen, SRTM 등 공개 고도 자료 기반), https://registry.opendata.aws/terrain-tiles/
  - 위치 맞춤: Overture Maps 건물 데이터(OpenStreetMap 기반, ODbL)의 위경도와 투어 건물 윤곽 14동을 맞춰 좌표를 변환했습니다(오차 약 4m) 변환식은 `campus-geo.json`의 `geoRef`에 있습니다.
  - 30m 해상도의 지표면 모델이라 건물 지붕 높이가 섞입니다. 그래서 건물 밖 지점만 써서 평면 하나로 맞추고, 출입구 사이 높이 차이는 `grid`를 그대로 따릅니다.
- 실제 지반고와 몇 m씩 다를 수 있으며, 경사 수치 안내에는 쓰지 않습니다.

## 숲(`forest`)

바닥 그림의 녹지 가운데 학교 부지(OpenStreetMap 대학 구역) 안이면서 길·포장면에서 약 4m, 건물에서 약 8m 떨어진 곳에 나무를 배치했습니다.

## 색 참고

지붕 색, 태양광 패널, 운동장(흙)·테니스장(클레이) 색은 위성사진을 눈으로 보고 정했습니다. 사진 자체는 저장소에 넣거나 따라 그리지 않았습니다.

## 학교 자료

- `app/public/assets/campus-map-full.webp`: 가톨릭대학교 배리어프리 캠퍼스맵(대외협력팀, 장애인용 2026-11-30판 PDF를 그림으로 바꿈). 저작권은 가톨릭대학교에 있습니다.
- `app/public/assets/campus-ground.webp`: 위 캠퍼스맵을 바탕으로 한 바닥 그림입니다(포장면, 잔디, 노란 급경사로는 캠퍼스맵 그대로).
  여기에 OpenStreetMap 자료(Overture Maps 배포본, ODbL)의 차도, 운동장·코트, 캠퍼스 밖 주거지 구역을 `geoRef`로 옮겨 그렸습니다.
  운동장은 캠퍼스맵보다 약 25m 남서쪽인 OpenStreetMap 위치에 그렸습니다(건물 윤곽과 같은 자료 기준).
- `app/public/assets/cuk-emblem.png` 및 앱 아이콘: 가톨릭대학교 엠블럼. 저작권은 가톨릭대학교에 있습니다.
- 편의시설 정보: 2023 장애대학생 교육복지지원 실태 자체조사보고서(성심교정), 2026 장애학생지원센터 시설조사·이동경로조사, 2026 배리어프리 현황 점검(학생 제공 사진 포함).
- 건물 안 부서·학과·편의시설(`app/src/lib/inside.ts`): 가톨릭대학교 홈페이지(https://www.catholic.ac.kr/)의 학과·부서·식당·대관 안내와 2026년 공지·채용·입찰 공고, 중앙도서관 층별 이용안내, 2026-12-28 확인.
- AED 위치: 가톨릭대학교 AED 위치 안내(https://www.catholic.ac.kr/ko/campuslife/aed.do), 2026-12-28 확인.
- 도서관 2층 실내: 중앙도서관 층별 이용안내(https://library.catholic.ac.kr/webcontent/info/57)와 2026년 9월 시설조사 사진. 가구 모양은 같은 누리집의 열람실·루멘홀·미디어실·장애인 서비스·기기 안내 사진을 보고 새로 만들었습니다(2026-12-30 확인). 사진은 싣지 않았습니다.
- 첨단학과클러스터 앞 주차장과 학생미래인재관 2층 쪽문 둘레: 2026년 9월 시설조사 사진과 이용자 안내. 위치와 크기는 어림이고 사진은 싣지 않았습니다.
- 밤비노관 3층 휴게실 실내: 2026년 9월 시설조사 사진과 이용자 안내. 치수는 어림입니다.
- 니콜스관 서쪽 길, 다솔길 보도, 밤비노관·다솔관·안드레아관·마리아관 출입구 둘레: 2026년 12월 28일에 직접 찍은 사진. 위치와 크기는 어림이고 사진은 싣지 않았습니다.
- 학과 과잠: 학과별 과잠 시안을 보고 다시 그렸습니다.

학교 자료는 오픈 라이선스가 아니므로 이 저장소 밖에서 다시 쓰려면 학교의 허락이 필요합니다.

## 화면 글꼴

- KoddiUD 온고딕(`app/src/assets/fonts`): 한국장애인개발원. 상업적·비상업적으로 자유롭게 쓸 수 있으나, 글꼴 자체를 팔거나 유통해 이익을 얻는 것과 글꼴 파일을 고치는 것은 제한됩니다.
- 도현(Do Hyeon): 우아한형제들, SIL Open Font License 1.1. 구글 폰트에서 불러옵니다.
- 과잠 글자: Yesteryear, Playball, Kaushan Script, Poppins, Crimson Text, Bebas Neue, Archivo Black, Patrick Hand, Ma Shan Zheng, LXGW WenKai TC, Pinyon Script, Cookie. SIL Open Font License 1.1(https://openfontlicense.org/).

## 계절 음악

- `app/src/assets/bgm`: 봄·여름·가을·겨울 배경음악 네 곡. 사용자가 Suno(https://suno.com/)로 만들어 제공했습니다. 이용 범위는 만들 때의 Suno 요금제 약관을 따릅니다.

## 그 밖의 자료

- 과잠 속 세계지도: Natural Earth, 퍼블릭 도메인(https://www.naturalearthdata.com/).
- 3D 그래픽: three.js, MIT 라이선스(https://threejs.org/).
