import type { DangolTransactionResult, SyncRecord } from "@fumineko/contracts";
import type { AccountPurchase, DangolProofs } from "@/platform/billing/types";

/** 로그인 수단. 웹과 Android 앱은 Google 하나, iOS 앱은 Google과 Apple이다 */
export type LoginMethod = "google" | "apple";

/** 로그인한 사람. 이메일은 화면에 일부만 보이고 분석과 오류 보고에는 보내지 않는다. method는 가입한 수단이다 */
export type AuthUser = { id: string; email?: string; method?: LoginMethod };

/**
 * 로그인을 시작한 결과. 웹은 Google로 떠나고(redirected) 돌아온 주소에서 로그인을 마친다.
 * 앱은 네이티브 시트로 그 자리에서 로그인하거나(signed_in), 사람이 시트를 닫는다(cancelled)
 */
export type SignInResult = { kind: "redirected" } | { kind: "cancelled" } | { kind: "signed_in"; user: AuthUser };

/** 로그인 입구. 화면과 스토어는 Supabase 대신 이것만 부른다 */
export interface AuthService {
  /** 지금 로그인한 사람. 로그인에서 돌아온 주소(?code=)면 세션으로 바꾼 뒤 돌려준다 */
  current(): Promise<AuthUser | null>;
  /** 로그인 상태가 바뀌면 부른다(다른 탭의 로그인·로그아웃 포함) */
  onChange(listener: (user: AuthUser | null) => void): () => void;
  /** 로그인한다. 웹은 Google 로그인으로 보내고 끝나면 returnTo로 돌아온다. 앱은 네이티브 시트로 받은 ID 토큰으로 그 자리에서 로그인한다 */
  signIn(method: LoginMethod, returnTo: string): Promise<SignInResult>;
  /** 이 기기에서만 로그아웃한다 */
  signOut(): Promise<void>;
  /**
   * 서버의 기록과 로그인 사용자를 지우고 이 기기에서 로그아웃한다. 지웠으면 참이다.
   * Apple 로그인이 있는 앱(iOS)의 Apple 계정은 먼저 Apple 확인 시트로 받은 코드로 Apple 토큰을 취소하고, 사람이 시트를 닫으면 지우지 않고 거짓을 돌려준다
   */
  deleteAccount(): Promise<boolean>;
}

/** 받기 한 쪽. more면 이어서 받는다 */
export type PullPage = { records: SyncRecord[]; cursor: string; more: boolean };

/** 계정 쪽 레코드 저장소 */
export interface SyncRepository {
  /** 레코드를 올리고 반영된 수를 돌려준다. 이 값은 커서가 아니다 */
  push(records: readonly SyncRecord[]): Promise<number>;
  /** cursor 뒤의 레코드를 커서 순서로 받는다 */
  pull(cursor: string): Promise<PullPage>;
}

/** 처음 로그인할 때 받는 약관 동의. 동의는 계정마다 한 번이다 */
export interface LegalConsentRepository {
  /** 이 계정에 동의 기록이 있는가 */
  hasConsented(): Promise<boolean>;
  /** 동의한 약관과 처리방침의 판, 만 14세 이상 확인을 남긴다. 확인이 거짓이면 서버가 받지 않고, 이미 동의한 계정이면 더 쓰지 않는다 */
  record(consent: { terms: string; privacy: string; ageConfirmed: boolean }): Promise<void>;
}

/** 계정의 단골 구매 기록. 이 기기에 스토어 구매가 없으면 이 기록으로도 단골을 연다 */
export interface DangolPurchaseRepository {
  /** 현재 권한의 구매 증명을 그 스토어의 함수로 보내 로그인한 계정에 남기고, 증명마다의 결과를 요청 순서대로 돌려준다 */
  record(proofs: DangolProofs): Promise<DangolTransactionResult[]>;
  /** 로그인한 계정의 구매 기록을 모두 읽는다(RLS가 자기 행만 준다) */
  read(): Promise<AccountPurchase[]>;
}

export type SupabaseServices = { auth: AuthService; sync: SyncRepository; legal: LegalConsentRepository; dangol: DangolPurchaseRepository };
