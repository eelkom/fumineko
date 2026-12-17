import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { restRecorder } from "./dangolRecord.ts";

Deno.test("service_role 키로 기록 RPC를 부르고 결과를 읽는다", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify("applied"), { status: 200 });
  }) as typeof fetch;
  const record = restRecorder("https://x.supabase.co", "sb_secret_test", fetcher);
  assertEquals(await record({ p_original: "o1" }), "applied");
  assertEquals(calls[0]?.url, "https://x.supabase.co/rest/v1/rpc/record_dangol_transaction");
  const headers = calls[0]?.init?.headers as Record<string, string>;
  assertEquals(headers.apikey, "sb_secret_test");
  assertEquals(JSON.parse(String(calls[0]?.init?.body)), { p_original: "o1" });
});

Deno.test("실패 응답이나 모르는 결과면 던진다", async () => {
  const reply = (body: unknown, status: number) => restRecorder("https://x", "k", (async () => new Response(JSON.stringify(body), { status })) as typeof fetch);
  await assertRejects(() => reply("applied", 500)({}));
  await assertRejects(() => reply("weird", 200)({}));
});

Deno.test("#632 AC-5 Play 구매는 스토어를 함께 넘기는 기록 함수를 부른다", async () => {
  const urls: string[] = [];
  const fetcher = (async (input: string | URL | Request) => {
    urls.push(String(input));
    return new Response(JSON.stringify("applied"), { status: 200 });
  }) as typeof fetch;
  await restRecorder("https://x.supabase.co", "k", fetcher, "record_dangol_purchase")({ p_store: "play" });
  assertEquals(urls, ["https://x.supabase.co/rest/v1/rpc/record_dangol_purchase"]);
});
