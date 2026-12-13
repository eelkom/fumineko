import { Capacitor } from "@capacitor/core";
import { DANGOL_ENTITLEMENT, DANGOL_PLANS, DANGOL_PRODUCT_ID, type DangolPlan } from "@fumineko/contracts/billing";
import { Purchases } from "@revenuecat/purchases-capacitor";
import { reportError } from "@/platform/reportError";
import { type BillingService, type DangolOffer, type DangolStatus, NOT_DANGOL, type PurchaseOutcome, type RestoreOutcome } from "./types";

type Entitlement = { isActive: boolean; willRenew: boolean; periodType: string; expirationDate: string | null; productIdentifier: string };
type CustomerInfo = { entitlements: { active: Record<string, Entitlement> } };
type StoreProduct = { identifier: string; price: number; priceString: string; currencyCode: string; introPrice: { price: number } | null };

/** 이 입구가 쓰는 RevenueCat Capacitor SDK의 부분. 테스트는 같은 모양의 가짜를 넣는다 */
export interface PurchasesSdk {
  configure(options: { apiKey: string }): Promise<void>;
  getCustomerInfo(): Promise<{ customerInfo: CustomerInfo }>;
  getProducts(options: { productIdentifiers: string[] }): Promise<{ products: StoreProduct[] }>;
  checkTrialOrIntroductoryPriceEligibility(options: { productIdentifiers: string[] }): Promise<Record<string, { status: number }>>;
  purchaseStoreProduct(options: { product: StoreProduct }): Promise<{ customerInfo: CustomerInfo }>;
  restorePurchases(): Promise<{ customerInfo: CustomerInfo }>;
  logIn(options: { appUserID: string }): Promise<{ customerInfo: CustomerInfo }>;
  logOut(): Promise<{ customerInfo: CustomerInfo }>;
  isAnonymous(): Promise<{ isAnonymous: boolean }>;
  addCustomerInfoUpdateListener(listener: (info: CustomerInfo) => void): Promise<string>;
}

/** RevenueCat 체험 자격 값. 확인된 자격만 체험으로 본다 */
const INTRO_ELIGIBLE = 2;
/** RevenueCat 오류 코드. 사람이 닫음, 승인 기다림 */
const CANCELLED = "1";
const PENDING = "20";

const planOf = (productId: string): DangolPlan | null => DANGOL_PLANS.find((plan) => DANGOL_PRODUCT_ID[plan] === productId) ?? null;

function statusOf(info: CustomerInfo): DangolStatus {
  const e = info.entitlements.active[DANGOL_ENTITLEMENT];
  if (!e?.isActive) return NOT_DANGOL;
  const trialEndsAt = e.periodType === "TRIAL" && e.expirationDate ? new Date(e.expirationDate) : null;
  return { active: true, plan: planOf(e.productIdentifier), trialEndsAt, willRenew: e.willRenew };
}

const codeOf = (error: unknown): { code?: string; userCancelled?: boolean | null } => (typeof error === "object" && error !== null ? error : {});
const asError = (error: unknown, what: string) => new Error(`billing ${what} failed`, { cause: error });

