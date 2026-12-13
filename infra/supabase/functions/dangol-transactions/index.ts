import { createAppStoreJws } from "../_shared/appStoreJws.ts";
import { restRecorder } from "../_shared/dangolRecord.ts";
import { pickKey } from "../_shared/supabaseKeys.ts";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const publishable = pickKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"), Deno.env.get("SUPABASE_ANON_KEY"));
const secret = pickKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));

/** 요청의 세션 토큰으로 Supabase Auth에 물어 로그인한 사람의 id를 읽는다 */
async function getUserId(authorization: string): Promise<string | null> {
  if (!url || !publishable) return null;
  const res = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: authorization, apikey: publishable } });
  if (!res.ok) return null;
  const user = await res.json();
  return typeof user?.id === "string" ? user.id : null;
}

Deno.serve(
  createHandler({
    jws: createAppStoreJws(),
    // 앱 번들 ID(공개 값)
    bundleId: Deno.env.get("APP_BUNDLE_ID") ?? "com.fumineko.app",
    getUserId,
    record: url && secret ? restRecorder(url, secret) : null,
    log: (message) => console.warn(message),
  }),
);
