import { DANGOL_PLANS, DANGOL_PRODUCT_ID, DANGOL_TRIAL_DAYS, type DangolPlan } from "@fumineko/contracts/billing";
import { forget, recall, remember } from "@/platform/deviceMemory";
import { type AccountPurchase, type DangolStatus, NOT_DANGOL } from "./types";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** 구독 기록은 만료 뒤 하루까지 인정한다. 갱신 알림이 늦게 와도 끊기지 않게 한다(ADR 0024) */
const RENEWAL_SLACK_MS = DAY_MS;
/** 인터넷이 없을 때 마지막으로 확인한 기록을 쓰는 기간 */
const KEEP_MS = 30 * DAY_MS;
/** 체험의 기간인지 가르는 길이. 구매 시각과 만료가 체험 일수에 조금 어긋날 수 있어 하루를 더 둔다 */
const TRIAL_PERIOD_MS = (DANGOL_TRIAL_DAYS + 1) * DAY_MS;
const KEY = "dangol-account";

/** 권한이 여럿이면(평생을 산 뒤 구독이 남은 때) 평생, 연간, 월간 순으로 하나를 고른다 */
export const PLAN_PRIORITY: readonly DangolPlan[] = ["lifetime", "yearly", "monthly"];

/** 한 계정의 구매 기록과 그것을 확인한 시각 */
export type CheckedPurchases = { userId: string; checkedAt: number; rows: readonly AccountPurchase[] };

const planOf = (productId: string) => DANGOL_PLANS.find((plan) => DANGOL_PRODUCT_ID[plan] === productId) ?? null;
const timeOf = (value: string | null) => (value === null ? null : Date.parse(value));

/** 지금 기간이 체험인가. trialUsed는 체험을 쓴 적이 있다는 뜻이라 기간의 길이까지 본다 */
export const isOnTrial = ({ trialUsed, expiresAt, purchasedAt }: AccountPurchase): boolean =>
  trialUsed && expiresAt !== null && Date.parse(expiresAt) - Date.parse(purchasedAt) <= TRIAL_PERIOD_MS;

/** 기록 하나가 단골을 여는 마지막 시각. 열지 못하면(환불, 시험 구매, 모르는 상품) null, 평생이면 Infinity다 */
function opensUntil(row: AccountPurchase): number | null {
  if (row.environment !== "Production" || row.revokedAt !== null || planOf(row.productId) === null) return null;
  const expires = timeOf(row.expiresAt);
  return expires === null ? Infinity : expires + RENEWAL_SLACK_MS;
}

/** 확인한 기록이 그 시각(at)에 여는 단골. 끝나는 시각은 하루를 더한 값이고, 이어지는지는 알지 못한다 */
export function accountStatusAt({ checkedAt, rows }: CheckedPurchases, at: number): DangolStatus {
  if (at >= checkedAt + KEEP_MS) return NOT_DANGOL;
  const open = rows.flatMap((row) => {
    const until = opensUntil(row);
    return until !== null && at < until ? [{ row, until, plan: planOf(row.productId) }] : [];
  });
  for (const plan of PLAN_PRIORITY) {
    // 같은 요금제가 두 스토어에 있으면 늦게 끝나는 것을 쓴다
    const [best] = open.filter((o) => o.plan === plan).sort((a, b) => b.until - a.until);
    if (!best) continue;
    const { expiresAt } = best.row;
    return {
      active: true,
      plan,
      source: "account",
      trialEndsAt: isOnTrial(best.row) && expiresAt !== null ? new Date(expiresAt) : null,
      willRenew: null,
      periodEndsAt: best.until === Infinity ? null : new Date(best.until),
    };
  }
  return NOT_DANGOL;
}

/** 기기의 Play 구매와 같은 상품의, 서버가 Google에 확인한 기록. 만료가 지났으면 갱신이 아직 반영되지 않은 것이라 없는 것으로 본다. 해지했다가 다시 구독하면 토큰마다 행이 남아, 만료가 가장 늦은 것을 고른다 */
export function playRecordOf(rows: readonly AccountPurchase[], productId: string, now: number): AccountPurchase | null {
  const until = (r: AccountPurchase) => timeOf(r.expiresAt) ?? 0;
  const open = rows.filter((r) => r.store === "play" && r.productId === productId && r.revokedAt === null && until(r) > now);
  return open.sort((a, b) => until(b) - until(a))[0] ?? null;
}

const isPurchase = (value: unknown): value is AccountPurchase => {
  const row = value as AccountPurchase | null;
  return typeof row === "object" && row !== null && typeof row.productId === "string" && typeof row.purchasedAt === "string" && row.expiresAt !== undefined && row.revokedAt !== undefined;
};

/** 기기에 둔 마지막 확인. 로그인을 확인하기 전과 인터넷이 없을 때 쓴다 */
export const keptPurchases = {
  load(): CheckedPurchases | null {
    try {
      const kept = JSON.parse(recall(KEY) ?? "null") as CheckedPurchases | null;
      return kept && typeof kept.userId === "string" && typeof kept.checkedAt === "number" && Array.isArray(kept.rows) && kept.rows.every(isPurchase) ? kept : null;
    } catch {
      return null;
    }
  },
  save: (checked: CheckedPurchases): void => remember(KEY, JSON.stringify(checked)),
  clear: (): void => forget(KEY),
};
