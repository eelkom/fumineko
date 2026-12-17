import { restRecorder } from "../_shared/dangolRecord.ts";
import { createPlayDeveloperApi, readServiceAccount } from "../_shared/playDeveloperApi.ts";
import { pickKey } from "../_shared/supabaseKeys.ts";
import { restUserId } from "../_shared/supabaseUser.ts";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const publishable = pickKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"), Deno.env.get("SUPABASE_ANON_KEY"));
const secret = pickKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const account = readServiceAccount(Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT"));

Deno.serve(
  createHandler({
    // 앱 패키지 이름(공개 값)
    play: account && createPlayDeveloperApi(account, Deno.env.get("APP_PACKAGE_NAME") ?? "com.fumineko.app"),
    getUserId: restUserId(url, publishable),
    record: url && secret ? restRecorder(url, secret, fetch, "record_dangol_purchase") : null,
    now: () => Date.now(),
    log: (message) => console.warn(message),
  }),
);