/** SDK를 받아 단골 결제 입구를 만든다. 키가 없으면 SDK를 깨우지 않고 아무것도 팔지 않는다 */
export function createBillingService(sdk: PurchasesSdk, apiKey: string): BillingService {
  const available = apiKey !== "";
  const listeners = new Set<(status: DangolStatus) => void>();
  let last: DangolStatus = NOT_DANGOL;
  let products = new Map<string, StoreProduct>();
  let configured: Promise<void> | null = null;

  const remember = (info: CustomerInfo): DangolStatus => {
    last = statusOf(info);
    return last;
  };
  let listening: Promise<string> | null = null;
  // 계정을 바꾸는 일(identify)과 단골 여부 읽기(status)는 차례로 한다. 늦게 끝난 앞일이 새 계정의 상태를 덮지 않게
  let queue: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  };
  /** 결제와 복원은 한 번에 하나다. 두 번 누르면 도는 것의 결과를 함께 받는다 */
  let paying: Promise<{ outcome: PurchaseOutcome; status: DangolStatus }> | null = null;
  let restoring: Promise<{ outcome: RestoreOutcome; status: DangolStatus }> | null = null;

  /** SDK를 한 번 설정하고 상태 변화를 듣는다. 실패하면 다음에 부를 때 실패한 단계부터 다시 한다 */
  const ready = async () => {
    configured ??= sdk.configure({ apiKey }).catch((error: unknown) => {
      configured = null;
      throw error;
    });
    await configured;
    listening ??= sdk
      .addCustomerInfoUpdateListener((info) => {
        const status = remember(info);
        for (const listener of listeners) listener(status);
      })
      .catch((error: unknown) => {
        listening = null;
        throw error;
      });
    await listening;
  };

  const status = (): Promise<DangolStatus> => {
    if (!available) return Promise.resolve(NOT_DANGOL);
    return inOrder(async () => {
      try {
        await ready();
        return remember((await sdk.getCustomerInfo()).customerInfo);
      } catch (error) {
        reportError(asError(error, "status"));
        return last;
      }
    });
  };

  async function trialEligible(): Promise<boolean> {
    try {
      const result = await sdk.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: [DANGOL_PRODUCT_ID.yearly] });
      return result[DANGOL_PRODUCT_ID.yearly]?.status === INTRO_ELIGIBLE;
    } catch {
      return false;
    }
  }

  async function offers(): Promise<DangolOffer[]> {
    if (!available) return [];
    try {
      await ready();
      const [{ products: list }, trial] = await Promise.all([sdk.getProducts({ productIdentifiers: DANGOL_PLANS.map((plan) => DANGOL_PRODUCT_ID[plan]) }), trialEligible()]);
      products = new Map(list.map((p) => [p.identifier, p]));
      return DANGOL_PLANS.flatMap((plan) => {
        const p = products.get(DANGOL_PRODUCT_ID[plan]);
        if (!p) return [];
        return [{ plan, priceString: p.priceString, price: p.price, currencyCode: p.currencyCode, trial: plan === "yearly" && trial && p.introPrice?.price === 0 }];
      });
    } catch (error) {
      reportError(asError(error, "offers"));
      return [];
    }
  }

  async function buy(plan: DangolPlan): Promise<{ outcome: PurchaseOutcome; status: DangolStatus }> {
    if (!products.has(DANGOL_PRODUCT_ID[plan])) await offers();
    const product = products.get(DANGOL_PRODUCT_ID[plan]);
    if (!product) return { outcome: "failed", status: last };
    try {
      const status = remember((await sdk.purchaseStoreProduct({ product })).customerInfo);
      if (status.active) return { outcome: "purchased", status };
      // 결제는 됐는데 단골이 열리지 않았다(상품이 엔타이틀먼트에 묶이지 않은 설정 실수). 성공으로 보이지 않고 알린다
      reportError(new Error(`billing purchase did not open ${DANGOL_ENTITLEMENT}`));
      return { outcome: "failed", status };
    } catch (error) {
      const { code, userCancelled } = codeOf(error);
      if (code === CANCELLED || userCancelled === true) return { outcome: "cancelled", status: last };
      if (code === PENDING) return { outcome: "pending", status: last };
      reportError(asError(error, "purchase"));
      return { outcome: "failed", status: last };
    }
  }

  async function restoreNow(): Promise<{ outcome: RestoreOutcome; status: DangolStatus }> {
    try {
      await ready();
      const status = remember((await sdk.restorePurchases()).customerInfo);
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
      if (!available) return Promise.resolve();
      return inOrder(async () => {
        try {
          await ready();
          if (userId !== null) remember((await sdk.logIn({ appUserID: userId })).customerInfo);
          else if (!(await sdk.isAnonymous()).isAnonymous) remember((await sdk.logOut()).customerInfo);
        } catch (error) {
          reportError(asError(error, "identify"));
        }
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** 앱 묶음을 브라우저로 열었으면 스토어가 없다 */
const apiKey = Capacitor.isNativePlatform() ? (process.env.NEXT_PUBLIC_REVENUECAT_IOS_KEY ?? "") : "";

/** 앱의 단골 결제 입구. 웹 빌드는 `service.web.ts`(SDK 없음)를 쓴다 */
export const billing: BillingService = createBillingService(Purchases, apiKey);
