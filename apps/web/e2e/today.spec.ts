import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

/** 나타나는 애니메이션 도중에는 색이 섞여 보이므로, 접근성 검사 전에 끝나기를 기다린다(무한 반복 동작은 빼고) */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
const record = async (page: Page, mood: string, note?: string) => {
  await page.getByRole("radio", { name: mood }).check();
  if (note) await page.getByRole("textbox", { name: "한 줄 기록" }).fill(note);
  await page.getByRole("button", { name: "남기기" }).click();
  await expect(page.getByRole("heading", { name: `오늘의 기록 ${mood}` })).toBeVisible();
};

test("AC-3 기분을 고르고 남기기를 누르면 마디가 하나 늘고 새로고침해도 남는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await expect(page.getByText("허리 10cm")).toBeVisible();
  await record(page, "좋아", "새 산책 코스");
  await expect(page.getByText("허리 15cm")).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(page.getByText("허리 15cm")).toBeVisible();
  await expect(page.getByRole("heading", { name: "오늘의 기록 좋아" })).toBeVisible();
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
  await expect(tabB.getByRole("heading", { name: "오늘의 기록 최고야" })).toBeVisible();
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
  await page.getByRole("button", { name: /쪽지가 왔어요/ }).click();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByText(/후미$/)).toBeVisible();
  await settle(page);
  const after = await new AxeBuilder({ page }).analyze();
  expect(after.violations).toEqual([]);
});

test("AC-4 375×812에서 기록 직후 쪽지가 스크롤 없이 보이고, AC-5 작은 목표는 창 없이 한 줄로만 알린다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  const note = page.getByRole("button", { name: /후미의 쪽지가 왔어요/ });
  await expect(note).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("허리가 연필만큼 길어졌어요")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await note.click();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByText("후미", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("AC-6 쪽지를 끄면 기록해도 쪽지가 오지 않는다", async ({ page }) => {
  // 오늘 화면을 먼저 열어 첫 방문 환영 한 장을 넘겨 둔다
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/me");
  await ready(page);
  await page.getByRole("checkbox", { name: "오늘의 쪽지 받기" }).uncheck();
  // 저장이 끝나면 다른 화면으로 옮겨도 꺼진 채다. 그 뒤에 새로 고친다
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "오늘" }).click();
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "후미", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "오늘의 쪽지 받기" })).not.toBeChecked();
  await page.reload();
  await ready(page);
  await expect(page.getByRole("checkbox", { name: "오늘의 쪽지 받기" })).not.toBeChecked();
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "오늘" }).click();
  await ready(page);
  await record(page, "좋아");
  await expect(page.getByText("허리가 연필만큼 길어졌어요")).toBeVisible();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" })).toHaveCount(0);
});

test.describe("아이폰 Safari에서", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", hasTouch: true });

  test("AC-1 AC-3 AC-4 처음 기록한 날 펼친 쪽지는 첫 편지 약속이고, 아래 안내 한 줄의 방법 보기 시트까지 axe 위반이 없다", async ({ page }) => {
    await page.goto("/ko/app");
    await ready(page);
    await page.getByRole("radio", { name: "좋아" }).check();
    await page.getByRole("button", { name: "남기기" }).click();
    await page.getByRole("button", { name: /쪽지가 왔어요/ }).click();
    await expect(page.getByText("첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.")).toBeVisible();
    await expect(page.getByText("홈 화면에 두면 기록이 더 안전해요")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "방법 보기" }).click();
    const sheet = page.getByRole("dialog", { name: "홈 화면에 후미 두기" });
    await expect(sheet.getByRole("tab", { name: "iPhone" })).toHaveAttribute("aria-selected", "true");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });
});
