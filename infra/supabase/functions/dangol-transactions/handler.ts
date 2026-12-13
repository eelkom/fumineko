/**
 * 앱이 보낸 단골 서명 거래를 계정에 남긴다. 로그인한 채 사거나 복원했을 때, 단골인 채 로그인했을 때 앱이 현재 권한의 거래를 보낸다.
 * 거래마다 Apple 서명, 이 앱의 번들, 계정 토큰을 보고 기록한다. 계정 토큰(appAccountToken)이 있으면 부른 사람이어야 하고,
 * 로그인 전에 산 거래는 토큰이 없어 원거래 번호로 처음 보낸 계정에 붙는다. 한 원거래는 한 계정에만 붙는다.
 * 런타임(Deno)과 바깥 호출은 deps로 받아 시험한다. 진입점은 `index.ts`
 */
import { type AppStoreJws, type AppStoreTransaction, JwsError } from "../_shared/appStoreJws.ts";
import { type RecordTransaction, recordArgs } from "../_shared/dangolRecord.ts";

/** 한 번에 받는 거래 수의 상한. `packages/contracts`의 DANGOL_TRANSACTIONS_MAX와 같다(테스트가 대조한다) */
export const MAX_TRANSACTIONS = 10;
/** 거래마다의 결과. `packages/contracts`의 DANGOL_TRANSACTION_RESULTS와 같다 */
export const RESULTS = ["applied", "stale", "other_account", "invalid"] as const;
type Result = (typeof RESULTS)[number];
/** 요청 전체의 실패 종류. `packages/contracts`의 DANGOL_TRANSACTIONS_ERRORS와 같다 */
export const ERRORS = ["method_not_allowed", "unauthorized", "bad_request", "not_configured", "record_failed"] as const;
type ErrorKind = (typeof ERRORS)[number];

export type Deps = {
  jws: AppStoreJws;
  bundleId: string;
  /** 요청의 Authorization 헤더로 로그인한 사람의 id를 읽는다. 로그인하지 않았으면 null */
  getUserId(authorization: string): Promise<string | null>;
  /** 설정(비밀 키)이 없으면 null */
  record: RecordTransaction | null;
  log(message: string): void;
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (status: number, error: ErrorKind) => json(status, { error });

async function readTransactions(req: Request): Promise<string[] | null> {
  try {
    const body = await req.json();
    const list: unknown = body?.transactions;
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_TRANSACTIONS) return null;
    return list.every((item): item is string => typeof item === "string" && item.length > 0) ? list : null;
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps) {
  /** 서명, 번들, 계정 토큰이 맞는 거래. 아니면 null */
  function accept(jws: string, userId: string): AppStoreTransaction | null {
    let tx: AppStoreTransaction;
    try {
      tx = deps.jws.verify<AppStoreTransaction>(jws);
    } catch (error) {
      if (!(error instanceof JwsError)) throw error;
      deps.log(`dangol transaction rejected: ${error.message}`);
      return null;
    }
    if (tx.bundleId !== deps.bundleId) {
      deps.log("dangol transaction rejected: other bundle");
      return null;
    }
    // 남의 유효한 서명 거래를 주워 와도 내 계정이 되지 않게, 토큰이 실린 거래는 부른 사람의 것이어야 한다
    if (tx.appAccountToken !== undefined && tx.appAccountToken.toLowerCase() !== userId.toLowerCase()) {
      deps.log("dangol transaction rejected: other account token");
      return null;
    }
    return tx;
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return fail(405, "method_not_allowed");

    const authorization = req.headers.get("Authorization");
    const userId = authorization ? await deps.getUserId(authorization) : null;
    if (!userId) return fail(401, "unauthorized");

    // 요청 모양은 contracts의 DangolTransactionsRequest다
    const transactions = await readTransactions(req);
    if (!transactions) return fail(400, "bad_request");
    if (!deps.record) return fail(500, "not_configured");

    const results: Result[] = [];
    try {
      for (const jws of transactions) {
        const tx = accept(jws, userId);
        const args = tx && recordArgs(userId, tx);
        if (!args) {
          results.push("invalid");
          continue;
        }
        const recorded = await deps.record(args);
        // 계정과 함께 보낸 거래라 unknown은 나오지 않는다
        results.push(recorded === "unknown" ? "invalid" : recorded);
      }
    } catch (error) {
      deps.log(`dangol transaction record failed: ${error instanceof Error ? error.message : "unknown"}`);
      return fail(502, "record_failed");
    }
    return json(200, { results });
  };
}
