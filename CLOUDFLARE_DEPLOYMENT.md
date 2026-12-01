# MATRIX Cloudflare Workers 배포

## 한·영 공개 화면과 자동 번역

- `/en`, `/en/venues`, `/en/engineers`, `/en/resources`는 같은 데이터의 영문
  화면입니다. `proxy.ts`가 언어를 서버 렌더링에 전달하고, 관리자 경로는 한국어로
  유지합니다. 각 공개 페이지에 언어별 canonical/hreflang을 제공합니다.
- `wrangler.jsonc`의 `AI` Workers AI 바인딩과 `TRANSLATION_DB` D1 바인딩을
  함께 배포합니다. 번역용 Supabase Secret Key나 브라우저용 AI 키는 필요 없습니다.
- 최초 설정: `npx wrangler d1 execute matrix-translations --remote --file
  lib/translations/schema.sql --yes`. 이 스키마는 번역 저장소에만 적용하며 기존
  공연장·회원 DB를 변경하지 않습니다. 로컬 D1에도 같은 파일을 적용합니다.
- 기존 D1에도 새 서버 코드를 배포하기 전에 위 스키마를 한 번 적용합니다.
  번역을 64개 묶음에 저장하고, 원문이나 번역이 바뀌면 같은 트랜잭션에서 해당 묶음을
  갱신합니다. 영문 요청은 마지막으로 읽은 이후 바뀐 묶음만 조회합니다.
- 공개 한국어 문구는 영문 조회 시 자동 번역해 저장합니다. AI 입력은 현재 코드의
  공개 문구 또는 익명 공개 조회로 확인되는 공연장·승인·공개 동의된 엔지니어
  정보로 제한합니다. 비공개 프로필과 회원 설정·초안은 번역하지 않습니다.
  공개 영문 사전도 현재 공개 원문으로 필터링합니다.
- 관리자는 기존 Supabase 로그인과 `admin_users` 권한 확인 후 영문 번역을
  수정합니다. 변경한 번역은 다음 영문 페이지 요청부터 사용합니다. 원문이 바뀌면
  새 번역을 만들며, 이전 원문에 대한 수정본을 새 원문에 재사용하지 않습니다.
