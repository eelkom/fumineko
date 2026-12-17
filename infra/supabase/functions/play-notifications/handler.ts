/**
 * Google Play 실시간 개발자 알림(RTDN) 웹훅. Pub/Sub 푸시가 부르고, Google이 서명한 ID 토큰이 곧 인증이다(배포할 때 JWT 확인을 끈다).
 * 알림은 신호로만 쓴다. 상태는 Google에 다시 물어 이미 있는 계정 기록에 반영하고, 승인하지 않은 결제는 승인한다.
 * 로그인하지 않은 사람의 구매는 기록이 없어 승인만 하고 남기지 않는다.
 * 인증이 틀리면 401, Google에 묻지 못했거나 승인이나 기록을 하지 못하면 500(Pub/Sub가 다시 보낸다), 그 밖은 모두 200이다
 */
import { Buffer } from "node:buffer";
import type { RecordTransaction } from "../_shared/dangolRecord.ts";
import type { PushVerifier } from "../_shared/googlePush.ts";
import type { PlayDeveloperApi, PurchaseKind } from "../_shared/playDeveloperApi.ts";
import { acknowledgeIfNeeded, playRecordArgs, playRevocationArgs, readPurchase } from "../_shared/playPurchase.ts";

/** 구독이 환불되어 바로 닫혔다는 알림(SUBSCRIPTION_REVOKED) */
const SUBSCRIPTION_REVOKED = 12;
/** 무효가 된 구매(voidedPurchaseNotification)의 상품 종류와 전액 환불 */
const VOIDED_ONE_TIME = 2;
const FULL_REFUND = 1;

/** 개발자 알림 중 읽는 것 */
type DeveloperNotification = {
  packageName?: string;
  subscriptionNotification?: { notificationType?: number; purchaseToken?: string };
  oneTimeProductNotification?: { notificationType?: number; purchaseToken?: string };
  voidedPurchaseNotification?: { purchaseToken?: string; productType?: number; refundType?: number };
};

export type Deps = {
  packageName: string;
  /** 설정이 없으면 null */
  verify: PushVerifier | null;
  play: PlayDeveloperApi | null;
  record: RecordTransaction | null;
  now(): number;
  log(message: string): void;
};

/** 알림이 말하는 구매 하나. revoked면 Google의 답에 환불이 보이지 않아도 환불로 적는다 */
type Signal = { kind: PurchaseKind; token: string; revoked: boolean; what: string };

function signalOf(n: DeveloperNotification): Signal | null {
  const { subscriptionNotification: sub, oneTimeProductNotification: once, voidedPurchaseNotification: voided } = n;
  if (sub?.purchaseToken) return { kind: "subscription", token: sub.purchaseToken, revoked: sub.notificationType === SUBSCRIPTION_REVOKED, what: `subscription:${sub.notificationType}` };
  if (once?.purchaseToken) return { kind: "product", token: once.purchaseToken, revoked: false, what: `product:${once.notificationType}` };
  if (voided?.purchaseToken) {
    const product = voided.productType === VOIDED_ONE_TIME;
    // 구독은 지난 달 결제 하나만 무효일 수 있어, 지금 상태는 Google의 답만 따른다
    return { kind: product ? "product" : "subscription", token: voided.purchaseToken, revoked: product && voided.refundType === FULL_REFUND, what: "voided" };
  }
  return null;
}

async function readNotification(req: Request): Promise<DeveloperNotification | null> {
  try {
    const data: unknown = (await req.json())?.message?.data;
    if (typeof data !== "string") return null;
    const parsed: unknown = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    return parsed && typeof parsed === "object" ? (parsed as DeveloperNotification) : null;
  } catch {
    return null;
  }
}

const status = (code: number) => new Response(null, { status: code });

export function createHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return status(405);
    if (!deps.verify || !deps.play || !deps.record) {
      deps.log("play notification: not configured");
      return status(500);
    }
    try {
      if (!(await deps.verify(req.headers.get("Authorization")))) return status(401);
      const notification = await readNotification(req);
      // 읽을 수 없는 본문은 다시 받아도 같다
      if (!notification) {
        deps.log("play notification: unreadable body");
        return status(200);
      }
      const signal = notification.packageName === deps.packageName ? signalOf(notification) : null;
      if (!signal) {
        deps.log("play notification: nothing to apply");
        return status(200);
      }
      const purchase = await readPurchase(deps.play, signal.kind, signal.token, deps.now);
      if (!purchase && signal.revoked) {
        const result = await deps.record(playRevocationArgs(signal.token, new Date(deps.now()).toISOString()));
        deps.log(`play notification ${signal.what}: unknown purchase, revoked result=${result}`);
        return status(200);
      }
      if (!purchase) {
        deps.log(`play notification ${signal.what}: unknown or unpaid purchase`);
        return status(200);
      }
      if (signal.revoked) purchase.revokedAt ??= purchase.askedAt;
      const result = await deps.record(playRecordArgs(null, signal.token, purchase));
      const acknowledged = purchase.revokedAt !== null || (await acknowledgeIfNeeded(deps.play, signal.token, purchase, deps.log));
      deps.log(`play notification ${signal.what} result=${result}`);
      return status(acknowledged ? 200 : 500);
    } catch (error) {
      deps.log(`play notification failed: ${error instanceof Error ? error.message : "unknown"}`);
      return status(500);
    }
  };
}
