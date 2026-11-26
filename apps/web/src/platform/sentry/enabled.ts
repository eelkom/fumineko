/** 오류를 보내는가. DSN이 있는 프로덕션 빌드(preview와 production 배포)에서만 보낸다. 첫 진입에 실리므로 SDK와 설정을 가져오지 않는다 */
export const SENTRY_ENABLED = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN) && process.env.NODE_ENV === "production";
