import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "@playwright/test";
import { SITE_URL as BASE } from "../playwright.config";
import { ready, settle } from "./welcome";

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
    await expect(page).toHaveURL(/\/ja\/app$/);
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
  await page.goto("/ko/app");
  await ready(page);
  // 오늘 화면 머리의 언어 버튼(누르는 영역 44)이 언어 시트를 연다
  const button = page.getByRole("button", { name: "언어 바꾸기, 지금 KO" });
  const box = await button.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await button.click();
  const sheet = page.getByRole("dialog", { name: "언어" });
  await sheet.getByRole("link", { name: "日本語" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ja\/app$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.getByRole("button", { name: "言語を変える、いまJA" }).click();
  await expect(page.getByRole("dialog", { name: "言語" }).getByRole("link", { name: "日本語" })).toHaveAttribute("aria-current", "page");
  const cookie = await localeCookie(context);
  expect(cookie?.value).toBe("ja");
  // 1년 동안 기억한다(하루 오차 허용)
  const days = ((cookie?.expires ?? 0) * 1000 - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(364);
  expect(days).toBeLessThan(366);

  await page.goto("/app");
  await expect(page).toHaveURL(/\/ja\/app$/);
});

test("AC-3 자바스크립트 없이 시트 링크 주소를 열어도 고른 언어를 기억한다", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  // 시트 링크가 가리키는 주소(Language.test가 링크 주소를 본다). 시트는 브라우저에서만 그려져 주소로 연다
  await page.goto("/en/app/me?remember");
  await expect(page).toHaveURL(/\/en\/app\/me$/);
  expect(await remembered(context)).toBe("en");
  await context.close();
});

test("AC-3 언어 시트를 연 화면에 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("button", { name: "언어 바꾸기, 지금 KO" }).click();
  await expect(page.getByRole("dialog", { name: "언어" })).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // Esc로 닫으면 연 버튼으로 초점이 돌아온다
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "언어" })).toBeHidden();
  await expect(page.getByRole("button", { name: "언어 바꾸기, 지금 KO" })).toBeFocused();
});

test("AC-4 설정 화면의 언어 행도 같은 시트를 열고, 언어를 바꿔도 기록은 그대로다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("새 산책 코스");
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();

  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "후미", exact: true }).click();
  await page.getByRole("link", { name: "설정" }).click();
  await page.getByRole("region", { name: "언어" }).getByRole("button", { name: "언어 한국어" }).click();
  await page.getByRole("dialog", { name: "언어" }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/app\/me\/settings$/);
  await page.getByRole("link", { name: "Back" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Today" }).click();
  await expect(page).toHaveURL(/\/en\/app$/);
  await expect(page.getByText("새 산책 코스", { exact: true })).toBeVisible();
});
