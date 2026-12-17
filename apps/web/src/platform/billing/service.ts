import { Capacitor, registerPlugin } from "@capacitor/core";
import { DANGOL_TRANSACTIONS_MAX } from "@fumineko/contracts";
import { DANGOL_PLANS, DANGOL_PRODUCT_ID, type DangolPlan } from "@fumineko/contracts/billing";
import { reportError } from "@/platform/reportError";
import { accountStatusAt, type CheckedPurchases, isOnTrial, keptPurchases, PLAN_PRIORITY, playRecordOf } from "./accountDangol";
import { type AccountPurchase, type BillingService, type DangolAccount, type DangolOffer, type DangolProofs, type DangolStatus, NOT_DANGOL, type PurchaseOutcome, type RestoreOutcome, type Store } from "./types";

/** 스토어가 준 상품 하나 */
type StoreProduct = { id: string; displayPrice: string; price: number; currencyCode: string; introFree: boolean; trialEligible: boolean };
/**
 * 이 기기의 현재 권한 하나. 계정 기록에는 App Store면 서명 거래(jws), Google Play면 구매 토큰(purchaseToken)을 보낸다.
 * Play는 끝나는 시각을 주지 않아, 이 설치본에서 산 체험일 때만 expiresAt이 있다
 */
export type StoreEntitlement = { productId: string; expiresAt?: string; isTrial: boolean; willRenew: boolean; jws?: string; purchaseToken?: string };
type Entitlements = { entitlements: StoreEntitlement[] };

/** 자체 플러그인 `apps/mobile/plugins/billing`의 JS 쪽 모양. iOS(StoreKit 2)와 Android(Play Billing)가 같다. 테스트는 같은 모양의 가짜를 넣는다 */
export interface BillingPlugin {
  products(options: { ids: string[] }): Promise<{ products: StoreProduct[] }>;
  entitlements(): Promise<Entitlements>;
  purchase(options: { id: string; appAccountToken?: string }): Promise<Entitlements & { result: "purchased" | "cancelled" | "pending" }>;
  restore(): Promise<Entitlements>;
  addListener(event: "entitlementsChanged", listener: (data: Entitlements) => void): Promise<{ remove(): Promise<void> }>;
}

/** Play 구매의 만료와 체험 여부를 서버가 Google에 확인한 값으로 바꾼다. 기록이 없으면 기기가 아는 그대로다. App Store 구매는 기기가 정확히 안다 */
function confirmed(e: StoreEntitlement, rows: readonly AccountPurchase[], now: number): StoreEntitlement {
  const record = e.purchaseToken === undefined ? null : playRecordOf(rows, e.productId, now);
  return record?.expiresAt ? { ...e, expiresAt: record.expiresAt, isTrial: isOnTrial(record) } : e;
}

function statusOf(list: readonly StoreEntitlement[]): DangolStatus {
  for (const plan of PLAN_PRIORITY) {
    const e = list.find((x) => x.productId === DANGOL_PRODUCT_ID[plan]);
    if (!e) continue;
    const periodEndsAt = e.expiresAt ? new Date(e.expiresAt) : null;
    return { active: true, plan, source: "store", trialEndsAt: e.isTrial ? periodEndsAt : null, willRenew: e.willRenew, periodEndsAt };
  }
  return NOT_DANGOL;
}

/** 구매에 싣는 계정 id는 UUID만 받는다 */
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 스토어의 구독 관리 화면. 앱 웹뷰에서 열면 스토어 앱이 받는다 */
const MANAGE_URL = {
  app_store: "https://apps.apple.com/account/subscriptions",
  play: "https://play.google.com/store/account/subscriptions?package=com.fumineko.app",
} as const satisfies Record<Store, string>;

/** 계정 기록을 다시 읽는 간격과, 읽지 못했을 때 다시 해 볼 간격 */
const RECHECK_MS = 6 * 3_600_000;
const RETRY_MS = 60_000;

const keyOf = (e: StoreEntitlement) => e.jws ?? e.purchaseToken ?? "";

/** 권한을 그 스토어가 받는 증명으로 묶는다 */
function proofsOf(store: Store, list: readonly StoreEntitlement[]): DangolProofs {
  if (store === "app_store") return { store, transactions: list.map(keyOf) };
  return { store, purchases: list.map((e) => ({ productId: e.productId, purchaseToken: keyOf(e) })) };
}

const asError = (error: unknown, what: string) => new Error(`billing ${what} failed`, { cause: error });

/**
 * 구독이 끝나는 시각에 권한을 다시 읽는다. 기간이 그냥 끝나면 스토어가 알림을 보내지 않아, 앱이 켜진 채면 단골로 남기 때문이다.
 * 스토어가 만료를 반영할 틈을 조금 두고, setTimeout이 다룰 수 있는 것(약 24일)보다 먼 만료는 다음에 상태를 물을 때 다시 건다
 */
const EXPIRY_GRACE_MS = 5_000;
const MAX_TIMER_MS = 2 ** 31 - 1;

