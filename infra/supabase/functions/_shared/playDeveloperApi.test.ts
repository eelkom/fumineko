import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { Buffer } from "node:buffer";
import { createPlayDeveloperApi, PlayUnavailableError, readServiceAccount } from "./playDeveloperApi.ts";
import { NOW } from "./playFake.ts";

const pair = (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
const pkcs8 = Buffer.from(await crypto.subtle.exportKey("pkcs8", pair.privateKey)).toString("base64");
const account = { client_email: "play@example.iam.gserviceaccount.com", private_key: `-----BEGIN PRIVATE KEY-----\n${pkcs8}\n-----END PRIVATE KEY-----\n` };

/** 접근 토큰은 늘 주고, 나머지는 정한 응답을 준다 */
function setup(reply: () => Response | Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let now = NOW;
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return String(input).startsWith("https://oauth2.") ? Response.json({ access_token: "at", expires_in: 3600 }) : await reply();
  }) as typeof fetch;
  return { api: createPlayDeveloperApi(account, "com.fumineko.app", fetcher, () => now), calls, wait: (ms: number) => (now += ms) };
}

Deno.test("#632 AC-5 서비스 계정 키로 서명한 요청을 접근 토큰과 바꿔 구독을 묻는다", async () => {
  const { api, calls } = setup(() => Response.json({ subscriptionState: "SUBSCRIPTION_STATE_ACTIVE" }));
  assertEquals((await api.subscription("a/b"))?.subscriptionState, "SUBSCRIPTION_STATE_ACTIVE");
  const [head, body, signature] = new URLSearchParams(String(calls[0]?.init?.body)).get("assertion")!.split(".") as [string, string, string];
  const claims = JSON.parse(Buffer.from(body, "base64url").toString());
  assertEquals(claims, { iss: account.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: NOW / 1000, exp: NOW / 1000 + 3600 });
  assertEquals(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", pair.publicKey, Buffer.from(signature, "base64url"), new TextEncoder().encode(`${head}.${body}`)), true);
  assertEquals(calls[1]?.url, "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.fumineko.app/purchases/subscriptionsv2/tokens/a%2Fb");
  assertEquals((calls[1]?.init?.headers as Record<string, string>).Authorization, "Bearer at");
});

Deno.test("접근 토큰은 끝나기 전까지 다시 쓰고, 끝날 때가 되면 새로 받는다", async () => {
  const { api, calls, wait } = setup(() => Response.json({}));
  const asked = () => calls.filter((c) => c.url.startsWith("https://oauth2.")).length;
  await api.product("t");
  await api.product("t");
  assertEquals(asked(), 1);
  wait(3600_000);
  await api.product("t");
  assertEquals(asked(), 2);
});

Deno.test("#632 AC-5 모르는 토큰은 null이고, 권한 없음과 서버 오류와 끊긴 연결은 묻지 못한 것이다", async () => {
  for (const status of [400, 404, 410]) assertEquals(await setup(() => new Response(null, { status })).api.product("t"), null);
  for (const status of [401, 403, 429, 500]) await assertRejects(() => setup(() => new Response(null, { status })).api.product("t"), PlayUnavailableError);
  await assertRejects(() => setup(() => Promise.reject(new TypeError("net"))).api.subscription("t"), PlayUnavailableError);
});

Deno.test("#632 AC-3 종류마다 맞는 주소로 승인하고, 실패하면 던진다", async () => {
  const { api, calls } = setup(() => new Response(null, { status: 204 }));
  await api.acknowledge("subscription", "y", "t1");
  await api.acknowledge("product", "l", "t2");
  const paths = calls.filter((c) => c.url.includes("acknowledge")).map((c) => c.url.split("/purchases/")[1]);
  assertEquals(paths, ["subscriptions/y/tokens/t1:acknowledge", "products/l/tokens/t2:acknowledge"]);
  await assertRejects(() => setup(() => new Response(null, { status: 500 })).api.acknowledge("product", "l", "t"), PlayUnavailableError);
});

Deno.test("서비스 계정 설정이 없거나 모양이 다르면 null이고, 쓸 수 없는 키는 묻지 못한 것이다", async () => {
  for (const bad of [undefined, "", "{", "null", "{}", '{"client_email":"a"}']) assertEquals(readServiceAccount(bad), null);
  assertEquals(readServiceAccount(JSON.stringify({ ...account, project_id: "x" })), account);
  await assertRejects(() => createPlayDeveloperApi({ ...account, private_key: "nope" }, "p").product("t"), PlayUnavailableError);
});
