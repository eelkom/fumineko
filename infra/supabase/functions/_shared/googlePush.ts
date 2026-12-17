/**
 * Pub/Sub 푸시가 붙인 Google 서명 ID 토큰을 확인한다. 서명(Google 공개 키), 발급자, 받는 주소, 기한, 정해 둔 서비스 계정이 모두 맞아야 한다
 */
import { Buffer } from "node:buffer";

const KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
/** 기기 시계 차이를 봐주는 폭 */
const LEEWAY_S = 60;
/** 모르는 열쇠 번호로 열쇠 목록을 다시 받는 것은 이 사이에 한 번뿐이다 */
const REFETCH_MS = 60_000;

type Jwk = JsonWebKey & { kid?: string };

export type PushVerifier = (authorization: string | null) => Promise<boolean>;

/** 맞으면 true, 어긋나면 false. Google의 열쇠를 받지 못해 확인할 수 없으면 던진다 */
export function createPushVerifier({ audience, email }: { audience: string; email: string }, fetcher: typeof fetch = fetch, clock: () => number = () => Date.now()): PushVerifier {
  let keys: Jwk[] = [];
  let fetchedAt = Number.NEGATIVE_INFINITY;

  async function keyOf(kid: string): Promise<Jwk | undefined> {
    const known = keys.find((k) => k.kid === kid);
    if (known || clock() - fetchedAt < REFETCH_MS) return known;
    const res = await fetcher(KEYS_URL);
    if (!res.ok) throw new Error(`google keys ${res.status}`);
    keys = ((await res.json()) as { keys?: Jwk[] }).keys ?? [];
    fetchedAt = clock();
    return keys.find((k) => k.kid === kid);
  }

  const decode = (part: string): Record<string, unknown> | null => {
    try {
      const value: unknown = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
      return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  return async (authorization) => {
    const parts = /^Bearer (\S+)$/i.exec(authorization ?? "")?.[1]?.split(".");
    if (parts?.length !== 3) return false;
    const [head, body, signature] = parts as [string, string, string];
    const header = decode(head);
    const claims = decode(body);
    if (!claims || header?.alg !== "RS256" || typeof header.kid !== "string") return false;
    // 값이 어긋난 토큰은 열쇠를 받기 전에 거른다
    const now = clock() / 1000;
    if (!ISSUERS.has(String(claims.iss)) || claims.aud !== audience) return false;
    if (typeof claims.exp !== "number" || claims.exp + LEEWAY_S < now) return false;
    if (claims.email_verified !== true || String(claims.email).toLowerCase() !== email.toLowerCase()) return false;
    const jwk = await keyOf(header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, Buffer.from(signature, "base64url"), new TextEncoder().encode(`${head}.${body}`));
  };
}
