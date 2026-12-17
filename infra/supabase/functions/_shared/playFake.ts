/** 시험용 Play API와 Google이 준 구매 모양. 운영 코드는 가져오지 않는다 */
import type { PlayDeveloperApi, PlayProduct, PlaySubscription } from "./playDeveloperApi.ts";

export const NOW = Date.parse("2026-12-17T00:00:00Z");
export const YEARLY = "com.fumineko.app.dangol.yearly";
export const LIFETIME = "com.fumineko.app.dangol.lifetime";

export const subscription = (over: Partial<PlaySubscription> = {}): PlaySubscription => ({
  subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
  startTime: "2026-12-16T00:00:00.123Z",
  acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
  lineItems: [{ productId: YEARLY, expiryTime: "2026-12-23T00:00:00Z", offerPhase: { freeTrial: {} } }],
  ...over,
});

export const product = (over: Partial<PlayProduct> = {}): PlayProduct => ({
  purchaseStateContext: { purchaseState: "PURCHASED" },
  purchaseCompletionTime: "2026-12-16T00:00:00Z",
  acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
  productLineItem: [{ productId: LIFETIME }],
  ...over,
});

/** 토큰마다 정해 둔 답을 주고 승인한 것을 적어 둔다. fail이면 묻기가, ackFail이면 승인이 실패한다 */
export function fakePlay(known: { subscriptions?: Record<string, PlaySubscription>; products?: Record<string, PlayProduct>; fail?: Error; ackFail?: boolean } = {}) {
  const acknowledged: string[] = [];
  const answer = async <T>(found: T | undefined): Promise<T | null> => {
    if (known.fail) throw known.fail;
    return found ?? null;
  };
  const api: PlayDeveloperApi = {
    subscription: (token) => answer(known.subscriptions?.[token]),
    product: (token) => answer(known.products?.[token]),
    async acknowledge(kind, productId, token) {
      if (known.ackFail) throw new Error("ack down");
      acknowledged.push(`${kind} ${productId} ${token}`);
    },
  };
  return { api, acknowledged };
}
