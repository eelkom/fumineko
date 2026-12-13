import { assertEquals } from "jsr:@std/assert@1";
import {
  DANGOL_TRANSACTION_RESULTS,
  DANGOL_TRANSACTIONS_ERRORS,
  DANGOL_TRANSACTIONS_FUNCTION,
  DANGOL_TRANSACTIONS_MAX,
  type DangolTransactionsRequest,
} from "../../../../packages/contracts/src/dangolPurchase.ts";
import { createAppStoreJws } from "../_shared/appStoreJws.ts";
import type { RecordResult } from "../_shared/dangolRecord.ts";
import { CERT, signTestJws } from "../_shared/testChain.ts";
import { createHandler, ERRORS, MAX_TRANSACTIONS, RESULTS } from "./handler.ts";

const NOW = Date.parse("2026-12-14T00:00:00Z");
const ME = "6f1c2d3e-0000-4000-8000-000000000001";

const tx = (overrides: Record<string, unknown> = {}) => ({
  bundleId: "com.fumineko.app",
  environment: "Sandbox",
  productId: "com.fumineko.app.dangol.yearly",
  transactionId: "t1",
  originalTransactionId: "o1",
  purchaseDate: NOW - 1000,
  expiresDate: NOW + 7 * 86_400_000,
  signedDate: NOW - 1000,
  offerType: 1,
  offerDiscountType: "FREE_TRIAL",
  ...overrides,
});

function setup({ result = "applied" as RecordResult, fail = false, configured = true } = {}) {
  const recorded: Record<string, unknown>[] = [];
  const logs: string[] = [];
  const handle = createHandler({
    jws: createAppStoreJws([CERT.root], () => NOW),
    bundleId: "com.fumineko.app",
    getUserId: async (auth) => (auth === "Bearer good" ? ME : null),
    record: configured
      ? async (args) => {
          if (fail) throw new Error("db down");
          recorded.push(args);
          return result;
        }
      : null,
    log: (m) => logs.push(m),
  });
  return { handle, recorded, logs };
}

const request = (body: unknown, auth: string | null = "Bearer good", method = "POST") =>
  new Request(`https://x.supabase.co/functions/v1/${DANGOL_TRANSACTIONS_FUNCTION}`, {
    method,
    headers: auth ? { Authorization: auth } : {},
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
const send = (transactions: string[]): DangolTransactionsRequest => ({ transactions });

Deno.test("계약과 같은 결과, 실패 종류, 상한을 쓴다", () => {
  assertEquals([...RESULTS], [...DANGOL_TRANSACTION_RESULTS]);
  assertEquals([...ERRORS], [...DANGOL_TRANSACTIONS_ERRORS]);
  assertEquals(MAX_TRANSACTIONS, DANGOL_TRANSACTIONS_MAX);
});

Deno.test("AC-8 로그인한 사람의 체험 거래를 계정에 남긴다", async () => {
  const { handle, recorded } = setup();
  const res = await handle(request(send([signTestJws(tx({ appAccountToken: ME.toUpperCase() }))])));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { results: ["applied"] });
  assertEquals(recorded, [
    {
      p_user: ME,
      p_original: "o1",
      p_transaction: "t1",
      p_product: "com.fumineko.app.dangol.yearly",
      p_environment: "Sandbox",
      p_purchased: new Date(NOW - 1000).toISOString(),
      p_expires: new Date(NOW + 7 * 86_400_000).toISOString(),
      p_revoked: null,
      p_trial: true,
      p_signed: new Date(NOW - 1000).toISOString(),
    },
  ]);
});

Deno.test("AC-8 로그인 전에 산 거래(토큰 없음)도 원거래로 계정에 잇는다", async () => {
  const { handle, recorded } = setup();
  const res = await handle(request(send([signTestJws(tx({ productId: "com.fumineko.app.dangol.lifetime", expiresDate: undefined, offerType: undefined }))])));
  assertEquals(await res.json(), { results: ["applied"] });
  assertEquals(recorded[0]?.p_expires, null);
  assertEquals(recorded[0]?.p_trial, false);
});

Deno.test("AC-8 다른 계정 토큰, 다른 앱, 틀린 서명, 빠진 값은 기록하지 않고 invalid다", async () => {
  const { handle, recorded } = setup();
  const res = await handle(
    request(
      send([
        signTestJws(tx({ appAccountToken: "00000000-0000-4000-8000-000000000999" })),
        signTestJws(tx({ bundleId: "com.other.app" })),
        signTestJws(tx(), { tamper: true }),
        signTestJws(tx({ environment: "Xcode" })),
        signTestJws(tx({ originalTransactionId: undefined })),
        signTestJws(tx({ signedDate: undefined })),
      ]),
    ),
  );
  assertEquals(await res.json(), { results: ["invalid", "invalid", "invalid", "invalid", "invalid", "invalid"] });
  assertEquals(recorded.length, 0);
});

Deno.test("AC-8 기록 함수의 결과를 거래마다 그대로 돌려준다", async () => {
  for (const result of ["stale", "other_account"] as const) {
    const { handle } = setup({ result });
    assertEquals(await (await handle(request(send([signTestJws(tx())])))).json(), { results: [result] });
  }
});

Deno.test("로그인하지 않았으면 401이고 기록하지 않는다", async () => {
  for (const auth of [null, "Bearer bad"]) {
    const { handle, recorded } = setup();
    const res = await handle(request(send([signTestJws(tx())]), auth));
    assertEquals(res.status, 401);
    assertEquals(await res.json(), { error: "unauthorized" });
    assertEquals(recorded.length, 0);
  }
});

Deno.test("요청 모양이 틀리면 400이다", async () => {
  const { handle } = setup();
  for (const body of [{}, { transactions: [] }, { transactions: [1] }, { transactions: [""] }, { transactions: Array(MAX_TRANSACTIONS + 1).fill("a.b.c") }]) {
    const res = await handle(request(body));
    assertEquals(res.status, 400, JSON.stringify(body).slice(0, 40));
  }
});

Deno.test("비밀 키가 없으면 500 not_configured, 기록에 실패하면 502 record_failed다", async () => {
  assertEquals(await (await setup({ configured: false }).handle(request(send([signTestJws(tx())])))).json(), { error: "not_configured" });
  const res = await setup({ fail: true }).handle(request(send([signTestJws(tx())])));
  assertEquals(res.status, 502);
  assertEquals(await res.json(), { error: "record_failed" });
});

Deno.test("POST만 받고 OPTIONS는 CORS로 답한다", async () => {
  const { handle } = setup();
  assertEquals((await handle(request(null, "Bearer good", "GET"))).status, 405);
  const options = await handle(request(null, null, "OPTIONS"));
  assertEquals(options.status, 204);
  assertEquals(options.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
});
