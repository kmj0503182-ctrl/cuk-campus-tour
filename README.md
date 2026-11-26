# cuk-campus-tour — Cloudflare 배포 안내

힉스필드에서 독립한 버전입니다. `main` 브랜치에 푸시하면 GitHub Actions가 Cloudflare Workers에 자동 배포합니다.
앱 코드는 `app/` 폴더에 있습니다.

## 처음 한 번만: 자동 배포 준비

1. **Cloudflare 가입** (무료): https://dash.cloudflare.com/sign-up — 가입 후 **Workers & Pages**를 한 번 열어 `xxx.workers.dev` 주소를 만들어 두세요.
2. **Account ID 복사**: Workers & Pages 화면 오른쪽의 *Account ID*.
3. **API 토큰 만들기**: https://dash.cloudflare.com/profile/api-tokens → Create Token → **Edit Cloudflare Workers** 템플릿 → *Permissions*에 `Account / D1 / Edit` 추가 → Create.
   (작은 책방 때 만든 토큰이 있으면 그대로 써도 됩니다.)
4. **깃허브에 등록**: 이 저장소 → Settings → Secrets and variables → Actions → New repository secret

   | 이름 | 값 | 필요 여부 |
   |---|---|---|
   | `CLOUDFLARE_API_TOKEN` | 3번 토큰 | 필수 |
   | `CLOUDFLARE_ACCOUNT_ID` | 2번 Account ID | 필수 |


5. **Actions** 탭 → *Deploy to Cloudflare* → **Run workflow**. 끝나면 `https://cuk-campus-tour.<내 이름>.workers.dev`에서 열립니다.
데이터베이스는 첫 배포 때 자동으로 만들어지고, `app/migrations`의 표 구조가 적용됩니다.

## 커서에서 고치기

```bash
cd app
bun install
bun run dev        # 로컬 미리보기
bun run typecheck  # 올리기 전 오류 확인
```
