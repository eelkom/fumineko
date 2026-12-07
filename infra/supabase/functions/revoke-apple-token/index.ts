import { createHandler, publishableKey, type SignedInUser } from "./handler.ts";

/** 앱 번들 ID. Apple 로그인의 client_id다(공개 값) */
const BUNDLE_ID = "com.fumineko.app";

type Identity = { provider?: string; identity_data?: { sub?: string } };

/** 요청의 세션 토큰으로 Supabase Auth에 물어 로그인한 사람과 그 Apple 신원을 읽는다 */
async function getUser(authorization: string): Promise<SignedInUser | null> {
  const url = Deno.env.get("SUPABASE_URL");
  const apikey = publishableKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"), Deno.env.get("SUPABASE_ANON_KEY"));
  if (!url || !apikey) return null;
  const res = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: authorization, apikey } });
  if (!res.ok) return null;
  const user = await res.json();
  if (typeof user?.id !== "string") return null;
  const apple = (user.identities as Identity[] | undefined)?.find((i) => i.provider === "apple");
  return { id: user.id, appleSub: apple?.identity_data?.sub ?? null };
}

Deno.serve(
  createHandler({
    secrets: {
      teamId: Deno.env.get("APPLE_TEAM_ID"),
      keyId: Deno.env.get("APPLE_KEY_ID"),
      privateKey: Deno.env.get("APPLE_PRIVATE_KEY"),
      clientId: Deno.env.get("APPLE_CLIENT_ID") ?? BUNDLE_ID,
    },
    getUser,
    fetch,
    now: () => Math.floor(Date.now() / 1000),
  }),
);
