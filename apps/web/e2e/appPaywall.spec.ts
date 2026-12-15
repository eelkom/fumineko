import { expect, test } from "@playwright/test";
import { installAppBridge } from "./figma/appBridge";
import { ready, settle } from "./welcome";

// 앱용 정적 빌드에서만 돈다(`e2e:app`). 결제 화면은 앱에만 있다
test.skip(process.env.E2E_BUILD !== "app", "앱 빌드에서만 본다");

for (const trial of [true, false]) {
  for (const [lang, open] of [["ko", "7일 무료로 해 보기"], ["en", "Try 7 days free"], ["ja", "7日間無料でためす"]] as const) {
    test(`결제 칸 높이 AC-1 연간과 월간을 번갈아 골라도 칸, 버튼, 링크의 자리가 그대로다(${lang}, 체험 ${trial ? "있음" : "없음"})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await installAppBridge(page, { trial });
      await page.goto(`/${lang}/app/me/`);
      await ready(page);
      await page.getByRole("button", { name: open }).click();
      const plans = page.getByRole("radio");
      const panel = page.getByRole("region").filter({ has: plans });
      await expect(plans).toHaveCount(2);
      await settle(page);
      const boxes = () => panel.evaluate((el) => [el, ...el.querySelectorAll("button, a")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.height].map(Math.round); }));
      const yearly = await boxes();
      await plans.nth(1).click();
      await expect(plans.nth(1)).toBeChecked();
      expect(await boxes()).toEqual(yearly);
      await plans.nth(0).click();
      expect(await boxes()).toEqual(yearly);
    });
  }
}