- 자동 번역은 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`를 사용합니다. 원문별
  원자적 작업 예약으로 중복 생성을 줄이고, 일일 신규 번역 원문 150,000자 한도와
  시간 제한을 둡니다. 실패 시 원문을 유지하며 관리자 화면에서 교정할 수 있습니다.
- 정적 문구와 기존 공개 데이터 일괄 준비: 로컬 Wrangler 로그인 후
  `node --experimental-strip-types scripts/sync-translations.mjs`를 실행합니다.
  이 도구는 macOS의 기존 Wrangler 로그인 정보를 메모리에서만 사용하며 자격
  증명을 번역 데이터나 앱 번들에 기록하지 않습니다. 평소 새 콘텐츠의 자동 번역은
  이 도구 실행 없이 영문 화면 조회로 진행됩니다.
- 개발/빌드 전 원문 수집은 npm의 `predev`, `prebuild`, `prebuild:cloudflare`
  단계에서 자동 실행됩니다. `node --test tests/i18n.test.mjs`로 URL, 원문 키,
  수치·장비명, 변수와 폼 값 보존을 검증합니다.

로컬 Workers 실행 도구가 운영 compatibility date보다 오래된 경우 검증용 설정의
날짜만 낮춰 사용합니다. 운영용 `wrangler.jsonc` 날짜를 로컬 도구에 맞춰 낮추지
않습니다. D1 로컬 파일 경로는 Vite 프로젝트의 `.wrangler/state`와 맞춰야 합니다.

MATRIX는 Next.js App Router 구조를 유지하면서 vinext로 빌드해 Cloudflare Workers에서 실행합니다. Supabase DB, Auth, Storage는 그대로 사용하며 Cloudflare로 데이터를 옮기지 않습니다.

## 1. 준비 사항

1. [Cloudflare Dashboard](https://dash.cloudflare.com/sign-up)에서 계정을 만듭니다.
2. 커스텀 도메인을 Cloudflare에 추가하고 안내받은 네임서버로 변경합니다.
3. 프로젝트를 GitHub repository에 올립니다. `.env.local`, `.dev.vars`, Secret Key가 GitHub에 없는지 반드시 확인합니다.
4. Cloudflare에서 사용할 Worker 이름은 `matrix`입니다. `wrangler.jsonc`의 `name`과 Cloudflare 프로젝트 이름이 같아야 합니다.

## 2. 로컬 확인

Node.js 22 이상이 필요합니다.

```bash
npm ci
cp .dev.vars.example .dev.vars
npm run check:vinext
npm run dev
```

`.dev.vars`에 아래 세 값을 입력합니다. 이 파일은 Git에서 제외됩니다.

```text
NEXT_PUBLIC_SUPABASE_URL=https://프로젝트.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_NAVER_MAP_CLIENT_ID=...
```

프로덕션 Worker와 동일한 방식으로 확인하려면 다음을 실행합니다.

```bash
npm run build:cloudflare
npm run preview:cloudflare
```

## 3. GitHub repository 연결

1. Cloudflare Dashboard → **Workers & Pages**로 이동합니다.
2. **Create application → Import a repository**를 선택합니다.
3. GitHub 연결을 승인하고 MATRIX repository를 선택합니다.
4. Production branch는 `master`, Root directory는 repository 루트로 설정합니다. 운영 기능과 영문 경로 변경을 이 브랜치에도 반영해야 다음 자동 배포에 유지됩니다.
5. Worker 이름을 `matrix`로 설정합니다.
6. Build command는 `npm ci && npm run build:cloudflare`로 설정합니다.
7. Deploy command는 `npm run deploy:cloudflare:built`로 설정합니다.
8. 저장하면 Cloudflare가 첫 빌드를 실행합니다.

다른 브랜치의 커밋은 preview version으로 업로드할 수 있습니다. Production branch를 바꾸려면 **Settings → Build**에서 변경합니다.

## 4. 환경변수 등록

Cloudflare의 build-time 변수와 Worker runtime 변수는 서로 다릅니다. 다음 공개 변수 세 개는 빌드와 런타임 양쪽에 동일하게 등록하는 것이 가장 안전합니다.

| 변수 | 공개 여부 | Build Variables | Runtime Variables |
|---|---|---:|---:|
| `NEXT_PUBLIC_SUPABASE_URL` | 공개 | 등록 | 등록 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 공개 | 등록 | 등록 |
| `NEXT_PUBLIC_NAVER_MAP_CLIENT_ID` | 공개 | 등록 | 등록 |

### Build Variables

Worker → **Settings → Build → Build Variables and Secrets**에서 세 값을 등록합니다. `NEXT_PUBLIC_*` 값은 브라우저 번들에 포함될 수 있으므로 비밀값으로 취급하지 않습니다.

### Runtime Variables

Worker → **Settings → Variables & Secrets**에서도 같은 세 값을 추가합니다. Supabase의 RLS가 쓰기 권한을 보호하므로 Publishable Key는 공개되어도 됩니다.

### Cloudflare에 등록하지 않는 값

다음 값은 로컬 데이터 관리·geocoding 스크립트에서만 사용합니다.

- `SUPABASE_SECRET_KEY`
- `NAVER_MAPS_GEOCODING_CLIENT_ID`
- `NAVER_MAPS_GEOCODING_CLIENT_SECRET`

이 값들은 Worker, GitHub, `wrangler.jsonc`, `NEXT_PUBLIC_*` 변수에 넣지 않습니다. 로컬 `.env.local`에만 보관합니다.

## 5. 첫 배포 확인

### 공개 데이터와 공연장 사진 최적화

- 공연장 상세는 `slug`로 한 곳만 조회합니다. 공개 공연장·소개·엔지니어 조회는 익명 전용 클라이언트를 사용하며 5분간 캐시합니다. Workers Cache API를 사용할 수 있으면 데이터센터별로 재사용하고, 사용할 수 없으면 제한된 메모리 캐시로 동작합니다. 별도 KV나 유료 서비스 등록은 필요 없습니다.
- 로그인·관리자 조회·쓰기 요청에는 이 캐시를 사용하지 않습니다. 공개 정보 수정·승인·비공개 전환은 공개 화면에 최대 5분 뒤 반영될 수 있습니다. 관리자 편집 화면은 기존대로 즉시 조회합니다.
- 캐시 만료나 새 배포로 관리자 화면을 강제 새로고침하지 않습니다. 작성 내용은 입력할 때마다 계정·공연장별로 브라우저에 임시저장하고, 저장하지 않은 관리자 폼에서 창을 닫거나 전체 페이지를 이동할 때 브라우저 확인을 표시합니다. 알림을 눌러도 이미 열려 있는 관리자 창은 새로 이동시키지 않고 포커스만 줍니다. 기존 임시저장 키와 형식을 유지합니다.
- 빌드 때 공개된 `venue-images` 사진을 읽어 320/640/1280/1920px WebP 정적 파일을 생성합니다. 실제로 원본보다 작아지는 크기만 사용하며, 화면 폭에 맞는 파일을 브라우저가 선택합니다. Supabase 원본은 수정하지 않습니다. 빌드에는 위의 공개 Supabase 변수 두 개가 필요합니다.
- 사진 목록·개별 다운로드·변환에 실패한 경우와 외부 이미지, 애니메이션은 원본 URL로 표시합니다. 빌드 로그의 `[public-images]`에 성공/실패 수와 카드용 전송 크기를 표시합니다. 한 빌드에 최대 500장을 처리합니다.
- 새로 추가한 사진은 다음 빌드 전까지 원본 URL로 표시됩니다. 관리자 공연장 사진 업로드·교체 시에는 브라우저에서 긴 변 1600px 이하로 줄이고 WebP로 압축합니다. 작은 원본이 변환본보다 작으면 원본을 유지합니다.
- 생성 이미지는 `public/optimized-venue-images/`에 저장되고 빌드 산출물에 포함됩니다. Git에는 추가하지 않습니다. 빌드 다운로드 캐시는 `node_modules/.cache/matrix-photos/`에서 하루 단위로 재사용합니다.

Cloudflare build 로그에서 다음 두 단계가 성공해야 합니다.

1. `vinext build`가 `dist/client`과 `dist/server`를 생성
2. Wrangler가 생성된 `dist/server/wrangler.json`으로 Worker 배포

배포가 끝나면 Cloudflare가 제공한 `https://matrix.<계정>.workers.dev` 주소를 엽니다.

