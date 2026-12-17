import { restRecorder } from "../_shared/dangolRecord.ts";
import { createPushVerifier } from "../_shared/googlePush.ts";
import { createPlayDeveloperApi, readServiceAccount } from "../_shared/playDeveloperApi.ts";
import { pickKey } from "../_shared/supabaseKeys.ts";
import { createHandler } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const secret = pickKey(Deno.env.get("SUPABASE_SECRET_KEYS"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const account = readServiceAccount(Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT"));
// Pub/Sub 푸시 구독에 넣은 서비스 계정 이메일. 받는 주소(audience)는 이 함수의 주소다
const pushAccount = Deno.env.get("PLAY_PUSH_SERVICE_ACCOUNT");
const packageName = Deno.env.get("APP_PACKAGE_NAME") ?? "com.fumineko.app";

Deno.serve(
  createHandler({
    packageName,
    verify: url && pushAccount ? createPushVerifier({ audience: `${url}/functions/v1/play-notifications`, email: pushAccount }) : null,
    play: account && createPlayDeveloperApi(account, packageName),
    record: url && secret ? restRecorder(url, secret, fetch, "record_dangol_purchase") : null,
    now: () => Date.now(),
    log: (message) => console.warn(message),
  }),
);
