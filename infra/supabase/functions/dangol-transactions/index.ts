import { createAppStoreJws } from "../_shared/appStoreJws.ts";
import { restRecorder } from "../_shared/dangolRecord.ts";
import { pickKey } from "../_shared/supabaseKeys.ts";
import { restUserId } from "../_shared/supabaseUser.ts";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const publishable = pickKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"), Deno.env.get("SUPABASE_ANON_KEY"));
const secret = pickKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));

Deno.serve(
  createHandler({
    jws: createAppStoreJws(),
    // 앱 번들 ID(공개 값)
    bundleId: Deno.env.get("APP_BUNDLE_ID") ?? "com.fumineko.app",
    getUserId: restUserId(url, publishable),
    record: url && secret ? restRecorder(url, secret) : null,
    log: (message) => console.warn(message),
  }),
);
