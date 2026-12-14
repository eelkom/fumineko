import { DANGOL_PRICES, DANGOL_PRODUCT_ID } from "@fumineko/contracts/billing";
import type { Page } from "@playwright/test";
import type { AppState } from "./targets";

/**
 * 앱용 정적 빌드를 브라우저에서 iOS 앱처럼 띄운다. Capacitor의 사용자 지정 플랫폼(`CapacitorCustomPlatform`)을 ios로 두고,
 * 자체 결제 플러그인(FuminekoBilling)과 앱 아이콘 플러그인(FuminekoAppIcon)만 네이티브가 있는 것처럼 답한다. 상품은 한국 가격이다.
 * 기본은 연간 체험 자격이 있는 무료 계정이고 결제는 취소되며 홈 화면 아이콘은 기본이다. state로 단골 권한(연간 구독), 체험 자격, 결제 결과, 지금 아이콘을 바꾼다.
 * 다른 플러그인은 네이티브가 없어 Capacitor가 웹 구현을 쓰거나 부르면 실패한다(앱 코드는 실패를 알리고 넘어간다).
 */
export async function installAppBridge(page: Page, state: AppState = {}) {
  const krw = DANGOL_PRICES.KR;
  const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  const products = (["yearly", "monthly", "lifetime"] as const).map((plan) => ({
    id: DANGOL_PRODUCT_ID[plan],
    displayPrice: won(krw[plan]),
    price: krw[plan],
    currencyCode: krw.currency,
    introFree: plan === "yearly",
    trialEligible: plan === "yearly" && state.trial !== false,
  }));
  const yearly = { productId: DANGOL_PRODUCT_ID.yearly, originalId: "figma-1", expiresAt: "2027-12-19T00:00:00Z", isTrial: false, willRenew: true, jws: "figma" };
  const owned = state.dangol ? [yearly] : [];
  const purchase = state.purchase ?? "cancelled";
  const bought = purchase === "purchased" ? [{ ...yearly, isTrial: state.trial !== false, expiresAt: "2026-12-21T00:00:00Z" }] : owned;
  const iconName = state.appIcon ?? null;
  await page.addInitScript(([products, owned, purchase, bought, iconName]) => {
    const answers: Record<string, unknown> = {
      products: { products },
      entitlements: { entitlements: owned },
      restore: { entitlements: owned },
      purchase: purchase === "failed" ? undefined : { result: purchase, entitlements: bought },
    };
    const icon = { supported: true, name: iconName };
    const iconAnswers: Record<string, unknown> = { get: icon, set: {} };
    const w = window as unknown as Record<string, unknown>;
    w.CapacitorCustomPlatform = { name: "ios", plugins: {} };
    w.Capacitor = {
      PluginHeaders: [
        { name: "FuminekoBilling", methods: ["products", "entitlements", "purchase", "restore", "addListener", "removeListener"].map((name) => ({ name, rtype: name === "addListener" ? "callback" : "promise" })) },
        { name: "FuminekoAppIcon", methods: ["get", "set"].map((name) => ({ name, rtype: "promise" })) },
      ],
      nativePromise: (plugin: string, method: string) => {
        if (plugin === "FuminekoAppIcon") return Promise.resolve(iconAnswers[method] ?? {});
        return method in answers && answers[method] === undefined ? Promise.reject(new Error("figma: store failed")) : Promise.resolve(answers[method] ?? {});
      },
      nativeCallback: () => "figma-listener",
    };
  }, [products, owned, purchase, bought, iconName] as const);
}
