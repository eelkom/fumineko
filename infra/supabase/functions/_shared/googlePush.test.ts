import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { Buffer } from "node:buffer";
import { createPushVerifier } from "./googlePush.ts";
import { NOW } from "./playFake.ts";

const ALG = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
const google = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
const stranger = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
const jwk = { ...(await crypto.subtle.exportKey("jwk", google.publicKey)), kid: "k1" };

const AUDIENCE = "https://x.supabase.co/functions/v1/play-notifications";
const EMAIL = "push@example.iam.gserviceaccount.com";
const claims = { iss: "https://accounts.google.com", aud: AUDIENCE, email: EMAIL, email_verified: true, exp: NOW / 1000 + 600 };
const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function token(over: Record<string, unknown> = {}, head: Record<string, unknown> = {}, key = google.privateKey) {
  const signed = `${part({ alg: "RS256", kid: "k1", ...head })}.${part({ ...claims, ...over })}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signed));
  return `Bearer ${signed}.${Buffer.from(signature).toString("base64url")}`;
}

function setup(ok = true) {
  let fetched = 0;
  const fetcher = (async () => {
    fetched++;
    return ok ? Response.json({ keys: [jwk] }) : new Response(null, { status: 503 });
  }) as typeof fetch;
  return { verify: createPushVerifier({ audience: AUDIENCE, email: EMAIL }, fetcher, () => NOW), fetched: () => fetched };
}

Deno.test("#632 AC-6 Google이 서명한 정해 둔 서비스 계정의 토큰만 받는다", async () => {
  const { verify, fetched } = setup();
  assertEquals(await verify(await token()), true);
  assertEquals(await verify(await token()), true);
  assertEquals(fetched(), 1, "열쇠는 한 번만 받는다");
});

Deno.test("#632 AC-6 서명, 발급자, 받는 주소, 계정, 기한, 알고리즘 중 하나라도 어긋나면 거절한다", async () => {
  const { verify } = setup();
  const bad = [
    null,
    "Bearer a.b",
    await token({}, {}, stranger.privateKey),
    await token({ iss: "https://evil.example" }),
    await token({ aud: "https://other.example" }),
    await token({ email: "other@example.com" }),
    await token({ email_verified: false }),
    await token({ exp: NOW / 1000 - 120 }),
    await token({ exp: undefined }),
    await token({}, { alg: "none" }),
    await token({}, { kid: "unknown" }),
  ];
  for (const [i, authorization] of bad.entries()) assertEquals(await verify(authorization), false, `#${i}`);
});

Deno.test("Google 열쇠를 받지 못하면 거절이 아니라 실패다(다시 받는다)", async () => {
  const authorization = await token();
  await assertRejects(() => setup(false).verify(authorization));
});