/** 플러그인과 이 기기의 스토어를 받아 단골 결제 입구를 만든다. 스토어가 없으면(null) 플러그인을 깨우지 않고 아무것도 팔지 않는다 */
export function createBillingService(plugin: BillingPlugin, store: Store | null): BillingService {
  const available = store !== null;
  const listeners = new Set<(status: DangolStatus) => void>();
  /** 스토어가 마지막으로 답한 이 기기의 권한 */
  let owned: readonly StoreEntitlement[] = [];
  /** 이번 실행에서 스토어가 한 번이라도 권한을 답했는가 */
  let answered = false;
  let products = new Map<string, StoreProduct>();
  /** 로그인한 계정 id. 다음 구매에 appAccountToken으로 싣는다 */
  let account: string | null = null;
  /** 로그인한 계정의 구매 기록. 로그인하지 않았으면 없다 */
  let purchases: DangolAccount | null = null;
  /** 마지막으로 확인한 계정 기록. 처음에는 기기에 둔 것이라 로그인을 확인하기 전에도 단골이 열린다 */
  let checked: CheckedPurchases | null = available ? keptPurchases.load() : null;
  let nextCheckAt = 0;
  /** 계정 기록을 물은 순서와, 반영한 답의 순서 */
  let asked = 0;
  let applied = 0;
  /** 이 계정에 이미 보냈거나 보내는 중인 구매 증명. 같은 것을 여러 번 보내지 않는다 */
  const sent = new Set<string>();
  /** 계정이 바뀔 때마다 올린다. 앞 계정으로 보낸 요청의 결과가 뒤 계정의 표시를 건드리지 않게 한다 */
  let generation = 0;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;

  /** 지금 상태. 이 기기의 스토어 구매가 먼저고, 없으면 계정 기록이다 */
  const current = (): DangolStatus => {
    const now = Date.now();
    const rows = checked?.rows ?? [];
    const fromStore = statusOf(owned.map((e) => confirmed(e, rows, now)));
    return fromStore.active || checked === null ? fromStore : accountStatusAt(checked, now);
  };

  const notify = () => {
    const status = current();
    for (const listener of listeners) listener(status);
  };

  /** 계정 기록을 다시 읽어 기기에 두고 알린다. 읽었으면 true다. 읽지 못하면 마지막으로 확인한 것을 그대로 쓴다 */
  const readAccount = async (): Promise<boolean> => {
    if (account === null || purchases === null) return false;
    const from = generation;
    const userId = account;
    const checkedAt = Date.now();
    const turn = ++asked;
    nextCheckAt = checkedAt + RECHECK_MS;
    try {
      const rows = await purchases.read();
      if (rows === null || from !== generation) return false;
      // 먼저 물은 답이 늦게 오면 버린다
      if (turn > applied) {
        applied = turn;
        checked = { userId, checkedAt, rows };
        keptPurchases.save(checked);
        watchExpiry();
        notify();
      }
      return true;
    } catch (error) {
      if (from === generation) nextCheckAt = Date.now() + RETRY_MS;
      reportError(asError(error, "account"));
      return false;
    }
  };

  /** 아직 이 계정에 보내지 않은 권한을 구매 기록에 남기고 기록을 다시 읽는다. 남기지 못하면 다음에 다시 보낸다 */
  const upload = () => {
    if (store === null || account === null || purchases === null) return;
    const from = generation;
    const fresh = owned.filter((e) => keyOf(e) !== "" && !sent.has(keyOf(e))).slice(0, DANGOL_TRANSACTIONS_MAX);
    if (fresh.length === 0) return;
    for (const e of fresh) sent.add(keyOf(e));
    purchases.record(proofsOf(store, fresh)).then(
      (results) => {
        // 다른 계정에 붙은 구매이거나 서버가 받지 않은 거래다. 거래 내용 없이 종류만 알린다
        for (const result of new Set(results)) if (result === "other_account" || result === "invalid") reportError(new Error(`billing record: ${result}`));
        if (from === generation) void readAccount();
      },
      (error: unknown) => {
        if (from === generation) for (const e of fresh) sent.delete(keyOf(e));
        reportError(asError(error, "record"));
      },
    );
  };

  /** 다시 읽은 권한을 반영하고 듣는 쪽에 알린다. 계정 기록도 다시 읽는다 */
  const refresh = async () => {
    try {
      remember(await plugin.entitlements());
    } catch (error) {
      reportError(asError(error, "refresh"));
    }
    // 읽었으면 그때 알린다. 갱신된 단골이 잠깐 끝난 것으로 보이지 않게 한다
    if (!(await readAccount())) notify();
  };

  /** 가장 먼저 끝나는 단골의 만료 뒤에 다시 읽도록 건다 */
  const watchExpiry = () => {
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
    const now = Date.now();
    const ends = [...owned.flatMap((e) => (e.expiresAt ? [Date.parse(e.expiresAt)] : [])), current().periodEndsAt?.getTime() ?? 0].filter((t) => t > now);
    if (ends.length === 0) return;
    const delay = Math.min(...ends) - now + EXPIRY_GRACE_MS;
    if (delay <= MAX_TIMER_MS) expiryTimer = setTimeout(() => void refresh(), delay);
  };

  const remember = ({ entitlements }: Entitlements): DangolStatus => {
    owned = entitlements;
    answered = true;
    watchExpiry();
    upload();
    return current();
  };
  let listening: Promise<unknown> | null = null;
  /** 앱 밖의 거래(갱신, 환불, 승인 뒤 결제)를 한 번만 듣기 시작한다. 실패하면 다음에 다시 건다 */
  const listen = () => {
    listening ??= plugin
      .addListener("entitlementsChanged", (data) => {
        remember(data);
        notify();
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

  /** 스토어에 물어 지금 상태를 준다. 물은 김에 새 권한을 계정에 남기고, 확인한 지 오래됐으면 계정 기록도 뒤에서 다시 읽는다(달라지면 듣는 쪽에 알린다) */
  async function status(): Promise<DangolStatus> {
    if (!available) return NOT_DANGOL;
    await listen();
    if (Date.now() >= nextCheckAt) void readAccount();
    try {
      return remember(await plugin.entitlements());
    } catch (error) {
      reportError(asError(error, "status"));
      return current();
    }
  }

  async function storeStatus(): Promise<DangolStatus | null> {
    if (!available) return null;
    const next = await status();
    if (next.active) return next;
    // 확인했을 때는 단골이던 기록의 기간이 지났다. 그사이 갱신했는지는 다시 읽어야 안다
    const lapsed = checked !== null && accountStatusAt(checked, checked.checkedAt).active;
    return answered && !lapsed ? next : null;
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
    if (!products.has(id)) return { outcome: "failed", status: current() };
    await listen();
    try {
      const { result, ...rest } = await plugin.purchase(account === null ? { id } : { id, appAccountToken: account });
      const status = remember(rest);
      if (result !== "purchased") return { outcome: result, status };
      if (status.source === "store") return { outcome: "purchased", status };
      // 결제는 됐는데 권한이 보이지 않는다. 성공으로 보이지 않고 알린다
      reportError(new Error("billing purchase did not open dangol"));
      return { outcome: "failed", status };
    } catch (error) {
      reportError(asError(error, "purchase"));
      return { outcome: "failed", status: current() };
    }
  }

  async function restoreNow(): Promise<{ outcome: RestoreOutcome; status: DangolStatus }> {
    await listen();
    try {
      remember(await plugin.restore());
      // 이 기기의 스토어에 없으면 계정 기록까지 보고 답한다. 로그인했는데 기록을 읽지 못했으면 없다고 하지 않는다
      const unknown = !current().active && purchases !== null && !(await readAccount());
      const status = current();
      if (status.active) return { outcome: "restored", status };
      return { outcome: unknown ? "failed" : "none", status };
    } catch (error) {
      reportError(asError(error, "restore"));
      return { outcome: "failed", status: current() };
    }
  }

  return {
    available,
    manageUrl: store && MANAGE_URL[store],
    status,
    storeStatus,
    offers,
    isPro: async () => (await status()).active,
    purchase(plan) {
      if (!available) return Promise.resolve({ outcome: "failed", status: NOT_DANGOL });
      paying ??= buy(plan).finally(() => {
        paying = null;
      });
      return paying;
    },
    restore() {
      if (!available) return Promise.resolve({ outcome: "failed", status: NOT_DANGOL });
      restoring ??= restoreNow().finally(() => {
        restoring = null;
      });
      return restoring;
    },
    async identify(userId, linked) {
      // UUID가 아닌 id를 실으면 거래를 계정에 이을 수 없다. 싣지 않고 알린다
      if (userId !== null && !UUID_SHAPE.test(userId)) reportError(new Error("billing account id is not a UUID"));
      const next = userId !== null && UUID_SHAPE.test(userId) ? userId : null;
      if (next !== account) {
        sent.clear();
        generation++;
      }
      account = next;
      purchases = next === null ? null : (linked ?? null);
      if (!available) return;
      if (checked !== null && checked.userId !== next) {
        checked = null;
        keptPurchases.clear();
        watchExpiry();
        notify();
      }
      if (purchases === null) return;
      // 단골인 채 로그인하면 지금 권한을 그 계정에 남긴다(로그인 전에 산 구매도 여기서 이어진다). 계정 기록도 바로 읽는다
      nextCheckAt = 0;
      await status();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const platform = Capacitor.getPlatform();

/** 앱의 단골 결제 입구. 앱 묶음을 브라우저로 열었으면 스토어가 없다. 웹 빌드는 `service.web.ts`를 쓴다 */
export const billing: BillingService = createBillingService(registerPlugin<BillingPlugin>("FuminekoBilling"), platform === "ios" ? "app_store" : platform === "android" ? "play" : null);
