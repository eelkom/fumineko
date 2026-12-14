# 0017. iOS 앱을 Supabase 백엔드로 먼저 출시하고, 자체 서버 이전은 나중에 한다

- 상태: Accepted (2026-12-06). 결제(RevenueCat) 부분은 [ADR 0020](0020-dangol-billing-self-managed.md)이 대체한다(Superseded in part by ADR 0020)
- 관련: [ADR 0005](0005-auth-sync-supabase-first.md)("옮기는 순서"를 이 결정이 대체. Supabase로 시작하는 결정과 어댑터 원칙은 그대로), [ADR 0011](0011-supabase-seoul-single-project.md), [ADR 0012](0012-app-login-google-apple.md), [ADR 0016](0016-mobile-capacitor-wraps-web-app.md), `docs/product/non-functional.md` NFR-COMPAT-02·NFR-DATA-01, `docs/ops/db-backup.md`

## 맥락

- 웹 앱은 Supabase(Google 로그인, Postgres 동기화)로 공개되어 있다. 정식 출시 전이라 이용자는 아직 없다.
- 로그인과 동기화를 언젠가 자체 서버(NestJS)로 옮기기로 방향을 정했다. 지금까지의 계획은 "웹 → 자체 서버 → 앱" 순서였고, 앱 출시도 서버 뒤로 미뤘다.
- 그 순서의 근거는 옛 버전 앱이다. 웹은 배포하면 바로 바뀌지만 앱은 사용자 기기에 옛 버전이 남는다. Supabase에 직접 붙는 앱을 먼저 내면, 서버로 옮긴 뒤에도 옛 앱이 계속 Supabase를 부르고, 옮기는 날 사용자가 로그아웃될 수 있다.
- 사용자가 지키려는 것은 기록이 사라지지 않는 것이다. 이전은 천천히 해도 된다. 서버를 먼저 만들면 앱 출시가 그만큼 늦어지고, 인프라는 무료로 두고 싶다.
- 첫 앱은 iOS다. 앱은 웹 앱 화면을 Capacitor로 감싼 것이라(ADR 0016) Supabase에 닿는 코드도 웹과 같다.
- 결제는 앱에서만 받는다. 구독 상태는 Apple과 RevenueCat이 가지고, RevenueCat은 우리가 정한 사용자 id(app_user_id)로 권한을 묶는다.

## 고려한 선택지

1. **자체 서버를 먼저 만들고 앱을 낸다(기존 계획)**: 앱은 처음부터 서버만 부르므로 옛 버전 문제가 없다. 서버 구축, 인증 보안, 운영이 앱 출시보다 먼저 와서 출시가 늦어진다.
2. **앱을 Supabase로 먼저 내고, 옮길 수 있는 장치를 첫 버전에 넣는다**: 출시가 빠르고 무료 플랜으로 운영한다. 옛 버전 문제는 최소 버전 확인과 이전 기간의 토큰 교환으로 푼다. 이 장치를 첫 버전에 빠뜨리면 나중에 되돌릴 수 없다.
3. **앱을 Supabase로 내고 이전 계획을 버린다**: 가장 단순하지만 결제 검증이나 친구 기능처럼 서버 로직이 커질 때 다시 같은 고민을 한다.

## 결정

선택지 2. 순서는 웹 → iOS 앱(Supabase) → 자체 서버 이전이다. Android 앱은 iOS 뒤에 같은 구조로 낸다.

첫 앱 버전에 반드시 넣는 것:

- **최소 지원 버전 확인과 업데이트 안내**: 앱이 켜질 때 최소 지원 버전을 확인하고, 그보다 낮으면 기록을 지우지 않은 채 업데이트를 안내한다(NFR-COMPAT-02). 최소 버전 값은 서버 없이 무료로 둔다(공개 주소의 정적 파일 등). 값을 읽지 못하면 막지 않고 그대로 연다.
- **사용자 키는 Supabase 사용자 UUID 하나**: 기록, 결제(RevenueCat app_user_id), 분석의 사용자 식별은 이 UUID다. 로그인 제공자의 id(Google·Apple sub)를 키로 쓰지 않는다. 자체 서버는 이 UUID와 제공자 id 짝을 그대로 물려받는다.
- **좁은 통로**: 화면은 `AuthService`·`SyncRepository`만 안다(ADR 0005 어댑터 원칙). 쓰기는 우리 계약(`packages/contracts`)에 맞춘 DB 함수로 하고, 앱만 쓰는 새 Supabase 기능(Realtime, Storage 등)을 들이지 않는다. 자체 서버는 같은 계약의 API만 만들면 된다.
- **이전 기간 토큰 교환**: 자체 서버로 옮길 때 서버는 한동안 유효한 Supabase 세션을 받아 자체 세션으로 바꿔 준다. 사용자는 다시 로그인하지 않는다. 최소 지원 버전을 올려 Supabase에 직접 붙는 옛 버전이 사라지면 Supabase Auth를 끈다. Postgres는 자체 서버가 DB로 계속 쓸 수 있어 데이터를 옮기지 않는다.

인앱 결제:

- 구독은 RevenueCat과 StoreKit으로 판다(ADR 0016). 구독과 영수증은 Apple과 RevenueCat에 있고 app_user_id가 Supabase UUID라, 자체 서버로 옮겨도 구독은 그대로다. 옮길 때 바뀌는 것은 웹훅을 받는 주소뿐이다.
- Pro 여부는 앱이 RevenueCat SDK로 묻는다. 우리 DB에 구독 상태를 둘 필요가 생기면(웹에서 Pro 표시 등) 웹훅을 Supabase Edge Function으로 받고, 자체 서버가 생기면 그쪽으로 옮긴다.
- 로그인하지 않은 사람도 살 수 있게 한다. RevenueCat 익명 id로 산 구독은 로그인할 때 UUID로 옮긴다. 구매에 로그인을 요구하지 않는 것은 출시 직전 App Store 심사 지침으로 다시 확인한다.

## 결과

- 좋음: 서버를 기다리지 않고 iOS 앱을 낸다. 고정비 없이 Supabase 무료 플랜으로 운영한다. 이전은 사용자 수나 서버 로직이 필요해질 때 천천히 하고, 그때도 기록, 계정, 구독이 이어지고 다시 로그인하지 않는다.
- 나쁨: 첫 앱 버전에 최소 버전 확인을 넣는 일이 출시 조건이 된다. 이전 기간에는 Supabase Auth와 자체 서버 인증을 함께 운영한다. 무료 플랜은 백업이 없어 GitHub Actions 백업(`docs/ops/db-backup.md`)에 기댄다.
- 재검토 시점: Supabase 무료 한도(DB 500MB, 월 활성 사용자 5만)에 다가갈 때, 결제 검증이나 친구 기능처럼 서버 로직이 커질 때, Android 출시 때.
