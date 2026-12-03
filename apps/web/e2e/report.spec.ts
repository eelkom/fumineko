import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

const nav = (page: Page) => page.getByRole("navigation", { name: "주요 화면" });
const monthly = (page: Page) => page.getByRole("article", { name: /월의 후미$/ });

async function recordToday(page: Page, mood: string, { read = true } = {}) {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
  if (!read) return;
  // 답장 시트를 폈다가 닫는다
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await expect(page.getByRole("dialog", { name: /의 답장$/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /의 답장$/ })).toHaveCount(0);
}

test("AC-1 내비는 오늘, 돌아보기, 마이페이지 순서이고 돌아보기로 오가도 저장소를 다시 열지 않는다", async ({ page }) => {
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
  await expect(nav(page).getByRole("link")).toHaveText(["오늘", "돌아보기", "후미"]);
  await recordToday(page, "좋아");
  for (let i = 0; i < 2; i++) {
    await nav(page).getByRole("link", { name: "돌아보기" }).click();
    await expect(page).toHaveURL(/\/ko\/app\/report$/);
    await expect(nav(page).getByRole("link", { name: "돌아보기" })).toHaveAttribute("aria-current", "page");
    await expect(monthly(page).getByRole("button", { name: /, 좋아$/ })).toBeVisible();
    await nav(page).getByRole("link", { name: "오늘" }).click();
    await expect(page.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();
  }
  expect(await page.evaluate(() => (window as unknown as { __opens: number }).__opens)).toBe(1);
});

test("AC-2 예전 주간 주소로 오면 월간이 열리고 탭이 없으며, 지난 달 다음 달 버튼은 누르는 영역이 44다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/report?view=week");
  await expect(page).toHaveURL(/\/ko\/app\/report$/);
  await expect(monthly(page)).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  for (const name of ["지난달 보기", "다음 달 보기"]) {
    const box = await monthly(page).getByRole("button", { name }).boundingBox();
    expect(box?.width, name).toBeGreaterThanOrEqual(44);
    expect(box?.height, name).toBeGreaterThanOrEqual(44);
  }
});

test("AC-5 월간은 처음에 오늘이 골라져 그날 쪽지가 보이고, 그날 기록 보기가 그날 시트를 연다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "그럭저럭");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  const month = monthly(page);
  await expect(month.getByRole("button", { name: /, 그럭저럭$/ })).toHaveAttribute("aria-pressed", "true");
  await expect(month.getByText("편지 1통을 맡겼어요.")).toBeVisible();
  await expect(month.getByRole("figure")).toBeVisible();
  await month.getByRole("button", { name: "그날 기록 보기" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /다음 날/ })).toHaveAttribute("aria-disabled", "true");
});

test("AC-8 돌아보기는 기록 전후로 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/report");
  await expect(monthly(page)).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 전").toEqual([]);
  await nav(page).getByRole("link", { name: "오늘" }).click();
  await recordToday(page, "별로야");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await expect(monthly(page).getByText("편지 1통을 맡겼어요.")).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 뒤").toEqual([]);
});

test("월간 카드 AC-1 AC-2 AC-4 간직한 쪽지와 함께 두 비율 카드가 그려지고 넘치지 않으며, 시트에 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "좋아", { read: false });
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await page.getByRole("button", { name: "간직하기" }).click();
  await expect(page.getByRole("button", { name: "간직했어요" })).toBeVisible();
  await page.keyboard.press("Escape");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await monthly(page).getByRole("button", { name: "카드로 공유" }).click();
  const sheet = page.getByRole("dialog", { name: /월 카드로 공유$/ });
  await expect(sheet.getByText("간직한 쪽지 1장이 들어가요. 한 줄 기록은 켤 때만 들어가요.")).toBeVisible();
  const preview = sheet.getByRole("img", { name: /카드 미리보기$/ });
  await expect(preview).toHaveAttribute("data-ratio", "story");
  await expect(preview).toHaveAttribute("data-fits", "true");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("radio", { name: "피드 4:5" }).check();
  await expect(preview).toHaveAttribute("data-ratio", "feed");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const size = await preview.evaluate((img: HTMLImageElement) => new Promise<number[]>((r) => (img.complete && img.naturalWidth ? r([img.naturalWidth, img.naturalHeight]) : (img.onload = () => r([img.naturalWidth, img.naturalHeight])))));
  expect(size).toEqual([1080, 1350]);
  await expect(sheet.getByRole("link", { name: "이미지 저장" })).toHaveAttribute("download", /^fumineko-\d{4}-\d{2}\.png$/);
});
