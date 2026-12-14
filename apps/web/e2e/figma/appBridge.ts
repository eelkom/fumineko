import { DANGOL_PRICES, DANGOL_PRODUCT_ID } from "@fumineko/contracts/billing";
import type { Page } from "@playwright/test";

/**
 * 앱용 정적 빌드를 브라우저에서 iOS 앱처럼 띄운다. Capacitor의 사용자 지정 플랫폼(`CapacitorCustomPlatform`)을 ios로 두고,
 * 자체 결제 플러그인(FuminekoBilling) 하나만 네이티브가 있는 것처럼 답한다. 상품은 한국 가격이고 연간은 체험 자격이 있으며, 권한은 없다(무료).
 * 다른 플러그인은 네이티브가 없어 Capacitor가 웹 구현을 쓰거나 부르면 실패한다(앱 코드는 실패를 알리고 넘어간다).
 */
export async function installAppBridge(page: Page) {
  const krw = DANGOL_PRICES.KR;
  const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  const products = (["yearly", "monthly", "lifetime"] as const).map((plan) => ({
    id: DANGOL_PRODUCT_ID[plan],
    displayPrice: won(krw[plan]),
    price: krw[plan],
    currencyCode: krw.currency,
    introFree: plan === "yearly",
    trialEligible: plan === "yearly",
  }));
  await page.addInitScript((products) => {
    const answers: Record<string, unknown> = { products: { products }, entitlements: { entitlements: [] }, restore: { entitlements: [] }, purchase: { result: "cancelled", entitlements: [] } };
    const w = window as unknown as Record<string, unknown>;
    w.CapacitorCustomPlatform = { name: "ios", plugins: {} };
    w.Capacitor = {
      PluginHeaders: [{ name: "FuminekoBilling", methods: ["products", "entitlements", "purchase", "restore", "addListener", "removeListener"].map((name) => ({ name, rtype: name === "addListener" ? "callback" : "promise" })) }],
      nativePromise: (_plugin: string, method: string) => Promise.resolve(answers[method] ?? {}),
      nativeCallback: () => "figma-listener",
    };
  }, products);
}
