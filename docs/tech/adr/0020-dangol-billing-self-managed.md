# 0020. 단골 결제는 StoreKit 2와 Supabase로 직접 관리한다

- 상태: Accepted (2026-12-13). 기기 체험 알림은 [ADR 0021](0021-no-trial-alerts.md)이 대체한다(Superseded in part by ADR 0021). 출시일 창립가 운영은 [ADR 0022](0022-auto-release-founding-later.md)가 대체한다(Superseded in part by ADR 0022). 단골 판정의 정본이 기기 하나라는 부분은 [ADR 0024](0024-play-billing-and-account-dangol.md)가 대체한다(Superseded in part by ADR 0024)
- 관련: [ADR 0019](0019-ios-release-with-dangol.md)의 결제 구현(RevenueCat)과 [ADR 0017](0017-ios-app-on-supabase-first.md), [ADR 0016](0016-mobile-capacitor-wraps-web-app.md)의 결제 부분을 대체한다. `docs/product/requirements.md` FR-BILLING-01~06

## 맥락

- ADR 0019는 첫 iOS 버전에 단골을 넣고, 구매 확인과 단골 판정을 RevenueCat에 맡겼다.
- RevenueCat을 쓰면 외부 계정과 개인정보 처리 위탁처(미국)가 하나 늘고, 월 매출 2,500달러를 넘으면 매출의 1%를 낸다. ADR 0017은 나중에 자체 서버(Nest)로 옮길 계획이라 그때 RevenueCat을 떼어 내는 일이 또 생긴다.
- 같은 운영자의 싱크런 서버(`syncrun-server/src/subscription`)에 App Store 서명 거래(JWS) 검증, App Store Server Notifications 웹훅, 체험 사용 기록이 테스트와 함께 이미 있다.
- 첫 출시는 iOS 하나이고, StoreKit 2는 기기에서 Apple이 서명한 거래와 현재 권한, 체험 자격, 현지 가격을 바로 준다.

## 고려한 선택지

1. **RevenueCat 그대로(ADR 0019)**: 대시보드 설정만 하면 된다. 위탁처와 매출 수수료, 나중의 이전 작업이 남는다.
2. **기기 StoreKit 2만, 서버 기록 없음**: 가장 작다. 계정에 구매가 남지 않아 Android, 웹, 자체 서버로 이어 갈 근거가 없고 환불을 계정에 반영하지 못한다.
3. **기기 StoreKit 2 + Supabase Edge Function으로 직접 관리**: 플러그인과 함수, 웹훅을 직접 만든다. 위탁처가 늘지 않고 자체 서버로 그대로 옮긴다.

## 결정

선택지 3.

- 기기: 자체 Capacitor 플러그인(`apps/mobile/plugins/billing`, Swift StoreKit 2)이 상품(현지 가격 글, 체험 자격), 구매, 복원, 현재 권한을 준다. 앱 화면은 지금처럼 `BillingService`로만 묻고, 플러그인은 `apps/web/src/platform/billing/` 안에서만 부른다.
- 단골 판정의 정본은 기기의 StoreKit 2 현재 권한(`Transaction.currentEntitlements`, Apple 서명 검증을 통과한 것)이다. 결제 전에는 로그인을 묻지 않는다.
- 계정 기록: 로그인하면 구매에 `appAccountToken`으로 Supabase 사용자 UUID를 싣고, 기기가 서명 거래를 Supabase Edge Function에 보낸다. 함수는 Apple 루트 인증서로 JWS를 검증해 계정의 단골 구매 기록(상품, 기간, 체험 사용, 거래 번호)을 남긴다. 기록은 다른 기기와 나중의 Android, 자체 서버가 이어 받는 근거다. 로그인하지 않고 산 구매는 운영자에게 아무것도 보내지 않고, 단골인 채 로그인할 때 기기가 현재 권한의 서명 거래를 보내 원거래 번호(`originalTransactionId`)로 계정에 잇는다. 웹훅 알림도 원거래 번호로 계정 기록을 찾는다.
- 갱신, 환불, 해지는 App Store Server Notifications V2를 Edge Function 웹훅으로 받아 계정 기록에 반영한다. 서명 검증과 알림 처리 규칙은 싱크런 서버 코드를 옮겨 쓰고, 자체 서버가 생기면 그대로 옮긴다.
- 상품 ID, 권한 이름 `dangol`, 나라별 가격, 출시일은 `packages/contracts`, 창립가 기간 규칙은 `packages/domain`이 정본이다(ADR 0019 그대로). 창립가 가격 예약, 기기 체험 알림, 웹은 결제 없음도 ADR 0019 그대로다.
- 매출과 체험 전환은 App Store Connect 판매 보고서로 본다.

## 결과

- 좋음: 외부 계정과 위탁처가 늘지 않고, 결제 수수료는 Apple 몫뿐이다. 자체 서버로 옮길 때 결제는 함수 코드를 옮기기만 한다.
- 나쁨: StoreKit 플러그인, Edge Function, 웹훅, 테스트를 직접 만들고 지킨다. 갱신, 환불, 유예 기간 처리의 정확성이 우리 책임이다(REVIEW.md 결제 항목, `/code-review` high).
- 재검토 시점: Android 결제를 더할 때, 또는 결제 처리 사고가 날 때.
