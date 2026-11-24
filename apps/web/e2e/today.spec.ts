import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible();
/** 나타나는 애니메이션 도중에는 색이 섞여 보이므로, 접근성 검사 전에 끝나기를 기다린다(무한 반복 동작은 빼고) */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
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
  // 기분을 고르면 질문 칩이 나온다
  await page.getByRole("radio", { name: "좋아" }).check();
  await expect(page.getByRole("group", { name: "한 줄 질문" })).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await record(page, "그럭저럭");
  await expect(page.getByRole("dialog")).toBeVisible();
  await settle(page);
  const after = await new AxeBuilder({ page }).analyze();
  expect(after.violations).toEqual([]);
});

test("첫 목표를 넘으면 축하 창이 열리고, 닫으면 오늘 화면으로 돌아온다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  const dialog = page.getByRole("dialog", { name: "소시지만큼 길어졌어요" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "계속 늘리기" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "고치기" })).toBeVisible();
});
