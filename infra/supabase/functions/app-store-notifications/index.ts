import { createAppStoreJws } from "../_shared/appStoreJws.ts";
import { restRecorder } from "../_shared/dangolRecord.ts";
import { pickKey } from "../_shared/supabaseKeys.ts";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const secret = pickKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));

Deno.serve(
  createHandler({
    jws: createAppStoreJws(),
    // 앱 번들 ID(공개 값)
    bundleId: Deno.env.get("APP_BUNDLE_ID") ?? "com.fumineko.app",
    record: url && secret ? restRecorder(url, secret) : null,
    log: (message) => console.warn(message),
  }),
);
