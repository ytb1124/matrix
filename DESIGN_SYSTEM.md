# MATRIX Design System

## Korean and English public pages — 2026-10-31

Public URLs have Korean defaults and explicit `/en` equivalents. The KO / EN
control preserves the current page, search filters and fragment. Admin routes
remain Korean. Use professional live-production vocabulary: venue hire, house
engineer, visiting engineer, load-in, FOH, PA and backline. Prices stay in KRW;
event timestamps remain Korea Standard Time. Venue details offer the original
Korean address for taxis/navigation alongside the translated address.

`build/localized-ui.ts` converts public rendered text and display attributes to
React translation components on every dev/build. It preserves input/option
values, IDs, URLs, event handlers and technical model numbers. It does not alter
DOM nodes after rendering. `scripts/collect-translations.mjs` collects current
source text and placeholder templates before dev/build, so new public UI copy
participates without duplicating an English page. Keep locale-specific responsive
adjustments in `app/language.css`; the two languages share the same page layout.

Curated English is in `lib/translations/seed.en.json`; generated static UI copy
is in `generated.en.json`. Dynamic public descriptions are translated on their
first English display and stored in D1. Admin → 영문 번역 allows editing the
current English text. Authenticated admin edits take precedence and AI cannot
overwrite them. Changed Korean source text gets a new translation key, avoiding
reuse of stale manual translations. Pending/failed translations retain the
original and show a status instead of inventing missing technical information.
PDFs, photographs and embedded text in images remain original attachments.

## Service introduction — 2026-10-24

`/` opens a compact search landing page with a venue photo and links to the two directories, Audio Toolkit and recommended sites. `/about` retains the adapted `components/matrix-intro` introduction. Preserve
the existing `SiteHeader`, `SiteFooter`, logo and site font. The page uses a white
canvas, charcoal text, neutral borders, 6px buttons and restrained rust accents
(`#b84527`). Keep its CSS in `MatrixIntro.module.css`; its Three.js palette lives
in `scene/palette.ts`. Do not apply introduction styles to search or admin pages.

The scroll story turns scattered information into the MATRIX grid and a stage.
Its sticky layers reserve the shared header's 64px height. Mobile uses lower
rendering quality; WebGL failure has a 2D fallback and reduced-motion rendering
uses still scenes. The exploration panel uses current public registered data,
with the same filters, comparison and 3D highlighting. Its scrollable rows preserve
the panel's proportions as registrations grow. Do not substitute example data or
invent missing capacities, equipment, sources or confirmation dates.

The hero's first line identifies engineers and artists preparing performances.
Its opening description credits the four audio-production students and states
that MATRIX is a nonprofit project.

Exploration rows pair text with registered photographs: 72×52px venue thumbnails
and 52px circular engineer profiles. Comparison selectors show 96px-high venue
covers. Keep the row selection and 3D highlights on the same outer controls.
Photos reserve their dimensions and load lazily; missing/failed images have a
neutral fallback. Match the cover order used by the venue directory.

MATRIX는 공연장을 빠르게 찾고 기술 조건을 비교하는 검색 도구다. 화면은 흰색과 중성 회색을 중심으로 구성하고, 선택·강조에만 오렌지색을 사용한다. 장식보다 정보 우선순위와 조밀한 탐색 흐름을 우선한다.

## Typography

- Font family: `Pretendard Variable`, Pretendard, Apple SD Gothic Neo, system sans-serif
- Size scale: 12 / 13 / 14 / 16 / 18 / 22 / 28 / 36px
- Weight scale: 400 body, 500 metadata, 600 controls, 700 venue names, 800 page headings
- Body: 14–16px, line-height 1.55
- Labels and metadata: 12–13px. 12px 미만은 사용하지 않는다.

## Spacing

- Base unit: 4px
- Scale: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48px
- 카드 내부 여백: desktop 16px, mobile 14px
- 섹션 간격: 24–32px

## Surfaces and Borders

- Page: `#f6f6f4`
- Primary surface: `#ffffff`
- Text: `#151515`; secondary `#666666`
- Accent: `#ff4f24`; selected background `#fff1ec`
- Border: 1px solid `#dededb`
- Radius: controls 6px, cards 8px, dialogs/sheets 12px
- Shadow: 메뉴·모달·sticky overlay에만 제한적으로 사용

## Layout

