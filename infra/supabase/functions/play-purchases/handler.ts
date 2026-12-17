/**
 * 앱이 보낸 Google Play 구매를 계정에 남긴다(ADR 0024). 로그인한 채 사거나 복원했을 때, 단골인 채 로그인했을 때 앱이 보낸다.
 * 구매 토큰은 서명된 증명이 아니라 조회 열쇠라, Google에 지금 상태를 물은 답만 믿는다.
 * 살 때 실은 계정 id가 있으면 부른 사람이어야 하고, 로그인 전에 산 구매는 처음 보낸 계정에 붙는다. 한 구매는 한 계정에만 붙는다.
 * 런타임(Deno)과 바깥 호출은 deps로 받아 시험한다. 진입점은 `index.ts`
 */
import type { RecordTransaction } from "../_shared/dangolRecord.ts";
import { type PlayDeveloperApi, PlayUnavailableError } from "../_shared/playDeveloperApi.ts";
import { acknowledgeIfNeeded, PLAY_PRODUCTS, playRecordArgs, readPurchase } from "../_shared/playPurchase.ts";

/** 한 번에 받는 구매 수의 상한. `packages/contracts`의 DANGOL_TRANSACTIONS_MAX와 같다(테스트가 대조한다) */
export const MAX_PURCHASES = 10;
/** 구매마다의 결과. `packages/contracts`의 DANGOL_TRANSACTION_RESULTS와 같다 */
export const RESULTS = ["applied", "stale", "other_account", "invalid"] as const;
type Result = (typeof RESULTS)[number];
/** 요청 전체의 실패 종류. `packages/contracts`의 PLAY_PURCHASES_ERRORS와 같다 */
export const ERRORS = ["method_not_allowed", "unauthorized", "bad_request", "not_configured", "record_failed", "play_unavailable"] as const;
type ErrorKind = (typeof ERRORS)[number];
/** Play 구매 토큰은 수백 자다. 그보다 훨씬 긴 것은 Google에 묻지 않는다 */
const MAX_TOKEN = 2000;

export type Deps = {
  /** 설정(서비스 계정 키)이 없으면 null */
  play: PlayDeveloperApi | null;
  /** 요청의 Authorization 헤더로 로그인한 사람의 id를 읽는다. 로그인하지 않았으면 null */
  getUserId(authorization: string): Promise<string | null>;
  /** 설정(비밀 키)이 없으면 null */
  record: RecordTransaction | null;
  now(): number;
  log(message: string): void;
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (status: number, error: ErrorKind) => json(status, { error });

type Sent = { productId: string; purchaseToken: string };
const isSent = (item: unknown): item is Sent => {
  const { productId, purchaseToken } = (item ?? {}) as Partial<Sent>;
  return typeof productId === "string" && typeof purchaseToken === "string" && purchaseToken.length > 0 && purchaseToken.length <= MAX_TOKEN;
};

async function readPurchases(req: Request): Promise<Sent[] | null> {
  try {
    const list: unknown = (await req.json())?.purchases;
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_PURCHASES) return null;
    return list.every(isSent) ? list : null;
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps) {
  async function save(play: PlayDeveloperApi, record: RecordTransaction, userId: string, sent: Sent): Promise<Result> {
    const kind = PLAY_PRODUCTS[sent.productId];
    const purchase = kind ? await readPurchase(play, kind, sent.purchaseToken, deps.now) : null;
    if (!purchase || purchase.productId !== sent.productId) {
      deps.log("play purchase rejected: unknown token or product");
      return "invalid";
    }
    // 남의 구매 토큰을 주워 와도 내 계정이 되지 않게, 계정이 실린 구매는 부른 사람의 것이어야 한다
    if (purchase.accountId !== null && purchase.accountId.toLowerCase() !== userId.toLowerCase()) {
      deps.log("play purchase rejected: other account id");
      return "invalid";
    }
    const recorded = await record(playRecordArgs(userId, sent.purchaseToken, purchase));
    await acknowledgeIfNeeded(play, sent.purchaseToken, purchase, deps.log);
    // 계정과 함께 보낸 구매라 unknown은 나오지 않는다
    return recorded === "unknown" ? "invalid" : recorded;
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return fail(405, "method_not_allowed");

    const authorization = req.headers.get("Authorization");
    const userId = authorization ? await deps.getUserId(authorization) : null;
    if (!userId) return fail(401, "unauthorized");

    // 요청 모양은 contracts의 PlayPurchasesRequest다
    const purchases = await readPurchases(req);
    if (!purchases) return fail(400, "bad_request");
    if (!deps.record || !deps.play) return fail(500, "not_configured");

    const results: Result[] = [];
    try {
      for (const sent of purchases) results.push(await save(deps.play, deps.record, userId, sent));
    } catch (error) {
      deps.log(`play purchase failed: ${error instanceof Error ? error.message : "unknown"}`);
      return fail(502, error instanceof PlayUnavailableError ? "play_unavailable" : "record_failed");
    }
    return json(200, { results });
  };
}
