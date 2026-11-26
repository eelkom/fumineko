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

test("AC-2 robots.txt는 웹 앱을 막지 않고 sitemap을 알린다", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Allow: /");
  expect(body).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(body).not.toContain("Disallow");
});

test("AC-2 sitemap.xml은 공개 페이지의 세 언어 주소와 x-default를 낸다", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  for (const lang of ["ko", "en", "ja"]) expect(body).toContain(`<loc>${SITE}/${lang}</loc>`);
  expect(body).toContain('hreflang="x-default"');
  expect(body).not.toContain("/app");
});

test("페이지는 자기 언어 매니페스트 하나를 걸고, 매니페스트는 그 언어 이름과 웹 앱 주소를 낸다", async ({ page, request }) => {
  await page.goto("/ja");
  const link = page.locator('link[rel="manifest"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", "/ja/manifest.webmanifest");
  const res = await request.get("/ja/manifest.webmanifest");
  expect(res.headers()["content-type"]).toContain("application/manifest+json");
  expect(await res.json()).toMatchObject({ lang: "ja", start_url: "/ja/app", id: "/app", scope: "/" });
  expect((await request.get("/manifest.webmanifest")).status()).toBe(404);
  expect((await request.get("/fr/manifest.webmanifest")).status()).toBe(404);
});
