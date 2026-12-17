/**
 * 검증한 App Store 거래를 계정의 단골 구매 기록(`dangol_purchases`)에 남긴다.
 * 반영 규칙(순서, 환불, 다른 계정)은 DB 함수 `record_dangol_transaction`이 한곳에서 정하고, 여기는 거래를 인자로 옮기기만 한다.
 */
import { type AppStoreTransaction, isTrial } from "./appStoreJws.ts";

export type RecordResult = "applied" | "stale" | "unknown" | "other_account";

/** 기록하는 DB 함수. App Store는 `record_dangol_transaction`, Play는 스토어를 함께 넘기는 `record_dangol_purchase`다 */
type RecordFunction = "record_dangol_transaction" | "record_dangol_purchase";

/** 기록하는 DB 함수를 부른다. 실패하면 던진다 */
export type RecordTransaction = (args: Record<string, unknown>) => Promise<RecordResult>;

const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());

/** 기록에 필요한 것이 다 있으면 DB 함수 인자, 아니면 null */
export function recordArgs(userId: string | null, tx: AppStoreTransaction): Record<string, unknown> | null {
  const { originalTransactionId, transactionId, productId, environment, purchaseDate, signedDate } = tx;
  if (!originalTransactionId || !transactionId || !productId || purchaseDate === undefined || signedDate === undefined) return null;
  if (environment !== "Production" && environment !== "Sandbox") return null;
  return {
    p_user: userId,
    p_original: originalTransactionId,
    p_transaction: transactionId,
    p_product: productId,
    p_environment: environment,
    p_purchased: iso(purchaseDate),
    p_expires: iso(tx.expiresDate),
    p_revoked: iso(tx.revocationDate),
    p_trial: isTrial(tx),
    // 같은 거래의 판(환불 전, 환불, 환불 취소)을 가르는 시각
    p_signed: iso(signedDate),
  };
}

/** service_role 키로 PostgREST의 RPC를 부르는 기록기 */
export function restRecorder(url: string, secretKey: string, fetcher: typeof fetch = fetch, name: RecordFunction = "record_dangol_transaction"): RecordTransaction {
  return async (args) => {
    const res = await fetcher(`${url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`${name} ${res.status}`);
    const result: unknown = await res.json();
    if (result === "applied" || result === "stale" || result === "unknown" || result === "other_account") return result;
    throw new Error(`${name} unexpected result`);
  };
}
