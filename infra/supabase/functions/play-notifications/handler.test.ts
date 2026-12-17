import { assertEquals } from "jsr:@std/assert@1";
import { Buffer } from "node:buffer";
import { PLAY_NOTIFICATIONS_FUNCTION } from "../../../../packages/contracts/src/dangolPurchase.ts";
import type { RecordResult } from "../_shared/dangolRecord.ts";
import { PlayUnavailableError } from "../_shared/playDeveloperApi.ts";
import { fakePlay, LIFETIME, NOW, product, subscription, YEARLY } from "../_shared/playFake.ts";
import { createHandler } from "./handler.ts";

function setup(known: Parameters<typeof fakePlay>[0] = {}, { result = "applied" as RecordResult, recordFail = false, verified = true as boolean | Error, configured = true } = {}) {
  const recorded: Record<string, unknown>[] = [];
  const { api, acknowledged } = fakePlay(known);
  const handle = createHandler({
    packageName: "com.fumineko.app",
    verify: configured
      ? async () => {
          if (verified instanceof Error) throw verified;
          return verified;
        }
      : null,
    play: api,
    record: async (args) => {
      if (recordFail) throw new Error("db down");
      recorded.push(args);
      return result;
    },
    now: () => NOW,
    log: () => {},
  });
  return { handle, recorded, acknowledged };
}

const push = (notification: unknown) =>
  new Request(`https://x.supabase.co/functions/v1/${PLAY_NOTIFICATIONS_FUNCTION}`, { method: "POST", body: JSON.stringify({ message: { data: Buffer.from(JSON.stringify(notification)).toString("base64") } }) });
const sub = (notificationType: number, purchaseToken = "t1", packageName = "com.fumineko.app") => push({ packageName, subscriptionNotification: { notificationType, purchaseToken } });
const voided = (over: Record<string, unknown> = {}) => push({ packageName: "com.fumineko.app", voidedPurchaseNotification: { purchaseToken: "l1", productType: 2, refundType: 1, ...over } });
const acked = { acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED" };

Deno.test("#632 AC-6 갱신 알림은 Google에 다시 물은 상태를 계정 없이 기록에 반영한다", async () => {
  const { handle, recorded, acknowledged } = setup({ subscriptions: { t1: subscription({ ...acked, lineItems: [{ productId: YEARLY, expiryTime: "2027-12-23T00:00:00Z" }] }) } });
  assertEquals((await handle(sub(2))).status, 200);
  assertEquals([recorded[0]?.p_user, recorded[0]?.p_original, recorded[0]?.p_expires, recorded[0]?.p_revoked], [null, "t1", "2027-12-23T00:00:00.000Z", null]);
  assertEquals(acknowledged, []);
});

Deno.test("#632 AC-3 로그인하지 않은 사람의 결제도 승인하고 기록은 만들지 않는다. 승인하지 못하면 다시 받는다", async () => {
  const known = { subscriptions: { t1: subscription() } };
  const { handle, acknowledged } = setup(known, { result: "unknown" });
  assertEquals((await handle(sub(4))).status, 200);
  assertEquals(acknowledged, [`subscription ${YEARLY} t1`]);
  assertEquals((await setup({ ...known, ackFail: true }, { result: "unknown" }).handle(sub(4))).status, 500);
});

Deno.test("#632 AC-3 나중에 끝난 평생 결제(편의점 결제)도 승인한다", async () => {
  const { handle, acknowledged } = setup({ products: { l1: product() } });
  assertEquals((await handle(push({ packageName: "com.fumineko.app", oneTimeProductNotification: { notificationType: 1, purchaseToken: "l1", sku: LIFETIME } }))).status, 200);
  assertEquals(acknowledged, [`product ${LIFETIME} l1`]);
});

Deno.test("#632 AC-6 환불로 바로 닫힌 구독과 전액 환불된 평생은 환불로 남기고 승인하지 않는다", async () => {
  const closed = setup({ subscriptions: { t1: subscription({ subscriptionState: "SUBSCRIPTION_STATE_EXPIRED" }) } });
  await closed.handle(sub(12));
  assertEquals(closed.recorded[0]?.p_revoked, "2026-12-17T00:00:00.000Z");
  // Google의 답에 아직 환불이 보이지 않아도 알림을 따른다
  const lifetime = setup({ products: { l1: product() } });
  await lifetime.handle(voided());
  assertEquals([lifetime.recorded[0]?.p_revoked, lifetime.acknowledged], ["2026-12-17T00:00:00.000Z", []]);
});

Deno.test("#632 AC-6 환불 알림인데 Google이 구매를 더는 모르면 환불만 남기고, 남기지 못하면 다시 받는다", async () => {
  const { handle, recorded } = setup();
  assertEquals((await handle(sub(12))).status, 200);
  assertEquals((await handle(voided())).status, 200);
  assertEquals(recorded.map((r) => [r.p_original, r.p_revoked, r.p_product, r.p_signed]), [
    ["t1", "2026-12-17T00:00:00.000Z", null, null],
    ["l1", "2026-12-17T00:00:00.000Z", null, null],
  ]);
  assertEquals((await setup({}, { recordFail: true }).handle(sub(12))).status, 500);
});

Deno.test("#632 AC-6 구독의 지난 결제 하나가 무효가 된 알림은 지금 상태를 그대로 따른다", async () => {
  const { handle, recorded } = setup({ subscriptions: { l1: subscription(acked) } });
  await handle(voided({ productType: 1 }));
  assertEquals(recorded[0]?.p_revoked, null);
});

Deno.test("#632 AC-6 인증이 틀리면 401이고, 확인하거나 묻거나 기록하지 못하면 500이다", async () => {
  const known = { subscriptions: { t1: subscription(acked) } };
  const rejected = setup(known, { verified: false });
  assertEquals((await rejected.handle(sub(2))).status, 401);
  assertEquals(rejected.recorded, []);
  assertEquals((await setup(known, { verified: new Error("keys down") }).handle(sub(2))).status, 500);
  assertEquals((await setup(known, { configured: false }).handle(sub(2))).status, 500);
  assertEquals((await setup({ fail: new PlayUnavailableError("down") }).handle(sub(2))).status, 500);
  assertEquals((await setup(known, { recordFail: true }).handle(sub(2))).status, 500);
});

Deno.test("#632 AC-6 다른 앱, 시험 알림, 모르는 토큰, 읽을 수 없는 본문은 200으로 끝내 다시 받지 않는다", async () => {
  const { handle, recorded } = setup({ subscriptions: { t1: subscription(acked) } });
  const unreadable = new Request("https://x", { method: "POST", body: JSON.stringify({ message: { data: "!!" } }) });
  for (const req of [sub(2, "t1", "com.other"), push({ packageName: "com.fumineko.app", testNotification: { version: "1.0" } }), sub(2, "none"), unreadable]) {
    assertEquals((await handle(req)).status, 200);
  }
  assertEquals(recorded, []);
  assertEquals((await handle(new Request("https://x"))).status, 405);
});
