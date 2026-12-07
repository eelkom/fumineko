import { assert, assertEquals } from "jsr:@std/assert@1";
import { REVOKE_APPLE_TOKEN_ERRORS, REVOKE_APPLE_TOKEN_FUNCTION, type RevokeAppleTokenRequest } from "../../../../packages/contracts/src/appleRevoke.ts";
import { APPLE_AUTH, appleClientSecret, createHandler, ERRORS, publishableKey, type Deps, type SignedInUser } from "./handler.ts";

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fakeIdToken = (sub: string) => `x.${b64url(new TextEncoder().encode(JSON.stringify({ sub })))}.y`;

async function testKey() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END PRIVATE KEY-----`;
  return { pem, publicKey: pair.publicKey };
}

type Call = { url: string; form: Record<string, string> };

async function setup({ user = { id: "u1", appleSub: "apple-1" } as SignedInUser | null, sub = "apple-1", token = 200, revoke = 200, configured = true, privateKey = "", tokenBody = "", network = false } = {}) {
  const pem = privateKey || (await testKey()).pem;
  const calls: Call[] = [];
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, form: Object.fromEntries(new URLSearchParams(String(init?.body))) });
    if (network) throw new TypeError("network");
    if (url.endsWith("/auth/token") && tokenBody) return new Response(tokenBody, { status: token });
    if (url.endsWith("/auth/token")) return new Response(JSON.stringify({ refresh_token: "refresh-1", access_token: "access-1", id_token: fakeIdToken(sub) }), { status: token });
    return new Response(null, { status: revoke });
  }) as typeof globalThis.fetch;
  const deps: Deps = {
    secrets: configured ? { teamId: "TEAM", keyId: "KEY", privateKey: pem, clientId: "com.fumineko.app" } : { clientId: "com.fumineko.app" },
    getUser: async (auth) => (auth === "Bearer good" ? user : null),
    fetch,
    now: () => 1_800_000_000,
  };
  return { handle: createHandler(deps), calls };
}

const valid: RevokeAppleTokenRequest = { authorizationCode: "code-1" };
const request = (body: unknown = valid, auth: string | null = "Bearer good") =>
  new Request("https://x.supabase.co/functions/v1/revoke-apple-token", { method: "POST", headers: auth ? { Authorization: auth } : {}, body: JSON.stringify(body) });

const errorOf = async (res: Response) => (await res.json()).error;

Deno.test("#373 AC-6 인가 코드를 토큰으로 바꾸고 refresh 토큰을 Apple에 취소한다", async () => {
  const { handle, calls } = await setup();
  const res = await handle(request());
  assertEquals(res.status, 204);
  assertEquals(calls.map((c) => c.url), [`${APPLE_AUTH}/auth/token`, `${APPLE_AUTH}/auth/revoke`]);
  assertEquals(calls[0]!.form.code, "code-1");
  assertEquals(calls[0]!.form.grant_type, "authorization_code");
  assertEquals(calls[1]!.form.token, "refresh-1");
  assertEquals(calls[1]!.form.token_type_hint, "refresh_token");
  assertEquals(calls[1]!.form.client_id, "com.fumineko.app");
});

Deno.test("#373 AC-7 로그인하지 않은 요청은 Apple을 부르지 않고 거절한다", async () => {
  const { handle, calls } = await setup();
  assertEquals((await handle(request(undefined, null))).status, 401);
  const bad = await handle(request(undefined, "Bearer forged"));
  assertEquals([bad.status, await errorOf(bad)], [401, "unauthorized"]);
  assertEquals(calls, []);
});

Deno.test("#373 AC-7 Apple 계정이 아닌 사용자는 거절한다", async () => {
  const { handle, calls } = await setup({ user: { id: "u2", appleSub: null } });
  const res = await handle(request());
  assertEquals([res.status, await errorOf(res)], [403, "not_apple"]);
  assertEquals(calls, []);
});

Deno.test("#373 AC-7 다른 Apple 사용자의 코드면 취소하지 않는다", async () => {
  const { handle, calls } = await setup({ sub: "apple-other" });
  const res = await handle(request());
  assertEquals([res.status, await errorOf(res)], [403, "other_user"]);
  assertEquals(calls.map((c) => c.url), [`${APPLE_AUTH}/auth/token`]);
});

Deno.test("#373 AC-7 비밀 설정이 없으면 Apple을 부르지 않고 설정 누락을 돌려준다", async () => {
  const { handle, calls } = await setup({ configured: false });
  const res = await handle(request());
  assertEquals([res.status, await errorOf(res)], [500, "not_configured"]);
  assertEquals(calls, []);
});

Deno.test("#373 AC-8 Apple 실패는 종류만 돌려주고 코드와 토큰을 싣지 않는다", async () => {
  for (const [opts, kind] of [[{ token: 400 }, "apple_token"], [{ revoke: 400 }, "apple_revoke"]] as const) {
    const { handle } = await setup(opts);
    const res = await handle(request());
    const text = await res.text();
    assertEquals(res.status, 502);
    assertEquals(JSON.parse(text).error, kind);
    assert(!text.includes("code-1") && !text.includes("refresh-1"));
  }
});

Deno.test("#373 AC-8 .p8 형식 오류, JSON이 아닌 Apple 응답, 네트워크 실패도 CORS 헤더와 종류를 담아 답한다", async () => {
  const cases = [
    [{ privateKey: "-----BEGIN PRIVATE KEY-----\nbm90LWEta2V5\n-----END PRIVATE KEY-----" }, 500, "not_configured"],
    [{ tokenBody: "<html>busy</html>" }, 502, "apple_token"],
    [{ network: true }, 502, "apple_token"],
  ] as const;
  for (const [opts, status, kind] of cases) {
    const { handle } = await setup(opts);
    const res = await handle(request());
    assertEquals([res.status, await errorOf(res)], [status, kind]);
    assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
  }
});

Deno.test("코드가 없거나 POST가 아니면 거절하고, 사전 요청(OPTIONS)에는 CORS로 답한다", async () => {
  const { handle } = await setup();
  assertEquals((await handle(request({}))).status, 400);
  assertEquals((await handle(new Request("https://x/f", { method: "GET", headers: { Authorization: "Bearer good" } }))).status, 405);
  const pre = await handle(new Request("https://x/f", { method: "OPTIONS" }));
  assertEquals(pre.status, 204);
  assert(pre.headers.get("Access-Control-Allow-Headers")?.includes("authorization"));
});

Deno.test("client_secret은 .p8 키로 서명한 ES256 JWT이고 팀, 키, 번들 ID, 5분 만료를 담는다", async () => {
  const { pem, publicKey } = await testKey();
  const jwt = await appleClientSecret({ teamId: "TEAM", keyId: "KEY", privateKey: pem, clientId: "com.fumineko.app" }, 1000);
  const [h, p, s] = jwt.split(".");
  const decode = (part: string) => JSON.parse(atob(part.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
  assertEquals(decode(h!), { alg: "ES256", kid: "KEY" });
  assertEquals(decode(p!), { iss: "TEAM", iat: 1000, exp: 1300, aud: APPLE_AUTH, sub: "com.fumineko.app" });
  const sig = Uint8Array.from(atob(s!.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(s!.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  assert(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, sig, new TextEncoder().encode(`${h}.${p}`)));
});

Deno.test("#373 AC-9 함수 이름, 실패 종류가 packages/contracts 계약과 같다", () => {
  assertEquals(new URL(import.meta.url).pathname.split("/").at(-2), REVOKE_APPLE_TOKEN_FUNCTION);
  assertEquals([...ERRORS], [...REVOKE_APPLE_TOKEN_ERRORS]);
});

Deno.test("#373 Supabase Auth에는 새 공개 키(default, 없으면 첫 키)를 쓰고, 없을 때만 옛 anon 키를 쓴다", () => {
  assertEquals(publishableKey(JSON.stringify({ other: "sb_publishable_b", default: "sb_publishable_a" }), "legacy"), "sb_publishable_a");
  assertEquals(publishableKey(JSON.stringify({ app: "sb_publishable_b" }), "legacy"), "sb_publishable_b");
  assertEquals(publishableKey(undefined, "legacy"), "legacy");
  assertEquals(publishableKey("not json", "legacy"), "legacy");
  assertEquals(publishableKey("{}", undefined), undefined);
});
