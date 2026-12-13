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

/** 지금 단골인가. 스토어 구매 기록(엔타이틀먼트)이 정본이다 */
export type DangolStatus = {
  active: boolean;
  plan: DangolPlan | null;
  /** 무료 체험 중이면 체험이 끝나는 시각 */
  trialEndsAt: Date | null;
  /** 구독이 다음 결제로 이어지는가. 해지했거나 평생이면 false */
  willRenew: boolean;
};

export const NOT_DANGOL: DangolStatus = { active: false, plan: null, trialEndsAt: null, willRenew: false };

/** 결제 결과. 사람이 닫았으면 cancelled, 승인을 기다리면(자녀 구매 승인 등) pending이다 */
export type PurchaseOutcome = "purchased" | "cancelled" | "pending" | "failed";
/** 구매 복원 결과. 복원했지만 단골 기록이 없으면 none이다 */
export type RestoreOutcome = "restored" | "none" | "failed";

/** 단골 결제의 입구. 화면은 이 약속으로만 묻고, 결제 SDK는 이 폴더 밖에서 가져오지 않는다 */
export interface BillingService {
  /** 이 빌드에서 살 수 있는가(앱이고 결제 키가 있다). 웹은 false다 */
  readonly available: boolean;
  isPro(): Promise<boolean>;
  status(): Promise<DangolStatus>;
  /** 연간, 월간, 평생 순서. 상품을 받지 못하면 빈 목록이다 */
  offers(): Promise<DangolOffer[]>;
  purchase(plan: DangolPlan): Promise<{ outcome: PurchaseOutcome; status: DangolStatus }>;
  restore(): Promise<{ outcome: RestoreOutcome; status: DangolStatus }>;
  /** 로그인하면 계정 id로 구매 기록을 옮기고, 로그아웃하면 기기 익명 id로 돌아간다 */
  identify(userId: string | null): Promise<void>;
  /** 단골 상태가 바뀔 때마다(체험 끝, 해지, 다른 기기 구매) 부른다. 돌려준 함수로 그만 듣는다 */
  subscribe(listener: (status: DangolStatus) => void): () => void;
}
