/**
 * 앱이 Apple 토큰 취소 서버 함수(Supabase Edge Function)를 부르는 계약. 앱에서 Apple로 가입한 사람이 회원탈퇴할 때 부른다.
 * 요청은 세션 토큰(Authorization)과 Apple 확인 시트로 받은 인가 코드다. 성공은 204이고, 실패는 종류만 돌려준다.
 * 함수는 Deno로 돌아 이 파일을 가져오지 않고, 함수의 테스트가 이 계약과 같은지 본다. 그래서 이 파일은 다른 모듈을 가져오지 않는다
 */
export const REVOKE_APPLE_TOKEN_FUNCTION = "revoke-apple-token";

export type RevokeAppleTokenRequest = { authorizationCode: string };

/** 실패 종류. 코드, 토큰, Apple 응답 본문은 싣지 않는다 */
export const REVOKE_APPLE_TOKEN_ERRORS = ["method_not_allowed", "unauthorized", "not_apple", "bad_request", "not_configured", "apple_token", "other_user", "apple_revoke"] as const;
export type RevokeAppleTokenError = (typeof REVOKE_APPLE_TOKEN_ERRORS)[number];
