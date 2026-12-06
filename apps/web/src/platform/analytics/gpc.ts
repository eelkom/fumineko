/** 브라우저가 GPC(추적 거부) 신호를 보내는가. PostHog와 Vercel 방문 통계가 함께 따른다 */
export const hasGpcOptOut = (nav: (Navigator & { globalPrivacyControl?: boolean }) | undefined = globalThis.navigator): boolean =>
  nav?.globalPrivacyControl === true;
