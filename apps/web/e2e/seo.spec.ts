import { expect, test } from "@playwright/test";
import { SITE_URL as SITE } from "../playwright.config";

test("AC-2 공개 페이지는 세 언어와 x-default 주소, 자기 언어 canonical을 낸다", async ({ page }) => {
  await page.goto("/en");
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
    Object.fromEntries(links.map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")])),
  );
  expect(alternates).toMatchObject({ ko: `${SITE}/ko`, en: `${SITE}/en`, ja: `${SITE}/ja` });
  expect(new URL(alternates["x-default"]!).pathname).toBe("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}/en`);
});

test("AC-2 웹 앱 화면은 언어별 주소와 canonical을 내지 않는다", async ({ page }) => {
  await page.goto("/ko/app");
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});