로컬에서 직접 배포하려면 다음 방법도 사용할 수 있습니다.

```bash
npx wrangler login
npm run deploy:cloudflare
```

로그인 후 계정 선택이 모호하면 `CLOUDFLARE_ACCOUNT_ID`를 로컬 환경변수로 설정합니다. API Token은 Git이나 프로젝트 파일에 저장하지 않습니다.

## 6. 커스텀 도메인 연결

1. Cloudflare Dashboard → **Workers & Pages → matrix**로 이동합니다.
2. **Settings → Domains & Routes → Add → Custom Domain**을 선택합니다.
3. 사용할 도메인 또는 서브도메인을 입력합니다. 예: `matrix.example.com`.
4. Cloudflare가 Worker용 DNS record와 SSL 인증서를 자동 생성하는 것을 확인합니다.

해당 hostname에 기존 A, AAAA, CNAME record가 있으면 Custom Domain을 추가하기 전에 충돌하는 record를 정리해야 합니다. Cloudflare가 DNS record를 자동 생성했다면 동일한 record를 수동으로 다시 만들지 않습니다.

## 7. 외부 서비스 도메인 갱신

커스텀 도메인이 열리면 다음 두 곳을 갱신합니다.

1. Naver Cloud Platform의 Web Dynamic Map 허용 Web Service URL에 `https://커스텀도메인`을 추가합니다.
2. Supabase Dashboard → **Authentication → URL Configuration**에서 Site URL을 커스텀 도메인으로 설정하고 필요한 redirect URL을 추가합니다.

기존 `workers.dev` 주소를 preview나 비상 접속용으로 사용할 예정이면 함께 허용해 둡니다.

## 8. 배포 후 테스트

- 메인 목록에 공연장 8개가 표시되는지 확인
- 필터와 목록/지도 전환 확인
- 검증된 Marker와 실제 주소 대조
- 공연장 상세페이지 확인
- `/admin` 로그인과 관리자 권한 확인
- 공연장 수정 후 재배포 없이 즉시 반영되는지 확인
- 이미지 업로드·삭제 확인
- 로그아웃 상태에서 쓰기 작업이 거부되는지 확인
- 모바일 화면과 브라우저 콘솔 오류 확인
- `workers.dev`와 커스텀 도메인에서 모두 정적 파일이 정상 로딩되는지 확인

