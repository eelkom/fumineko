/**
 * 단골 구매를 계정에 남기는 서버 함수(Supabase Edge Function)의 계약. 단골 판정은 기기의 스토어 구매가 먼저이고, 없으면 이 기록으로 연다(ADR 0024).
 * 앱은 로그인한 채 사거나 복원했을 때, 또는 단골인 채 로그인했을 때 현재 권한의 서명 거래(JWS)를 보낸다.
 * 함수는 Deno로 돌아 이 파일을 가져오지 않고, 함수의 테스트가 이 계약과 같은지 본다. 그래서 이 파일은 다른 모듈을 가져오지 않는다
 */
export const DANGOL_TRANSACTIONS_FUNCTION = "dangol-transactions";

/** 한 번에 보내는 서명 거래 수의 상한. 현재 권한은 많아야 상품 수만큼이다 */
export const DANGOL_TRANSACTIONS_MAX = 10;

export type DangolTransactionsRequest = { transactions: string[] };

/**
 * 거래마다의 결과(요청 순서 그대로).
 * applied 남겼다, stale 이미 더 새 거래가 있다, other_account 다른 계정에 붙은 구매다, invalid 서명이나 앱이나 계정 토큰이 맞지 않는다
 */
export const DANGOL_TRANSACTION_RESULTS = ["applied", "stale", "other_account", "invalid"] as const;
export type DangolTransactionResult = (typeof DANGOL_TRANSACTION_RESULTS)[number];
export type DangolTransactionsResponse = { results: DangolTransactionResult[] };

/** 요청 전체의 실패 종류 */
export const DANGOL_TRANSACTIONS_ERRORS = ["method_not_allowed", "unauthorized", "bad_request", "not_configured", "record_failed"] as const;
export type DangolTransactionsError = (typeof DANGOL_TRANSACTIONS_ERRORS)[number];

/** App Store Server Notifications V2를 받는 웹훅 함수. App Store Connect의 앱 정보에 이 함수 주소를 넣는다 */
export const APP_STORE_NOTIFICATIONS_FUNCTION = "app-store-notifications";

/**
 * Google Play 구매를 계정에 남기는 서버 함수(ADR 0024). 앱은 서명 거래 대신 상품 ID와 구매 토큰을 보내고, 함수가 Google에 물어 확인한다.
 * 한 번에 보내는 수의 상한과 구매마다의 결과는 dangol-transactions와 같다
 */
export const PLAY_PURCHASES_FUNCTION = "play-purchases";
export type PlayPurchasesRequest = { purchases: { productId: string; purchaseToken: string }[] };

/** 요청 전체의 실패 종류. play_unavailable은 Google에 묻지 못한 것이라 다음에 다시 보낸다 */
export const PLAY_PURCHASES_ERRORS = [...DANGOL_TRANSACTIONS_ERRORS, "play_unavailable"] as const;
export type PlayPurchasesError = (typeof PLAY_PURCHASES_ERRORS)[number];

/** Play 실시간 개발자 알림(RTDN)을 받는 웹훅 함수. Pub/Sub 푸시 구독에 이 함수 주소를 넣는다 */
export const PLAY_NOTIFICATIONS_FUNCTION = "play-notifications";

/** Play에서 파는 상품과 종류. 상품 ID는 App Store와 같다(테스트가 `billing.ts`의 DANGOL_PRODUCT_ID와 대조한다) */
export const PLAY_PRODUCT_KINDS = {
  "com.fumineko.app.dangol.yearly": "subscription",
  "com.fumineko.app.dangol.monthly": "subscription",
  "com.fumineko.app.dangol.lifetime": "product",
} as const;
