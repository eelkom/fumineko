# 0019. 첫 iOS 버전은 단골 결제를 갖춘 뒤 낸다

- 상태: Accepted (2026-12-13). 결제 구현(RevenueCat)은 [ADR 0020](0020-dangol-billing-self-managed.md)이 대체한다(Superseded in part by ADR 0020). 체험 알림은 [ADR 0021](0021-no-trial-alerts.md)이 대체한다(Superseded in part by ADR 0021). 출시일 창립가 운영은 [ADR 0022](0022-auto-release-founding-later.md)가 대체한다(Superseded in part by ADR 0022)
- 관련: [ADR 0018](0018-first-ios-release-free.md)를 대체한다. [ADR 0016](0016-mobile-capacitor-wraps-web-app.md), [ADR 0017](0017-ios-app-on-supabase-first.md), `docs/product/requirements.md` FR-BILLING-01~06

## 맥락

- ADR 0018은 유료화 구성이 정해지지 않아 첫 iOS 버전을 결제 없이 내기로 했다.
- 12-11 후미네 마당 개편으로 기록은 무료, 후미와 노는 것(매일 오는 친구, 꾸미기, 마당 하늘 등)은 "단골"로 정해졌고, 12-12에 나라별 가격이 확정됐다(노션 "07 유료화" 12-12 칸).
- 첫 버전을 무료로 내고 업데이트로 결제를 더하면, 무료로 쓰던 사람에게 같은 화면이 갑자기 잠기는 경험을 준다. 마당 화면이 처음부터 무료와 단골의 경계를 전제로 그려졌다.
- 출시 전이라 이용자가 없어 출시를 늦추는 비용이 작다.

## 고려한 선택지

1. **ADR 0018 그대로, 첫 버전 무료**: 출시가 빠르다. 첫 업데이트에서 경계가 생긴다.
2. **첫 버전에 단골 결제를 넣는다**: 출시가 결제 작업과 결제 심사를 기다린다. 첫날부터 경계가 같다.

## 결정

선택지 2.

- 첫 iOS 버전에 단골(연간 7일 무료 체험, 월간, 평생)을 RevenueCat Capacitor SDK로 넣는다. SDK는 `apps/web/src/platform/billing/` 안에서만 쓰고, 화면은 `BillingService`로만 묻는다.
- 단골 판정의 정본은 스토어 구매 기록(RevenueCat 엔타이틀먼트 `dangol`)이다. 로그인하면 RevenueCat app_user_id를 Supabase UUID로 옮겨 계정에도 남기고(ADR 0017), 우리 DB에는 복사하지 않는다. 결제 전에는 로그인을 묻지 않는다.
- 상품 ID, 엔타이틀먼트, 나라별 가격, 출시일은 `packages/contracts`, 창립가 기간 규칙은 `packages/domain`이 정본이다. 화면 가격은 스토어가 주는 현지 가격 글을 쓴다.
- 출시 창립가는 평생 상품 하나의 App Store 가격을 출시일에 창립가로 두고 15일째 정가로 바꾸는 가격 예약으로 운영한다. 앱은 contracts의 출시일 상수로 끝나는 날짜만 적는다.
- 체험 알림(시작 직후, 끝나기 이틀 전)은 서버 없이 기기에 예약하고, 앱을 열 때 구독 상태와 다시 맞춘다. 앱을 지우면 예약도 사라지는 한계가 있다.
- 웹은 결제 없이 "단골은 앱에서 열려요" 시트를 그대로 둔다. Android 결제는 Android 출시 때 같은 구조로 더한다.

## 결과

- 좋음: 출시 첫날부터 무료와 단골의 경계가 화면과 같다. 업데이트로 기능을 잠그는 일이 없다.
- 나쁨: 출시가 RevenueCat, App Store Connect 상품과 계약, 결제 심사(구독 고지, 해지 안내, 판매자 정보)를 기다린다.
- 재검토 시점: 출시 뒤 첫 달 전환과 해지 수치를 볼 때.
