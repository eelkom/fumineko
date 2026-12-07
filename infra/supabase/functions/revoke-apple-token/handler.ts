/**
 * Apple 토큰 취소. 앱에서 Apple로 가입한 사람이 회원탈퇴할 때, 앱이 Apple 확인 시트로 받은 인가 코드를 보낸다.
 * 코드를 Apple 토큰으로 바꾸고 그 토큰을 Apple에 취소한다(App Store 심사 지침 5.1.1(v)). 토큰은 남기지 않는다.
 * 런타임(Deno)과 바깥 호출은 deps로 받아 시험한다. 진입점은 `index.ts`
 */

/** 함수 비밀 설정. 값은 Supabase 대시보드(Edge Functions > Secrets)에만 있다 */
export type AppleSecrets = { teamId?: string; keyId?: string; privateKey?: string; clientId: string };

/** 로그인한 사람의 Apple 신원. 없으면 Apple 계정이 아니다 */
export type SignedInUser = { id: string; appleSub: string | null };

export type Deps = {
  secrets: AppleSecrets;
  /** 요청의 Authorization 헤더로 로그인한 사람을 읽는다. 로그인하지 않았으면 null */
  getUser(authorization: string): Promise<SignedInUser | null>;
  fetch: typeof fetch;
  /** 지금 시각(초) */
  now(): number;
};

/**
 * 함수가 Supabase Auth를 부를 때 쓰는 공개 키. 플랫폼이 주는 `SUPABASE_PUBLISHABLE_KEYS`(이름과 키의 JSON)에서 `default`나 첫 키를 고르고,
 * 그것이 없는 환경(옛 로컬 CLI)에서만 옛 `SUPABASE_ANON_KEY`를 쓴다
 */
export function publishableKey(keys: string | undefined, legacy: string | undefined): string | undefined {
  try {
    const parsed: unknown = keys ? JSON.parse(keys) : null;
    if (parsed && typeof parsed === "object") {
      const named = parsed as Record<string, unknown>;
      const key = named["default"] ?? Object.values(named)[0];
      if (typeof key === "string" && key) return key;
    }
  } catch {
    // 읽을 수 없으면 옛 키로 간다
  }
  return legacy || undefined;
}

export const APPLE_AUTH = "https://appleid.apple.com";
const CLIENT_SECRET_SECONDS = 300;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** 실패 종류. `packages/contracts`의 REVOKE_APPLE_TOKEN_ERRORS와 같다(테스트가 대조한다) */
export const ERRORS = ["method_not_allowed", "unauthorized", "not_apple", "bad_request", "not_configured", "apple_token", "other_user", "apple_revoke"] as const;
type ErrorKind = (typeof ERRORS)[number];

/** 실패는 종류만 돌려준다. 코드, 토큰, Apple 응답 본문은 싣지 않는다 */
const reply = (status: number, error?: ErrorKind) =>
  new Response(error ? JSON.stringify({ error }) : null, { status, headers: { ...cors, ...(error && { "Content-Type": "application/json" }) } });

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const b64urlJson = (value: unknown) => b64url(new TextEncoder().encode(JSON.stringify(value)));

function pemToPkcs8(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/** Apple이 요구하는 client_secret. .p8 키(ES256)로 서명한 짧은 JWT다 */
export async function appleClientSecret({ teamId, keyId, privateKey, clientId }: Required<AppleSecrets>, now: number): Promise<string> {
  const key = await crypto.subtle.importKey("pkcs8", pemToPkcs8(privateKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const input = `${b64urlJson({ alg: "ES256", kid: keyId })}.${b64urlJson({ iss: teamId, iat: now, exp: now + CLIENT_SECRET_SECONDS, aud: APPLE_AUTH, sub: clientId })}`;
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(input)));
  return `${input}.${b64url(signature)}`;
}

/** Apple이 TLS로 바로 돌려준 id_token의 sub. 서명은 보지 않는다(코드 주인 확인에만 쓴다) */
function idTokenSub(idToken: unknown): string | null {
  if (typeof idToken !== "string") return null;
  try {
    const payload = idToken.split(".")[1] ?? "";
    const json = JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    return typeof json.sub === "string" ? json.sub : null;
  } catch {
    return null;
  }
}

async function readCode(req: Request): Promise<string | null> {
  try {
    const body = await req.json();
    const code = body?.authorizationCode;
    return typeof code === "string" && code.length > 0 ? code : null;
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps) {
  const post = (path: string, form: Record<string, string>) =>
    deps.fetch(`${APPLE_AUTH}${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) });

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return reply(204);
    if (req.method !== "POST") return reply(405, "method_not_allowed");

    const authorization = req.headers.get("Authorization");
    const user = authorization ? await deps.getUser(authorization) : null;
    if (!user) return reply(401, "unauthorized");
    if (!user.appleSub) return reply(403, "not_apple");

    // 요청 모양은 contracts의 RevokeAppleTokenRequest다
    const code = await readCode(req);
    if (!code) return reply(400, "bad_request");

    const { teamId, keyId, privateKey, clientId } = deps.secrets;
    if (!teamId || !keyId || !privateKey) return reply(500, "not_configured");
    let clientSecret: string;
    try {
      clientSecret = await appleClientSecret({ teamId, keyId, privateKey, clientId }, deps.now());
    } catch {
      // .p8 내용이 잘못 들어갔다
      return reply(500, "not_configured");
    }

    let tokens: { id_token?: unknown; refresh_token?: unknown; access_token?: unknown };
    try {
      const tokenRes = await post("/auth/token", { client_id: clientId, client_secret: clientSecret, code, grant_type: "authorization_code" });
      if (!tokenRes.ok) return reply(502, "apple_token");
      tokens = await tokenRes.json();
    } catch {
      return reply(502, "apple_token");
    }
    // 다른 Apple 사용자의 코드로 그 사람의 연결을 끊지 못하게 한다
    if (idTokenSub(tokens.id_token) !== user.appleSub) return reply(403, "other_user");
    const [token, hint] = typeof tokens.refresh_token === "string" ? [tokens.refresh_token, "refresh_token"] : [tokens.access_token, "access_token"];
    if (typeof token !== "string") return reply(502, "apple_token");

    try {
      const revokeRes = await post("/auth/revoke", { client_id: clientId, client_secret: clientSecret, token, token_type_hint: hint });
      if (!revokeRes.ok) return reply(502, "apple_revoke");
    } catch {
      return reply(502, "apple_revoke");
    }
    return reply(204);
  };
}
