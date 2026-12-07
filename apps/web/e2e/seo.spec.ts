import { messages } from "@fumineko/i18n/node";
import { expect, test } from "@playwright/test";
import { SITE_URL as SITE } from "../playwright.config";

test("AC-2 언어 주소는 웹 앱 첫 화면으로 임시 이동한다", async ({ request }) => {
  const res = await request.get("/en", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(new URL(res.headers()["location"]!, SITE).pathname).toBe("/en/app");
});

test("AC-2 웹 앱 첫 화면은 검색에 열려 있고 세 언어와 x-default 주소, 자기 언어 canonical을 낸다", async ({ page }) => {
  const res = await page.goto("/en/app");
  expect(res?.headers()["x-robots-tag"]).toBeUndefined();
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
    Object.fromEntries(links.map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")])),
  );
  expect(alternates).toMatchObject({ ko: `${SITE}/ko/app`, en: `${SITE}/en/app`, ja: `${SITE}/ja/app` });
  expect(new URL(alternates["x-default"]!).pathname).toBe("/app");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}/en/app`);
});

test("AC-2 웹 앱 첫 화면의 서버 HTML은 그 언어의 이름과 한 줄 소개를 담는다", async ({ request }) => {
  for (const lang of ["ko", "ja"] as const) {
    const { name, description } = messages[lang].meta;
    const html = await (await request.get(`/${lang}/app`)).text();
    expect(html, lang).toContain(`<title>${name}</title>`);
    expect(html, lang).toContain(`<meta name="description" content="${description}"/>`);
    expect(html, lang).toContain(`>${name}</p>`);
    expect(html, lang).toContain(`>${description}</p>`);
  }
});

test("AC-2 웹 앱의 다른 화면은 noindex이고 언어별 주소와 canonical을 내지 않는다", async ({ page }) => {
  const res = await page.goto("/ko/app/me");
  expect(res?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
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
  for (const lang of ["ko", "en", "ja"]) expect(body).toContain(`<loc>${SITE}/${lang}/app</loc>`);
  expect(body).toContain('hreflang="x-default"');
  expect(body).not.toContain("/app/");
});

test("페이지는 자기 언어 매니페스트 하나를 걸고, 매니페스트는 그 언어 이름과 웹 앱 주소를 낸다", async ({ page, request }) => {
  await page.goto("/ja/app");
  const link = page.locator('link[rel="manifest"]');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", "/ja/manifest.webmanifest");
  const res = await request.get("/ja/manifest.webmanifest");
  expect(res.headers()["content-type"]).toContain("application/manifest+json");
  expect(await res.json()).toMatchObject({ lang: "ja", start_url: "/ja/app", id: "/app", scope: "/" });
  expect((await request.get("/manifest.webmanifest")).status()).toBe(404);
  expect((await request.get("/fr/manifest.webmanifest")).status()).toBe(404);
});
