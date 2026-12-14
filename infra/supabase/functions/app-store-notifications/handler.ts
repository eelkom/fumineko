/**
 * App Store Server Notifications V2 웹훅. 갱신, 해지, 환불, 만료를 받아 계정의 단골 구매 기록에 반영한다.
 * 부르는 쪽이 Apple이라 세션이 없고, 본문의 Apple 서명이 곧 인증이다(배포할 때 JWT 확인을 끈다).
 * 알림 종류와 상관없이 안에 든 서명 거래를 기록 규칙에 그대로 넘긴다. 갱신은 새 거래로, 환불은 환불 시각으로 반영되고,
 * 만료나 자동 갱신 끄기처럼 거래가 그대로인 알림은 바뀌는 것이 없다.
 * 서명이 틀리면 401, 기록하지 못하면 500(Apple이 다시 보낸다), 그 밖에는 모두 200이다. 모르는 거래에 4xx를 주면 Apple의 재시도만 쌓인다.
 */
import { type AppStoreJws, type AppStoreNotification, type AppStoreTransaction, JwsError } from "../_shared/appStoreJws.ts";
import { type RecordTransaction, recordArgs } from "../_shared/dangolRecord.ts";

export type Deps = {
  jws: AppStoreJws;
  bundleId: string;
  /** 설정(비밀 키)이 없으면 null */
  record: RecordTransaction | null;
  log(message: string): void;
};

const status = (code: number) => new Response(null, { status: code });

async function readSignedPayload(req: Request): Promise<string | null> {
  try {
    const body = await req.json();
    return typeof body?.signedPayload === "string" && body.signedPayload ? body.signedPayload : null;
  } catch {
    return null;
  }
}

export function createHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return status(405);
    const signedPayload = await readSignedPayload(req);
    if (!signedPayload) return status(400);
    if (!deps.record) return status(500);

    let notification: AppStoreNotification;
    let tx: AppStoreTransaction;
    try {
      notification = deps.jws.verify<AppStoreNotification>(signedPayload);
      const inner = notification.data?.signedTransactionInfo;
      if (!inner) {
        deps.log(`app-store notification without transaction type=${notification.notificationType ?? "none"}`);
        return status(200);
      }
      // 안쪽 거래도 같은 검증을 통과해야 한다. 바깥 서명만 보고 안쪽을 믿지 않는다
      tx = deps.jws.verify<AppStoreTransaction>(inner);
    } catch (error) {
      if (!(error instanceof JwsError)) throw error;
      deps.log(`app-store notification rejected: ${error.message}`);
      return status(401);
    }

    const type = notification.notificationType ?? "none";
    if (notification.data?.bundleId !== deps.bundleId || tx.bundleId !== deps.bundleId) {
      deps.log(`app-store notification for other bundle type=${type}`);
      return status(200);
    }
    const args = recordArgs(null, tx);
    if (!args) {
      deps.log(`app-store notification with incomplete transaction type=${type}`);
      return status(200);
    }
    try {
      const result = await deps.record(args);
      deps.log(`app-store notification type=${type} result=${result}`);
      return status(200);
    } catch (error) {
      deps.log(`app-store notification record failed type=${type}: ${error instanceof Error ? error.message : "unknown"}`);
      return status(500);
    }
  };
}
