import { Capacitor, registerPlugin } from "@capacitor/core";
import { DANGOL_PLANS, DANGOL_PRODUCT_ID, type DangolPlan } from "@fumineko/contracts/billing";
import { reportError } from "@/platform/reportError";
import { type BillingService, type DangolOffer, type DangolStatus, NOT_DANGOL, type PurchaseOutcome, type RestoreOutcome } from "./types";

/** StoreKit 2가 준 상품 하나 */
type StoreProduct = { id: string; displayPrice: string; price: number; currencyCode: string; introFree: boolean; trialEligible: boolean };
/** Apple 서명 검증을 통과한 현재 권한 하나. jws와 originalId는 계정 기록을 남길 때 그대로 보낸다 */
export type StoreEntitlement = { productId: string; originalId: string; expiresAt?: string; isTrial: boolean; willRenew: boolean; jws: string };
type Entitlements = { entitlements: StoreEntitlement[] };

/** 자체 플러그인 `apps/mobile/plugins/billing`의 JS 쪽 모양. 테스트는 같은 모양의 가짜를 넣는다 */
export interface StoreKitPlugin {
  products(options: { ids: string[] }): Promise<{ products: StoreProduct[] }>;
  entitlements(): Promise<Entitlements>;
  purchase(options: { id: string; appAccountToken?: string }): Promise<Entitlements & { result: "purchased" | "cancelled" | "pending" }>;
  restore(): Promise<Entitlements>;
  addListener(event: "entitlementsChanged", listener: (data: Entitlements) => void): Promise<{ remove(): Promise<void> }>;
}

/** 권한이 여럿이면(평생을 산 뒤 구독이 남은 때) 평생, 연간, 월간 순으로 하나를 고른다 */
const PRIORITY: DangolPlan[] = ["lifetime", "yearly", "monthly"];

function statusOf(list: StoreEntitlement[]): DangolStatus {
  for (const plan of PRIORITY) {
    const e = list.find((x) => x.productId === DANGOL_PRODUCT_ID[plan]);
    if (!e) continue;
    const trialEndsAt = e.isTrial && e.expiresAt ? new Date(e.expiresAt) : null;
    return { active: true, plan, trialEndsAt, willRenew: e.willRenew };
  }
  return NOT_DANGOL;
}

/** StoreKit의 appAccountToken은 UUID만 받는다 */
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const asError = (error: unknown, what: string) => new Error(`billing ${what} failed`, { cause: error });

/** 플러그인을 받아 단골 결제 입구를 만든다. iOS 앱이 아니면 플러그인을 깨우지 않고 아무것도 팔지 않는다 */
export function createBillingService(plugin: StoreKitPlugin, available: boolean): BillingService {
  const listeners = new Set<(status: DangolStatus) => void>();
  let last: DangolStatus = NOT_DANGOL;
  let products = new Map<string, StoreProduct>();
  /** 로그인한 계정 id. 다음 구매에 appAccountToken으로 싣는다 */
  let account: string | null = null;

  const remember = ({ entitlements }: Entitlements): DangolStatus => {
    last = statusOf(entitlements);
    return last;
  };
  let listening: Promise<unknown> | null = null;
  /** 앱 밖의 거래(갱신, 환불, 승인 뒤 결제)를 한 번만 듣기 시작한다. 실패하면 다음에 다시 건다 */
  const listen = () => {
    listening ??= plugin
      .addListener("entitlementsChanged", (data) => {
        const status = remember(data);
        for (const listener of listeners) listener(status);
      })
      .catch((error: unknown) => {
        listening = null;
        reportError(asError(error, "listen"));
      });
    return listening;
  };
  /** 결제와 복원은 한 번에 하나다. 두 번 누르면 도는 것의 결과를 함께 받는다 */
  let paying: Promise<{ outcome: PurchaseOutcome; status: DangolStatus }> | null = null;
  let restoring: Promise<{ outcome: RestoreOutcome; status: DangolStatus }> | null = null;

  async function status(): Promise<DangolStatus> {
    if (!available) return NOT_DANGOL;
    await listen();
    try {
      return remember(await plugin.entitlements());
    } catch (error) {
      reportError(asError(error, "status"));
      return last;
    }
  }

  async function offers(): Promise<DangolOffer[]> {
    if (!available) return [];
    try {
      const { products: list } = await plugin.products({ ids: DANGOL_PLANS.map((plan) => DANGOL_PRODUCT_ID[plan]) });
      products = new Map(list.map((p) => [p.id, p]));
      return DANGOL_PLANS.flatMap((plan) => {
        const p = products.get(DANGOL_PRODUCT_ID[plan]);
        if (!p) return [];
        return [{ plan, priceString: p.displayPrice, price: p.price, currencyCode: p.currencyCode, trial: plan === "yearly" && p.introFree && p.trialEligible }];
      });
    } catch (error) {
      reportError(asError(error, "offers"));
      return [];
    }
  }

  async function buy(plan: DangolPlan): Promise<{ outcome: PurchaseOutcome; status: DangolStatus }> {
    const id = DANGOL_PRODUCT_ID[plan];
    if (!products.has(id)) await offers();
    if (!products.has(id)) return { outcome: "failed", status: last };
    await listen();
    try {
      const { result, ...rest } = await plugin.purchase(account === null ? { id } : { id, appAccountToken: account });
      const status = remember(rest);
      if (result !== "purchased") return { outcome: result, status };
      if (status.active) return { outcome: "purchased", status };
      // 결제는 됐는데 권한이 보이지 않는다. 성공으로 보이지 않고 알린다
      reportError(new Error("billing purchase did not open dangol"));
      return { outcome: "failed", status };
    } catch (error) {
      reportError(asError(error, "purchase"));
      return { outcome: "failed", status: last };
    }
  }

  async function restoreNow(): Promise<{ outcome: RestoreOutcome; status: DangolStatus }> {
    await listen();
    try {
      const status = remember(await plugin.restore());
      return { outcome: status.active ? "restored" : "none", status };
    } catch (error) {
      reportError(asError(error, "restore"));
      return { outcome: "failed", status: last };
    }
  }

  return {
    available,
    status,
    offers,
    isPro: async () => (await status()).active,
    purchase(plan) {
      if (!available) return Promise.resolve({ outcome: "failed", status: last });
      paying ??= buy(plan).finally(() => {
        paying = null;
      });
      return paying;
    },
    restore() {
      if (!available) return Promise.resolve({ outcome: "failed", status: last });
      restoring ??= restoreNow().finally(() => {
        restoring = null;
      });
      return restoring;
    },
    identify(userId) {
      // UUID가 아닌 id를 실으면 거래를 계정에 이을 수 없다. 싣지 않고 알린다
      if (userId !== null && !UUID_SHAPE.test(userId)) reportError(new Error("billing account id is not a UUID"));
      account = userId !== null && UUID_SHAPE.test(userId) ? userId : null;
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** 앱의 단골 결제 입구. 앱 묶음을 브라우저로 열었거나 Android면 스토어가 없다. 웹 빌드는 `service.web.ts`를 쓴다 */
export const billing: BillingService = createBillingService(registerPlugin<StoreKitPlugin>("FuminekoBilling"), Capacitor.getPlatform() === "ios");
