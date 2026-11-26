import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

const nav = (page: Page) => page.getByRole("navigation", { name: "주요 화면" });
const weekly = (page: Page) => page.getByRole("article", { name: "이번 주 돌아보기" });

async function recordToday(page: Page, mood: string) {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "허리 늘리기 +5cm" }).click();
  await expect(page.getByRole("heading", { name: `오늘의 기록 ${mood}` })).toBeVisible();
}

test("AC-1 내비는 오늘, 리포트, 마이페이지 순서이고 리포트로 오가도 저장소를 다시 열지 않는다", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __opens: number };
    w.__opens = 0;
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...args: Parameters<IDBFactory["open"]>) => {
      w.__opens += 1;
      return open(...args);
    };
  });
  await page.goto("/ko/app");
  await ready(page);
  await expect(nav(page).getByRole("link")).toHaveText(["오늘", "리포트", "마이페이지"]);
  await recordToday(page, "좋아");
  for (let i = 0; i < 2; i++) {
    await nav(page).getByRole("link", { name: "리포트" }).click();
    await expect(page).toHaveURL(/\/ko\/app\/report$/);
    await expect(nav(page).getByRole("link", { name: "리포트" })).toHaveAttribute("aria-current", "page");
    await expect(weekly(page).getByText(/, 좋아$/)).toBeAttached();
    await nav(page).getByRole("link", { name: "오늘" }).click();
    await expect(page.getByRole("heading", { name: "오늘의 기록 좋아" })).toBeVisible();
  }
  expect(await page.evaluate(() => (window as unknown as { __opens: number }).__opens)).toBe(1);
});

test("AC-2 오늘 기록하면 주간 카드에 오늘 쪽지와 기록한 날 1일이 보인다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "최고야");
  await nav(page).getByRole("link", { name: "리포트" }).click();
  const card = weekly(page);
  await expect(card.getByText("이번 주 쪽지")).toBeVisible();
  await expect(card.getByRole("definition").first()).toHaveText("1일");
  await expect(card.getByText("최고야 1")).toBeVisible();
});

test("AC-7 리포트는 기록 전후로 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/report");
  await expect(weekly(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 전").toEqual([]);
  await nav(page).getByRole("link", { name: "오늘" }).click();
  await recordToday(page, "별로야");
  await nav(page).getByRole("link", { name: "리포트" }).click();
  await expect(weekly(page).getByText("이번 주 쪽지")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 뒤").toEqual([]);
});

test("AC-4 월간 달력은 처음에 오늘이 골라져 그날 쪽지가 보이고, 링크로 오늘 화면의 그날 마디가 골라진다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "그럭저럭");
  await page.goto("/ko/app/report?view=month");
  await expect(page.getByRole("tab", { name: "MONTHLY" })).toHaveAttribute("aria-selected", "true");
  const month = page.getByRole("article", { name: "이번 달 돌아보기" });
  const today = month.getByRole("button", { name: /, 그럭저럭$/ });
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await expect(month.getByRole("figure")).toBeVisible();
  await month.getByRole("link", { name: "그날 기록 보기" }).click();
  await expect(page).toHaveURL(/\/ko\/app\?date=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("button", { pressed: true, name: /번째 마디/ })).toHaveCount(1);
});

test("AC-7 월간 달력은 axe 위반이 없고, 탭을 바꾸면 주소의 보기만 바뀐다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "좋아");
  await nav(page).getByRole("link", { name: "리포트" }).click();
  await page.getByRole("tab", { name: "WEEKLY" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/ko\/app\/report\?view=month$/);
  await expect(page.getByRole("article", { name: "이번 달 돌아보기" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(/\/ko\/app\/report$/);
  // 월간에서 내비의 리포트(주간 주소)를 누르면 보기도 주간으로 돌아온다
  await page.keyboard.press("End");
  await expect(page.getByRole("article", { name: "이번 달 돌아보기" })).toBeVisible();
  await nav(page).getByRole("link", { name: "리포트" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/report$/);
  await expect(page.getByRole("article", { name: "이번 주 돌아보기" })).toBeVisible();
});
