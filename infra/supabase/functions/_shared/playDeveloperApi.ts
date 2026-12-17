/**
 * Google Play Developer API 중 구매 조회와 승인. 서비스 계정 키로 접근 토큰을 만들어 부른다.
 * 키와 구매 토큰은 오류 문구에 싣지 않는다
 */
import { Buffer } from "node:buffer";

export type PurchaseKind = "subscription" | "product";

/** `purchases.subscriptionsv2.get` 응답 중 읽는 것 */
export type PlaySubscription = {
  subscriptionState?: string;
  startTime?: string;
  acknowledgementState?: string;
  testPurchase?: unknown;
  externalAccountIdentifiers?: { obfuscatedExternalAccountId?: string };
  lineItems?: { productId?: string; expiryTime?: string; offerPhase?: { freeTrial?: unknown } }[];
};

/** `purchases.productsv2.getproductpurchasev2` 응답 중 읽는 것 */
export type PlayProduct = {
  purchaseStateContext?: { purchaseState?: string };
  purchaseCompletionTime?: string;
  acknowledgementState?: string;
  testPurchaseContext?: unknown;
  obfuscatedExternalAccountId?: string;
  productLineItem?: { productId?: string }[];
};

export interface PlayDeveloperApi {
  /** Google이 모르는 토큰이면 null, 묻지 못했으면 던진다 */
  subscription(token: string): Promise<PlaySubscription | null>;
  product(token: string): Promise<PlayProduct | null>;
  acknowledge(kind: PurchaseKind, productId: string, token: string): Promise<void>;
}

/** Google에 묻지 못했거나 권한이 없다. 구매가 틀린 것이 아니라 다시 물어야 한다 */
export class PlayUnavailableError extends Error {}

export type ServiceAccount = { client_email: string; private_key: string };

/** 비밀 설정 `GOOGLE_PLAY_SERVICE_ACCOUNT`(서비스 계정 키 JSON)를 읽는다. 없거나 모양이 다르면 null */
export function readServiceAccount(json: string | undefined): ServiceAccount | null {
  try {
    const parsed = JSON.parse(json ?? "null") as Partial<ServiceAccount> | null;
    if (typeof parsed?.client_email !== "string" || typeof parsed.private_key !== "string") return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key };
  } catch {
    return null;
  }
}

const SCOPE = "https://www.googleapis.com/auth/androidpublisher";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";
const TIMEOUT_MS = 10_000;
/** 그 토큰을 모르거나 형식이 틀렸다는 답. 이 밖의 실패는 모두 묻지 못한 것이다 */
const UNKNOWN_TOKEN = new Set([400, 404, 410]);

const base64url = (value: string | ArrayBuffer) => Buffer.from(value as string).toString("base64url");

/** 서비스 계정 키로 서명한 요청(JWT). 접근 토큰 하나와 바꾼다 */
async function signAssertion(account: ServiceAccount, now: number): Promise<string> {
  const pem = account.private_key.replace(/-----[^-]+-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Buffer.from(pem, "base64"), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const iat = Math.floor(now / 1000);
  const head = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = base64url(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 }));
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${base64url(signature)}`;
}

export function createPlayDeveloperApi(account: ServiceAccount, packageName: string, fetcher: typeof fetch = fetch, clock: () => number = () => Date.now()): PlayDeveloperApi {
  let cached: { token: string; until: number } | null = null;

  async function call(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new PlayUnavailableError("play api unreachable");
    }
  }

  async function accessToken(): Promise<string> {
    if (cached && cached.until > clock()) return cached.token;
    const assertion = await signAssertion(account, clock()).catch(() => {
      throw new PlayUnavailableError("play service account key is not usable");
    });
    const res = await call(TOKEN_URL, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
    const body = res.ok ? ((await res.json()) as { access_token?: unknown; expires_in?: unknown }) : null;
    if (typeof body?.access_token !== "string") throw new PlayUnavailableError(`play access token ${res.status}`);
    // 끝나기 1분 전에 새로 받는다
    cached = { token: body.access_token, until: clock() + (Number(body.expires_in ?? 3600) - 60) * 1000 };
    return cached.token;
  }

  const base = `${API}/${encodeURIComponent(packageName)}/purchases`;

  async function read<T>(path: string): Promise<T | null> {
    const res = await call(`${base}/${path}`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
    if (UNKNOWN_TOKEN.has(res.status)) return null;
    if (!res.ok) throw new PlayUnavailableError(`play purchase read ${res.status}`);
    return (await res.json()) as T;
  }

  return {
    subscription: (token) => read(`subscriptionsv2/tokens/${encodeURIComponent(token)}`),
    product: (token) => read(`productsv2/tokens/${encodeURIComponent(token)}`),
    async acknowledge(kind, productId, token) {
      const path = `${kind === "subscription" ? "subscriptions" : "products"}/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}:acknowledge`;
      const res = await call(`${base}/${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new PlayUnavailableError(`play acknowledge ${res.status}`);
    },
  };
}
