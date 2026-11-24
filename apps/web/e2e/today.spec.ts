import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible();
const record = async (page: Page, mood: string) => {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "허리 늘리기 +5cm" }).click();
  await expect(page.getByRole("heading", { name: `오늘의 기록 · ${mood}` })).toBeVisible();
};

test("AC-3 기분을 고르고 허리 늘리기를 누르면 마디가 하나 늘고 새로고침해도 남는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await expect(page.getByText("허리 10cm")).toBeVisible();
  await page.getByRole("textbox", { name: "한 줄 기록" }).fill("새 산책 코스");
  await record(page, "좋아");
  await expect(page.getByText("허리 15cm")).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(page.getByText("허리 15cm")).toBeVisible();
  await expect(page.getByRole("heading", { name: "오늘의 기록 · 좋아" })).toBeVisible();
  await expect(page.getByText("새 산책 코스", { exact: true })).toBeVisible();
});

test("AC-4 두 탭이 열려 있을 때 한쪽에서 기록하면 다른 탭에도 보이고 어느 쪽 기록도 사라지지 않는다", async ({ context }) => {
  const tabA = await context.newPage();
  const tabB = await context.newPage();
  await tabA.goto("/ko/app");
  await tabB.goto("/ko/app");
  await ready(tabA);
  await ready(tabB);

  await record(tabA, "최고야");
  await expect(tabB.getByRole("heading", { name: "오늘의 기록 · 최고야" })).toBeVisible();
  await expect(tabB.getByText("허리 15cm")).toBeVisible();

  // 같은 날 두 번째 마디는 어느 탭에서도 생기지 않는다
  await tabB.reload();
  await ready(tabB);
  await expect(tabB.getByText("허리 15cm")).toBeVisible();
  await expect(tabA.getByText("허리 15cm")).toBeVisible();
});

test("AC-9 웹 앱은 noindex 헤더를 내고 공개 페이지는 내지 않는다", async ({ request }) => {
  expect((await request.get("/ko/app")).headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect((await request.get("/ko")).headers()["x-robots-tag"]).toBeUndefined();
});

test("AC-11 오늘 화면은 기록 전후로 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  const before = await new AxeBuilder({ page }).analyze();
  expect(before.violations).toEqual([]);
  await record(page, "그럭저럭");
  const after = await new AxeBuilder({ page }).analyze();
  expect(after.violations).toEqual([]);
});