- Container width: max 1600px, desktop side padding 28px, mobile 16px
- Header height: 64px desktop, 56px mobile
- Search bar: 46px high, max 680px
- Filter chip: 38px high, 6px radius
- Venue card image: 16:10
- List grid: 2 columns ≥768px, 3 columns ≥1180px, 4 columns ≥1480px
- Map split: list 38%, map 62%; minimum desktop map height 620px
- Detail page: content 1fr + 320px aside at ≥1024px

## Breakpoints

- Mobile: `< 768px`
- Tablet: `768–1179px`
- Desktop: `1180–1479px`
- Wide desktop: `≥1480px`

## Component States

- Hover: border darkens and venue name changes to accent; no lift animation
- Selected: accent border plus pale accent background
- Disabled: 45% opacity, no pointer interaction
- Focus: 2px accent outline with 2px offset
- Loading: preserve layout and show plain skeleton blocks
- Empty/error: concise inline notice; no decorative illustration

## Key Components

- Header: logo, integrated search, admin link. No marketing copy.
- Filter row: sticky below header; region, day basis, price range, technical filters, list/map toggle.
- Venue card: large image/placeholder, venue name, single normalized area, capacity when known, day-based price, engineer, console, up to two equipment labels.
- Map view: desktop split list/map; mobile switches to full map. Markers appear only for verified coordinates.
- Detail sections: jump links lead to Rental, Space, Equipment and Sources. Show one booking action and list the venue’s contact information beside the details. Show the calculator only when there is a published base price.

## Engineer directory and public profiles — 2026-10-18

`/engineers` uses the same marketplace CSS as `/venues`. The source of truth
for header, search, filters, title and card typography is `app/globals.css`,
not a separate engineer palette. `app/engineer-directory.css` adds only the
engineer-specific density, grid and public profile layout.

- White canvas `#ffffff`, primary text `#171717`, secondary text `#65625d`, borders `#deddd9`.
- Reuse `market-header`, `market-header-inner`, `market-logo`, `market-search`, and `SiteNav`.
- Reuse the pill-shaped `market-filter-control` and `market-filter-more` controls.
- Search remains inside the header; filters are sticky beneath it; use the shared compact result heading and sort select.
- Content width 1680px including 32px side padding, aligned with the venue marketplace.
- Four compact photo cards per row at every viewport width, matching the supplied screenshot. Preserve 16:9 photos, borderless cards, and image/name/role/credit order.
- Below 768px, reduce gutters and type sizes while retaining the same four-column composition. Never switch this directory to horizontal rows or fewer columns.
- Display name, region/career, roles, introduction, skills and credits in that order. Omit absent optional fields; do not reserve large empty sections.
- Preserve real public data, image fallbacks, visible keyboard focus, live result counts and an actionable empty state.
- Search covers names, regions, roles, skills, genres, equipment, credits and venues. Derive role and genre options from public profiles. Role matching ignores case and whitespace.
- Career filter excludes unknown careers when a minimum is selected; career sort puts unknown careers last.
- Public profile detail uses the same white/neutral palette, with compact ruled sections and a responsive summary aside.

