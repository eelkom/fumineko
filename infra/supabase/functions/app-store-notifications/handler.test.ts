import { assertEquals } from "jsr:@std/assert@1";
import { createAppStoreJws } from "../_shared/appStoreJws.ts";
import type { RecordResult } from "../_shared/dangolRecord.ts";
import { CERT, signTestJws } from "../_shared/testChain.ts";
import { createHandler } from "./handler.ts";

const NOW = Date.parse("2026-12-14T00:00:00Z");

const tx = (overrides: Record<string, unknown> = {}) => ({
  bundleId: "com.fumineko.app",
  environment: "Production",
  productId: "com.fumineko.app.dangol.monthly",
  transactionId: "t2",
  originalTransactionId: "o1",
  purchaseDate: NOW - 1000,
  expiresDate: NOW + 30 * 86_400_000,
  signedDate: NOW - 1000,
  ...overrides,
});

const notification = (type: string, inner: string | undefined = signTestJws(tx()), bundleId = "com.fumineko.app") => ({
  notificationType: type,
  notificationUUID: "f0000000-0000-4000-8000-000000000001",
  signedDate: NOW - 500,
  data: { bundleId, environment: "Production", signedTransactionInfo: inner },
});

function setup({ result = "applied" as RecordResult, fail = false, configured = true } = {}) {
  const recorded: Record<string, unknown>[] = [];
  const handle = createHandler({
    jws: createAppStoreJws([CERT.root], () => NOW),
    bundleId: "com.fumineko.app",
    record: configured
      ? async (args) => {
          if (fail) throw new Error("db down");
          recorded.push(args);
          return result;
        }
      : null,
    log: () => undefined,
  });
  return { handle, recorded };
}

const post = (body: unknown, method = "POST") =>
  new Request("https://x.supabase.co/functions/v1/app-store-notifications", { method, body: method === "POST" ? JSON.stringify(body) : undefined });

Deno.test("AC-8 갱신 알림의 거래를 계정 없이 기록 규칙에 넘긴다", async () => {
  const { handle, recorded } = setup();
  const res = await handle(post({ signedPayload: signTestJws(notification("DID_RENEW")) }));
  assertEquals(res.status, 200);
  assertEquals(recorded.length, 1);
  assertEquals(recorded[0]?.p_user, null);
  assertEquals(recorded[0]?.p_transaction, "t2");
});

Deno.test("AC-8 환불 알림은 환불 시각을 넘긴다", async () => {
  const { handle, recorded } = setup();
  const revoked = NOW - 100;
  await handle(post({ signedPayload: signTestJws(notification("REFUND", signTestJws(tx({ revocationDate: revoked })))) }));
  assertEquals(recorded[0]?.p_revoked, new Date(revoked).toISOString());
});

Deno.test("AC-8 모르는 거래나 이미 반영한 거래도 200이다", async () => {
  for (const result of ["unknown", "stale"] as const) {
    assertEquals((await setup({ result }).handle(post({ signedPayload: signTestJws(notification("EXPIRED")) }))).status, 200);
  }
});

Deno.test("바깥이나 안쪽 서명이 틀리면 401이고 기록하지 않는다", async () => {
  const { handle, recorded } = setup();
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW"), { tamper: true }) }))).status, 401);
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW", signTestJws(tx(), { tamper: true }))) }))).status, 401);
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW", signTestJws(tx(), { variant: "unmarked" }))) }))).status, 401);
  assertEquals(recorded.length, 0);
});

Deno.test("다른 앱의 알림, 거래 없는 알림, 값이 빠진 거래는 기록하지 않고 200이다", async () => {
  const { handle, recorded } = setup();
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW", undefined, "com.other.app")) }))).status, 200);
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW", signTestJws(tx({ bundleId: "com.other.app" })))) }))).status, 200);
  assertEquals((await handle(post({ signedPayload: signTestJws({ notificationType: "TEST", data: { bundleId: "com.fumineko.app" } }) }))).status, 200);
  assertEquals((await handle(post({ signedPayload: signTestJws(notification("DID_RENEW", signTestJws(tx({ purchaseDate: undefined })))) }))).status, 200);
  assertEquals(recorded.length, 0);
});

Deno.test("기록에 실패하거나 비밀 키가 없으면 500이라 Apple이 다시 보낸다", async () => {
  assertEquals((await setup({ fail: true }).handle(post({ signedPayload: signTestJws(notification("DID_RENEW")) }))).status, 500);
  assertEquals((await setup({ configured: false }).handle(post({ signedPayload: signTestJws(notification("DID_RENEW")) }))).status, 500);
});

Deno.test("본문이 틀리면 400, POST가 아니면 405다", async () => {
  const { handle } = setup();
  assertEquals((await handle(post({}))).status, 400);
  assertEquals((await handle(post(null, "GET"))).status, 405);
});
