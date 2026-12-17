import type { DangolTransactionResult, PlayPurchasesRequest } from "@fumineko/contracts";
import type { DangolPlan } from "@fumineko/contracts/billing";

/** 스토어가 준 단골 상품 하나. 화면은 priceString(현지 가격 글)을 그대로 쓴다 */
export type DangolOffer = {
  plan: DangolPlan;
  priceString: string;
  price: number;
  currencyCode: string;
  /** 이 사람이 무료 체험을 받을 수 있다고 스토어가 확인했다. 모르면 false라 체험 문장을 숨긴다 */
  trial: boolean;
};

/** 지금 단골인가. 이 기기의 스토어 구매가 먼저이고, 없으면 로그인한 계정의 구매 기록이다(ADR 0024) */
export type DangolStatus = {
  active: boolean;
  plan: DangolPlan | null;
  /** 무엇으로 열렸는가. 이 기기의 스토어 구매(store)이거나 계정의 기록(account, 다른 기기나 다른 스토어에서 샀다)이다 */
  source: "store" | "account" | null;
  /** 무료 체험 중이면 체험이 끝나는 시각 */
  trialEndsAt: Date | null;
  /** 구독이 다음 결제로 이어지는가. 해지했거나 평생이면 false, 계정 기록으로 열려 모르면 null */
  willRenew: boolean | null;
  /**
   * 구독의 이번 기간이 끝나는 시각(이어지면 갱신일, 해지했으면 끝나는 날). 평생이거나, 로그인하지 않은 Android라 모르면 null이다.
   * 계정 기록이면 단골로 인정하는 마지막 시각(만료 뒤 하루)이라 사람에게 날짜로 보이지 않는다
   */
  periodEndsAt: Date | null;
};

export const NOT_DANGOL: DangolStatus = { active: false, plan: null, source: null, trialEndsAt: null, willRenew: false, periodEndsAt: null };

/** 결제 결과. 사람이 닫았으면 cancelled, 승인을 기다리면(자녀 구매 승인 등) pending이다 */
export type PurchaseOutcome = "purchased" | "cancelled" | "pending" | "failed";
/** 구매 복원 결과. 복원했지만 단골 기록이 없으면 none이다 */
export type RestoreOutcome = "restored" | "none" | "failed";

/** 단골을 파는 스토어. 계정 기록의 구분과 같은 값이다 */
export type Store = "app_store" | "play";

/** 구매 증명. App Store는 서명 거래, Google Play는 서버가 Google에 물을 구매 토큰이다 */
export type DangolProofs = { store: "app_store"; transactions: string[] } | ({ store: "play" } & PlayPurchasesRequest);

/** 계정에 남은 구매 하나(`dangol_purchases`의 한 행). 시각은 ISO 글이고, 평생이면 expiresAt이 null이다 */
export type AccountPurchase = {
  store: Store;
  productId: string;
  environment: string;
  purchasedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  trialUsed: boolean;
};

/** 로그인한 계정의 구매 기록. 계정 쪽 저장소가 준다 */
export interface DangolAccount {
  /** 구매 증명을 남기고 증명마다의 결과를 준다. 보내기 전에 다른 사람이 되었으면 보내지 않고 빈 배열이다 */
  record(proofs: DangolProofs): Promise<readonly DangolTransactionResult[]>;
  /** 이 계정의 기록을 모두 읽는다. 읽기 전에 다른 사람이 되었으면 null이다 */
  read(): Promise<readonly AccountPurchase[] | null>;
}

/** 단골 결제의 입구. 화면은 이 약속으로만 묻고, 결제 SDK는 이 폴더 밖에서 가져오지 않는다 */
export interface BillingService {
  /** 이 빌드에서 살 수 있는가(iOS와 Android 앱). 웹은 false다 */
  readonly available: boolean;
  /** 스토어의 구독 관리 화면 주소. 살 수 없는 빌드는 null이다 */
  readonly manageUrl: string | null;
  isPro(): Promise<boolean>;
  status(): Promise<DangolStatus>;
  /**
   * 확인된 단골 상태. status와 달리 스토어에 묻지 못했거나, 계정 기록의 기간이 지났는데 다시 확인하지 못했으면 단골이 아니라고 하지 않고 null이다.
   * 스토어가 한 번 답한 뒤 묻지 못하면 마지막 답을 준다. 단골이 끝났다고 되돌리는 일(앱 아이콘)처럼 모름과 아님을 갈라야 할 때 쓴다
   */
  storeStatus(): Promise<DangolStatus | null>;
  /** 연간, 월간, 평생 순서. 상품을 받지 못하면 빈 목록이다 */
  offers(): Promise<DangolOffer[]>;
  purchase(plan: DangolPlan): Promise<{ outcome: PurchaseOutcome; status: DangolStatus }>;
  restore(): Promise<{ outcome: RestoreOutcome; status: DangolStatus }>;
  /**
   * 로그인하면 계정 id를 다음 구매에 싣고, 로그아웃하면 뺀다.
   * purchases를 주면 지금 권한과 앞으로 바뀌는 권한(구매, 복원, 갱신)을 그 계정의 구매 기록에 남기고, 그 기록으로도 단골을 연다.
   * 로그아웃하거나 다른 계정이면 앞 계정의 기록을 기기에서 지운다
   */
  identify(userId: string | null, purchases?: DangolAccount): Promise<void>;
  /** 단골 상태가 바뀔 때마다(체험 끝, 해지, 다른 기기 구매) 부른다. 돌려준 함수로 그만 듣는다 */
  subscribe(listener: (status: DangolStatus) => void): () => void;
}
