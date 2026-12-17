import { assertEquals } from "jsr:@std/assert@1";
import { PLAY_PRODUCT_KINDS } from "../../../../packages/contracts/src/dangolPurchase.ts";
import { fakePlay, NOW, product, subscription, YEARLY } from "./playFake.ts";
import { PLAY_PRODUCTS, readPurchase } from "./playPurchase.ts";
import type { PlayProduct, PlaySubscription } from "./playDeveloperApi.ts";

const readSub = (s: PlaySubscription) => readPurchase(fakePlay({ subscriptions: { t: s } }).api, "subscription", "t", () => NOW);
const readOnce = (p: PlayProduct) => readPurchase(fakePlay({ products: { t: p } }).api, "product", "t", () => NOW);

Deno.test("#632 AC-5 파는 상품과 종류가 계약과 같다", () => {
  assertEquals(PLAY_PRODUCTS, { ...PLAY_PRODUCT_KINDS });
});

Deno.test("#632 AC-5 체험 중인 구독을 만료, 체험, 승인할 것까지 읽는다", async () => {
  assertEquals(await readSub(subscription({ externalAccountIdentifiers: { obfuscatedExternalAccountId: "me" }, testPurchase: {} })), {
    kind: "subscription",
    productId: YEARLY,
    accountId: "me",
    needsAck: true,
    purchasedAt: "2026-12-16T00:00:00.123Z",
    expiresAt: "2026-12-23T00:00:00.000Z",
    revokedAt: null,
    trial: true,
    test: true,
    askedAt: "2026-12-17T00:00:00.000Z",
  });
});

Deno.test("#632 AC-4 해지했지만 기간이 남은 구독과 유예 기간은 만료가 그대로이고, 보류와 일시정지와 만료는 지금 끝난다", async () => {
  const expiresIn = async (state: string) => (await readSub(subscription({ subscriptionState: `SUBSCRIPTION_STATE_${state}` })))?.expiresAt;
  assertEquals(await expiresIn("CANCELED"), "2026-12-23T00:00:00.000Z");
  assertEquals(await expiresIn("IN_GRACE_PERIOD"), "2026-12-23T00:00:00.000Z");
  for (const state of ["ON_HOLD", "PAUSED", "EXPIRED"]) assertEquals(await expiresIn(state), "2026-12-17T00:00:00.000Z", state);
  // 이미 지난 만료는 그대로 둔다
  const past = subscription({ subscriptionState: "SUBSCRIPTION_STATE_EXPIRED", lineItems: [{ productId: YEARLY, expiryTime: "2026-12-10T00:00:00Z" }] });
  assertEquals((await readSub(past))?.expiresAt, "2026-12-10T00:00:00.000Z");
});

Deno.test("#632 AC-2 결제가 끝나지 않았거나 모르는 상태, 우리 상품이 아닌 구매는 읽지 않는다", async () => {
  for (const state of ["PENDING", "PENDING_PURCHASE_CANCELED", "UNSPECIFIED"]) assertEquals(await readSub(subscription({ subscriptionState: `SUBSCRIPTION_STATE_${state}` })), null, state);
  assertEquals(await readSub(subscription({ lineItems: [{ productId: "other", expiryTime: "2027-01-01T00:00:00Z" }] })), null);
  assertEquals(await readOnce(product({ purchaseStateContext: { purchaseState: "PENDING" }, purchaseCompletionTime: undefined })), null);
  assertEquals(await readPurchase(fakePlay().api, "product", "none", () => NOW), null);
});

Deno.test("#632 AC-6 평생은 만료가 없고, 취소된 평생은 환불로 읽고 승인하지 않는다", async () => {
  const bought = await readOnce(product());
  assertEquals([bought?.expiresAt, bought?.revokedAt, bought?.needsAck, bought?.test], [null, null, true, false]);
  const refunded = await readOnce(product({ purchaseStateContext: { purchaseState: "CANCELLED" } }));
  assertEquals([refunded?.revokedAt, refunded?.needsAck], ["2026-12-17T00:00:00.000Z", false]);
});