## 9. Rollback

### Cloudflare Dashboard

1. **Workers & Pages → matrix → Deployments**로 이동합니다.
2. 정상 동작했던 이전 version을 선택합니다.
3. **Rollback**을 실행해 해당 version에 100% 트래픽을 돌립니다.

### Wrangler

```bash
npx wrangler rollback
```

코드 rollback은 Supabase 데이터를 되돌리지 않습니다. 관리자 화면에서 변경한 DB 데이터까지 복구해야 한다면 Supabase 백업 또는 별도 SQL 복구가 필요합니다.

GitHub의 잘못된 commit도 `git revert`로 되돌린 뒤 `master`에 push하면 새 정상 배포를 만들 수 있습니다.

## 10. 자주 발생하는 문제

- **환경변수 누락:** Build Variables와 Runtime Variables 양쪽을 확인합니다.
- **지도 미표시:** Naver Maps 허용 URL에 현재 origin이 등록됐는지 확인합니다.
- **관리자 로그인 실패:** Supabase Site URL, redirect URL, 관리자 UID를 확인합니다.
- **Worker 이름 오류:** Cloudflare 프로젝트 이름과 `wrangler.jsonc`의 `matrix`가 같은지 확인합니다.
- **Custom Domain 추가 실패:** 같은 hostname의 기존 CNAME/A record 충돌을 확인합니다.
- **Build 성공 후 흰 화면:** `dist/server/wrangler.json`을 사용해 배포했는지 확인합니다.

공식 참고 문서:

- [vinext Cloudflare 배포](https://github.com/cloudflare/vinext#cloudflare-workers)
- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Workers 환경변수와 Secret](https://developers.cloudflare.com/workers/configuration/environment-variables/)
- [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Workers Rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## 관리자 웹 푸시

웹 푸시는 `matrix-admin-push` Worker의 1분 간격 Cron과 Supabase의 비공개 알림 대기열을 사용합니다. `20261025000000_admin_web_push.sql`을 적용하면 엔지니어 등록·수정 및 공연장 정정 요청이 새로 `pending` 상태가 될 때 구독한 관리자 기기마다 전송 작업이 생성됩니다. 초안이나 기존 대기 요청의 반복 저장은 알리지 않습니다.

- 앱 배포: `npm run build:cloudflare` 후 `npm run deploy:cloudflare:built`
- 알림 Worker 배포: `npm run deploy:push`
- 알림 Worker Secret: `PUSH_QUEUE_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
- `PUSH_QUEUE_TOKEN`의 SHA-256 해시만 `matrix_private.admin_push_config`에 저장합니다. 이 토큰은 알림 대기열 처리 전용이며 일반 회원·공연장 데이터에 접근할 수 없습니다. Supabase Secret Key는 계속 로컬에만 둡니다.
- 브라우저 공개 키는 `public/admin-push-config.json`에 있습니다. VAPID 키를 교체하면 기존 기기는 알림을 끈 뒤 다시 켜서 재구독해야 합니다.
- 개인 키와 토큰은 Git에 넣지 않습니다. 초기 배포에 사용한 키는 무시되는 `.sites-runtime/admin-push-secrets.json`에 보관되어 있습니다.

아이폰·아이패드는 iOS/iPadOS 16.4 이상에서 Safari로 관리자 화면을 열고 공유 → 홈 화면에 추가합니다. 추가한 MATRIX 아이콘에서 관리자 로그인 후 운영 대시보드의 **알림 켜기**를 누르고 권한을 허용합니다. **테스트 알림**은 일반적으로 1분 이내 발송되며 네트워크·집중 모드·OS 알림 설정에 따라 수신이 지연되거나 무음 처리될 수 있습니다. 기기마다 별도 설정이 필요합니다.

전송 실패는 재시도하고 404/410으로 만료된 구독은 정리합니다. 로그아웃하거나 이 기기의 알림을 끄면 구독과 남은 작업을 제거하며, 관리자 권한을 삭제해도 해당 관리자의 구독과 작업이 제거됩니다. 잠금 화면에는 신청자의 이름·이메일·제보 내용을 싣지 않습니다.

검증: `node --test tests/admin-web-push-db.test.mjs tests/admin-push-sw.test.mjs` 및 `npx tsx --test tests/admin-push-worker.test.ts`.