Reference: [SoundBetter mixing engineer directory](https://soundbetter.com/s/mixing-engineers),
inspected directly for its multi-column image/name/role/credit ordering. MATRIX's
venue marketplace remains the visual source of truth for shared controls and typography.


## Registration and administration

`components/workspace-header.tsx` reuses the venue marketplace header, search,
navigation and filter-pill styles. Its search submits a normal GET request to
`/venues?q=...`. `app/workspace-ui.css` is scoped to `.workspace-page` so public
venue layouts keep their existing styles.

- Routes: `/engineers/me` and `/admin`, including venue editing, engineer editing, registration reviews, profile-update reviews and correction requests.
- Shared white canvas, neutral gray borders, restrained typography, pill-shaped actions and visible black focus outlines.
- Authentication entry, profile fields, image controls and save actions use the same input/button rules.
- Form sections use consistent spacing and thin dividers; tablet/mobile stack form fields and admin panels without changing the public directory's four-column rule.
- Permission checks, consent/status handling, Supabase operations and storage remain in their existing components.
- Protected UI layouts can be reviewed locally with isolated example data at port 5174; the fixture lives under ignored `.codex/ui-review` and has no backend writes or production route.

## Admin overview — 2026-10-20

`/admin` opens on an operational dashboard after the existing admin permission check.
The overview adapts Tailwind Admin's MIT card composition and theme tokens, scoped in
`app/admin/dashboard.css`: primary `#5d87ff`, secondary `#49beff`, ink `#2a3547`,
borders `#dfe5ef`, 10px card radius, and pale neutral page background. Keep MATRIX's
Korean font and existing editor layouts. Attribution is in `vendor/tailwind-admin`.

- Four summary cards; a traffic chart/setup state and review queue; recent venue edits;
  member placeholders and connected admin-login history. Cards and review rows navigate to existing editors.
- Use exact Supabase counts, not the length of capped row responses. Failed reads show
  an unavailable state; zero appears only for a successful empty count.
- Member features have no numbers, timestamps or example identities until connected. Admin logins use verified server records.
- Traffic means aggregate public page views, not unique visitors. No placeholder chart data.
- Display all operational timestamps in Asia/Seoul; provide an accessible daily chart table.
- Below 1180px use a single content column, with two summary cards per row. On mobile
  retain readable spacing, horizontal overflow inside the recent-edits table only, and
  the existing responsive admin navigation.

### Connected admin login history — 2026-10-20

The admin login card now shows the latest actual sign-in (account name/email and
KST timestamp) plus a scrollable table of the latest 20 entries. `기존 기록` marks
the single latest Auth timestamp imported per existing administrator; `로그인`
marks subsequent server-captured sign-ins. Do not imply a historical record is
an active/online session. Distinguish read errors, loading and an empty history.
Member statistics remain in the existing unnumbered preparation state.

### Admin change history — 2026-10-20

Administrators display as `이름 (이메일)` in both login and edit history. Named identities
come from protected DB rows, not a public client-side account list or editable request data.
A full-width recent-change card shows five events; the sidebar's 수정 기록 view supports
20-row pagination, entity type and entity-name search. Expand each event to compare
Korean-labeled before/after values. Preserve zero/false values and wrap long text/JSON;
confine horizontal overflow to the diff table. Keep member statistics in preparation state.

### 찜 버튼과 내 목록

공연장·엔지니어 사진 오른쪽 위에 독립된 44px 하트 버튼을 배치합니다. 사진 링크나 갤러리 버튼 안에 중첩하지 않습니다. 기본 상태는 흰 테두리, 저장 상태는 분홍색 채움이며 `aria-pressed`로 상태를 전달합니다. 공연장 비교 버튼은 사진 오른쪽 아래에 배치합니다. 비로그인 클릭은 카카오 로그인 안내 대화상자를 열며, 닫을 때 원래 하트로 포커스를 돌립니다. 내 계정의 ‘찜한 목록’은 공연장·엔지니어 탭, 최근 저장순 카드, 빈 목록·로딩·실패 상태를 제공합니다.

### 모바일 화면 안정성

공통 모바일 조정은 `app/mobile.css`에서 관리합니다. 작은 화면의 상단 메뉴는 계정 액션과 44px 전체 메뉴 버튼을 사용하고, 전체 메뉴·로그인·필터 대화상자는 헤더보다 위에 표시합니다. 검색 목록은 고정 헤더 높이를 본문 여백에 중복 계산하지 않으며 일반 문서 흐름으로 배치합니다. 480px 미만의 카드 목록은 한 열로 표시합니다. 320px 세로 화면과 844px의 낮은 가로 화면을 모두 확인합니다.

소개 페이지 모바일 본문에는 스크롤 진행률에 따른 숨김·고정을 적용하지 않습니다. 3D는 별도 영역에서 장면 선택으로 체험하고, 사진·문장·CTA와 겹치지 않게 합니다. 데스크톱의 스크롤 3D 장면은 유지합니다.

### 자료실 — 2026-11-03

자료실과 공연장 찾기는 `components/marketplace/header.tsx`의 `MarketplaceHeader`를 공유합니다. 헤더 높이·검색창·로고·메뉴·언어 버튼의 위치를 개별 페이지에서 재정의하지 않습니다. 자료실 검색창은 공연장 검색으로 연결합니다.

자료실은 흰 배경과 중립색 텍스트, 검색 목록과 같은 좌우 여백·글자 크기·카테고리 칩을 사용합니다. 기존 다섯 분류의 앵커는 유지하며, 카테고리 칩은 작은 화면에서 줄바꿈 대신 가로로 스크롤합니다. 툴킷은 데스크톱 네 열, 태블릿 두 열, 600px 이하 한 열의 썸네일 카드로 표시합니다. 실제 도구 화면은 `public/toolkit-thumbnails/`에서 관리하고, 실행 링크와 개발자 프로필 링크를 각각 제공합니다. 한국어 실행 버튼은 ‘실행하기’, 영어는 ‘Launch’로 표시합니다.
