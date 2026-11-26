import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const BASE = "http://localhost:3100";
const ready = (page: Page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible();
const localeCookie = async (context: BrowserContext) => (await context.cookies()).find((c) => c.name === "NEXT_LOCALE");
const remembered = async (context: BrowserContext) => (await localeCookie(context))?.value;
const remember = (context: BrowserContext, locale: string) => context.addCookies([{ name: "NEXT_LOCALE", value: locale, url: BASE }]);

test.describe("AC-1 언어 없는 주소", () => {
  test("AC-1 브라우저 언어로 보낸다", async ({ browser }) => {
    const context = await browser.newContext({ locale: "ja-JP" });
    const page = await context.newPage();
    await page.goto("/app");
    await expect(page).toHaveURL(/\/ja\/app$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/ja$/);
    await context.close();
  });

  test("AC-1 고른 언어가 브라우저 언어보다 앞서고, 지원하지 않는 언어면 기본 언어다", async ({ browser }) => {
    const chosen = await browser.newContext({ locale: "ja-JP" });
    await remember(chosen, "en");
    const page = await chosen.newPage();
    await page.goto("/app");
    await expect(page).toHaveURL(/\/en\/app$/);
    await chosen.close();

    const french = await browser.newContext({ locale: "fr-FR" });
    const other = await french.newPage();
    await other.goto("/app");
    await expect(other).toHaveURL(/\/ko\/app$/);
    await french.close();
  });
});

test("AC-2 언어가 붙은 주소는 그대로 열고 고른 언어를 바꾸지 않는다", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ja-JP" });
  await remember(context, "en");
  const page = await context.newPage();
  await page.goto("/ko/app");
  await ready(page);
  await expect(page).toHaveURL(/\/ko\/app$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  expect(await remembered(context)).toBe("en");
  await context.close();
});

test("AC-3 키보드로 언어를 고르면 그 언어로 옮기고 다음에도 그 언어로 연다", async ({ page, context }) => {
  await page.goto("/ko/app/me");
  await ready(page);
  const menu = page.getByRole("navigation", { name: "언어" });
  await menu.getByRole("link", { name: "日本語" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ja\/app\/me$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("navigation", { name: "言語" }).getByRole("link", { name: "日本語" })).toHaveAttribute("aria-current", "page");
  const cookie = await localeCookie(context);
  expect(cookie?.value).toBe("ja");
  // 1년 동안 기억한다(하루 오차 허용)
  const days = ((cookie?.expires ?? 0) * 1000 - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(364);
  expect(days).toBeLessThan(366);

  await page.goto("/app");
  await expect(page).toHaveURL(/\/ja\/app$/);
});

test("AC-3 화면이 준비되기 전(자바스크립트 없이) 눌러도 고른 언어를 기억한다", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/ko");
  await page.getByRole("banner").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);
  expect(await remembered(context)).toBe("en");
  await context.close();
});

test("AC-3 언어 메뉴가 있는 두 화면에 axe 위반이 없다", async ({ page }) => {
  for (const path of ["/ko", "/ko/app/me"]) {
    await page.goto(path);
    await ready(page);
    expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
  }
});

test("AC-4 메뉴는 공개 페이지 머리말과 마이페이지 설정에 있고, 언어를 바꿔도 기록은 그대로다", async ({ page }) => {
  await page.goto("/ko");
  await expect(page.getByRole("banner").getByRole("navigation", { name: "언어" })).toBeVisible();

  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("새 산책 코스");
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "허리 늘리기 +5cm" }).click();
  await expect(page.getByRole("heading", { name: "오늘의 기록 좋아" })).toBeVisible();

  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "마이페이지" }).click();
  await page.getByRole("region", { name: "설정" }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/app\/me$/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Today" }).click();
  await expect(page).toHaveURL(/\/en\/app$/);
  await expect(page.getByText("새 산책 코스", { exact: true })).toBeVisible();
});
