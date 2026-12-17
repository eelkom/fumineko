/**
 * Google에 물은 Play 구매를 단골 구매 기록의 인자로 옮긴다. 앱이 보낸 구매와 Play 알림이 같은 규칙을 쓴다.
 * 구매 토큰이 원거래 번호이자 거래 번호이고, Google에 물은 시각이 판을 가르는 시각이다
 */
import type { PlayDeveloperApi, PlayProduct, PlaySubscription, PurchaseKind } from "./playDeveloperApi.ts";

/** 파는 상품과 종류. `packages/contracts`의 PLAY_PRODUCT_KINDS와 같다(테스트가 대조한다) */
export const PLAY_PRODUCTS: Readonly<Record<string, PurchaseKind>> = {
  "com.fumineko.app.dangol.yearly": "subscription",
  "com.fumineko.app.dangol.monthly": "subscription",
  "com.fumineko.app.dangol.lifetime": "product",
};

export type PlayPurchase = {
  kind: PurchaseKind;
  productId: string;
  /** 살 때 앱이 실은 계정 id. 로그인하지 않고 샀으면 null */
  accountId: string | null;
  /** 결제가 끝났는데 아직 승인하지 않았다. 3일 안에 승인하지 않으면 Google이 환불한다 */
  needsAck: boolean;
  purchasedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  trial: boolean;
  test: boolean;
  askedAt: string;
};

/** 지금 쓸 수 있는 구독. 유예 기간이면 Google이 만료를 유예 끝까지 늘려 준다 */
const OPEN = new Set(["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_CANCELED", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"]);
/** 끝났거나 멈춘 구독. 만료가 앞날로 남아 있어도 물은 때에 끝난 것으로 적는다 */
const CLOSED = new Set(["SUBSCRIPTION_STATE_EXPIRED", "SUBSCRIPTION_STATE_ON_HOLD", "SUBSCRIPTION_STATE_PAUSED"]);

const iso = (value: string | undefined): string | null => {
  const at = Date.parse(value ?? "");
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};
const pendingAck = (state: string | undefined) => state === "ACKNOWLEDGEMENT_STATE_PENDING";

function fromSubscription(s: PlaySubscription, askedAt: string): PlayPurchase | null {
  const state = s.subscriptionState ?? "";
  const item = s.lineItems?.find((i) => i.productId !== undefined && PLAY_PRODUCTS[i.productId] === "subscription");
  const expiry = iso(item?.expiryTime);
  const purchasedAt = iso(s.startTime);
  // 아직 결제되지 않은 구매(PENDING)와 모르는 상태는 기록하지 않는다
  if (!item?.productId || !expiry || !purchasedAt || (!OPEN.has(state) && !CLOSED.has(state))) return null;
  return {
    kind: "subscription",
    productId: item.productId,
    accountId: s.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null,
    needsAck: OPEN.has(state) && pendingAck(s.acknowledgementState),
    purchasedAt,
    expiresAt: CLOSED.has(state) && expiry > askedAt ? askedAt : expiry,
    revokedAt: null,
    trial: item.offerPhase?.freeTrial !== undefined,
    test: s.testPurchase !== undefined,
    askedAt,
  };
}

function fromProduct(p: PlayProduct, askedAt: string): PlayPurchase | null {
  const state = p.purchaseStateContext?.purchaseState;
  const item = p.productLineItem?.find((i) => i.productId !== undefined && PLAY_PRODUCTS[i.productId] === "product");
  const purchasedAt = iso(p.purchaseCompletionTime);
  if (!item?.productId || !purchasedAt || (state !== "PURCHASED" && state !== "CANCELLED")) return null;
  return {
    kind: "product",
    productId: item.productId,
    accountId: p.obfuscatedExternalAccountId ?? null,
    needsAck: state === "PURCHASED" && pendingAck(p.acknowledgementState),
    purchasedAt,
    expiresAt: null,
    revokedAt: state === "CANCELLED" ? askedAt : null,
    trial: false,
    test: p.testPurchaseContext !== undefined,
    askedAt,
  };
}

/** Google에 이 구매의 지금 상태를 묻는다. 모르는 토큰, 우리 상품이 아닌 것, 결제가 끝나지 않은 것은 null이고, 묻지 못하면 던진다 */
export async function readPurchase(api: PlayDeveloperApi, kind: PurchaseKind, token: string, clock: () => number): Promise<PlayPurchase | null> {
  // 답을 받은 때가 아니라 묻기 시작한 때로 적는다. 그래야 뒤에 시작한 물음이 늘 이긴다
  const askedAt = new Date(clock()).toISOString();
  if (kind === "subscription") {
    const found = await api.subscription(token);
    return found && fromSubscription(found, askedAt);
  }
  const found = await api.product(token);
  return found && fromProduct(found, askedAt);
}

/** DB 함수 `record_dangol_purchase`의 인자 */
export const playRecordArgs = (userId: string | null, token: string, p: PlayPurchase): Record<string, unknown> => ({
  p_store: "play",
  p_user: userId,
  p_original: token,
  p_transaction: token,
  p_product: p.productId,
  p_environment: p.test ? "Sandbox" : "Production",
  p_purchased: p.purchasedAt,
  p_expires: p.expiresAt,
  p_revoked: p.revokedAt,
  p_trial: p.trial,
  p_signed: p.askedAt,
});

/** Google이 구매를 더는 알려 주지 않을 때 환불만 남기는 인자. 나머지 값은 기록에 있는 그대로다 */
export const playRevocationArgs = (token: string, revokedAt: string): Record<string, unknown> => ({
  p_store: "play",
  p_user: null,
  p_original: token,
  p_transaction: null,
  p_product: null,
  p_environment: null,
  p_purchased: null,
  p_expires: null,
  p_revoked: revokedAt,
  p_trial: false,
  p_signed: null,
});

/** 아직이면 승인한다. 실패해도 기록은 남기고, 다음 제출이나 알림, 기기가 다시 한다 */
export async function acknowledgeIfNeeded(api: PlayDeveloperApi, token: string, p: PlayPurchase, log: (message: string) => void): Promise<boolean> {
  if (!p.needsAck) return true;
  try {
    await api.acknowledge(p.kind, p.productId, token);
    return true;
  } catch (error) {
    log(`play acknowledge failed: ${error instanceof Error ? error.message : "unknown"}`);
    return false;
  }
}
