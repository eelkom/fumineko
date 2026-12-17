import { assertEquals } from "jsr:@std/assert@1";
import { DANGOL_TRANSACTION_RESULTS, DANGOL_TRANSACTIONS_MAX, PLAY_PURCHASES_ERRORS, PLAY_PURCHASES_FUNCTION } from "../../../../packages/contracts/src/dangolPurchase.ts";
import type { RecordResult } from "../_shared/dangolRecord.ts";
import { PlayUnavailableError } from "../_shared/playDeveloperApi.ts";
import { fakePlay, LIFETIME, NOW, product, subscription, YEARLY } from "../_shared/playFake.ts";
import { createHandler, ERRORS, MAX_PURCHASES, RESULTS } from "./handler.ts";

const ME = "6f1c2d3e-0000-4000-8000-000000000001";
const mine = { externalAccountIdentifiers: { obfuscatedExternalAccountId: ME.toUpperCase() } };

function setup(known: Parameters<typeof fakePlay>[0] = {}, { result = "applied" as RecordResult, recordFail = false, configured = true } = {}) {
  const recorded: Record<string, unknown>[] = [];
  const logs: string[] = [];
  const { api, acknowledged } = fakePlay(known);
  const handle = createHandler({
    play: configured ? api : null,
    getUserId: async (auth) => (auth === "Bearer good" ? ME : null),
    record: async (args) => {
      if (recordFail) throw new Error("db down");
      recorded.push(args);
      return result;
    },
    now: () => NOW,
    log: (m) => logs.push(m),
  });
  return { handle, recorded, logs, acknowledged };
}

const request = (body: unknown, auth = "Bearer good") => new Request(`https://x.supabase.co/functions/v1/${PLAY_PURCHASES_FUNCTION}`, { method: "POST", headers: { Authorization: auth }, body: JSON.stringify(body) });
const send = (...list: [productId: string, purchaseToken: string][]) => request({ purchases: list.map(([productId, purchaseToken]) => ({ productId, purchaseToken })) });

Deno.test("#632 계약과 같은 결과, 실패 종류, 상한을 쓴다", () => {
  assertEquals([...RESULTS], [...DANGOL_TRANSACTION_RESULTS]);
  assertEquals([...ERRORS], [...PLAY_PURCHASES_ERRORS]);
  assertEquals(MAX_PURCHASES, DANGOL_TRANSACTIONS_MAX);
});

Deno.test("#632 AC-5 Google에 확인한 구매를 play로 계정에 남기고 승인한다", async () => {
  const { handle, recorded, acknowledged } = setup({ subscriptions: { t1: subscription(mine) } });
  const res = await handle(send([YEARLY, "t1"]));
  assertEquals([res.status, await res.json()], [200, { results: ["applied"] }]);
  assertEquals(recorded, [
    {
      p_store: "play",
      p_user: ME,
      p_original: "t1",
      p_transaction: "t1",
      p_product: YEARLY,
      p_environment: "Production",
      p_purchased: "2026-12-16T00:00:00.123Z",
      p_expires: "2026-12-23T00:00:00.000Z",
      p_revoked: null,
      p_trial: true,
      p_signed: "2026-12-17T00:00:00.000Z",
    },
  ]);
  assertEquals(acknowledged, [`subscription ${YEARLY} t1`]);
});

Deno.test("#632 AC-5 로그인 전에 산 구매(계정 없음)와 평생도 남기고, 시험 구매는 Sandbox다", async () => {
  const { handle, recorded } = setup({ products: { l1: product({ testPurchaseContext: { fopType: "TEST" } }) } });
  assertEquals(await (await handle(send([LIFETIME, "l1"]))).json(), { results: ["applied"] });
  assertEquals([recorded[0]?.p_environment, recorded[0]?.p_expires], ["Sandbox", null]);
});

Deno.test("#632 AC-5 다른 계정이 실렸거나, Google이 모르거나, 상품이 다르면 남기지 않는다", async () => {
  const other = subscription({ externalAccountIdentifiers: { obfuscatedExternalAccountId: "6f1c2d3e-0000-4000-8000-000000000002" } });
  const { handle, recorded, acknowledged } = setup({ subscriptions: { o: other, t1: subscription(mine) } });
  const res = await handle(send([YEARLY, "o"], [YEARLY, "none"], ["com.fumineko.app.dangol.monthly", "t1"], ["other", "t1"]));
  assertEquals(await res.json(), { results: ["invalid", "invalid", "invalid", "invalid"] });
  assertEquals([recorded.length, acknowledged.length], [0, 0]);
});

Deno.test("#632 AC-5 이미 다른 계정에 붙은 구매면 그렇게 답한다", async () => {
  const { handle } = setup({ subscriptions: { t1: subscription() } }, { result: "other_account" });
  assertEquals(await (await handle(send([YEARLY, "t1"]))).json(), { results: ["other_account"] });
});

Deno.test("#632 AC-3 승인에 실패해도 기록은 남긴다", async () => {
  const { handle, recorded, logs } = setup({ subscriptions: { t1: subscription(mine) }, ackFail: true });
  assertEquals((await handle(send([YEARLY, "t1"]))).status, 200);
  assertEquals([recorded.length, logs], [1, ["play acknowledge failed: ack down"]]);
});

Deno.test("#632 AC-5 로그인하지 않았거나, 본문이 틀리거나, 설정이 없거나, 묻거나 기록하지 못하면 종류로 답한다", async () => {
  const known = { subscriptions: { t1: subscription(mine) } };
  const kind = async (handle: (req: Request) => Promise<Response>, req: Request) => {
    const res = await handle(req);
    return [res.status, (await res.json()).error];
  };
  assertEquals(await kind(setup(known).handle, request({ purchases: [] }, "Bearer bad")), [401, "unauthorized"]);
  const eleven = Array.from({ length: 11 }, () => ({ productId: YEARLY, purchaseToken: "t" }));
  for (const purchases of [undefined, [], eleven, [{ productId: YEARLY }], [{ productId: YEARLY, purchaseToken: "" }], [{ productId: YEARLY, purchaseToken: "x".repeat(2001) }], [null]]) {
    assertEquals(await kind(setup(known).handle, request({ purchases })), [400, "bad_request"]);
  }
  assertEquals(await kind(setup(known, { configured: false }).handle, send([YEARLY, "t1"])), [500, "not_configured"]);
  assertEquals(await kind(setup({ fail: new PlayUnavailableError("down") }).handle, send([YEARLY, "t1"])), [502, "play_unavailable"]);
  assertEquals(await kind(setup(known, { recordFail: true }).handle, send([YEARLY, "t1"])), [502, "record_failed"]);
});
