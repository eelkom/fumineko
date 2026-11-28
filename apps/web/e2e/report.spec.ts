import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

const nav = (page: Page) => page.getByRole("navigation", { name: "주요 화면" });
const weekly = (page: Page) => page.getByRole("article", { name: /부터 오늘까지$/ });
const monthly = (page: Page) => page.getByRole("article", { name: /월의 후미$/ });

async function recordToday(page: Page, mood: string, { read = true } = {}) {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
  if (!read) return;
  // 답장 시트를 폈다가 닫는다. 첫 봉투 날이면 닫는 순간 일주일 예시가 걷혀 달력에는 실기록만 남는다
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

test("AC-1 주간 탭에서 오늘 기록이 우표, 가장 최근 쪽지, 기록한 날 1일로 보인다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "최고야");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await page.getByRole("tab", { name: "주간" }).click();
  const card = weekly(page);
  await expect(card.getByText(/^LATEST NOTE /)).toBeVisible();
  await expect(card.getByRole("definition").first()).toHaveText("1일");
  await expect(card.getByRole("img", { name: /, 최고야$/ })).toBeVisible();
});

test("AC-5 월간은 처음에 오늘이 골라져 그날 쪽지가 보이고, 링크로 오늘 화면의 그날 마디가 골라진다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "그럭저럭");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await expect(page.getByRole("tab", { name: "월간" })).toHaveAttribute("aria-selected", "true");
  const month = monthly(page);
  await expect(month.getByRole("button", { name: /, 그럭저럭$/ })).toHaveAttribute("aria-pressed", "true");
  await expect(month.getByText("편지 1통을 맡겼어요.")).toBeVisible();
  await expect(month.getByRole("figure")).toBeVisible();
  await month.getByRole("link", { name: "그날 기록 보기" }).click();
  await expect(page).toHaveURL(/\/ko\/app\?date=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("button", { pressed: true, name: /번째 마디/ })).toHaveCount(1);
});

test("AC-8 돌아보기는 기록 전후와 주간에서 axe 위반이 없고, 탭을 바꾸면 주소의 보기만 바뀐다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/report");
  await expect(monthly(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 전").toEqual([]);
  await nav(page).getByRole("link", { name: "오늘" }).click();
  await recordToday(page, "별로야");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await expect(monthly(page).getByText("편지 1통을 맡겼어요.")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations, "기록 뒤").toEqual([]);
  await page.getByRole("tab", { name: "월간" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/ko\/app\/report\?view=week$/);
  await expect(weekly(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations, "주간").toEqual([]);
  // 주간에서 내비의 돌아보기(월간 주소)를 누르면 보기도 월간으로 돌아온다
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/report$/);
  await expect(monthly(page)).toBeVisible();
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
  const sheet = page.getByRole("dialog", { name: /월 카드 공유$/ });
  await expect(sheet.getByText("간직한 쪽지 1장이 들어가요. 한 줄 기록은 켤 때만 들어가요.")).toBeVisible();
  const preview = sheet.getByRole("img", { name: /카드 미리보기$/ });
  await expect(preview).toHaveAttribute("data-ratio", "story");
  await expect(preview).toHaveAttribute("data-fits", "true");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("tab", { name: "피드 4:5" }).click();
  await expect(preview).toHaveAttribute("data-ratio", "feed");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const size = await preview.evaluate((img: HTMLImageElement) => new Promise<number[]>((r) => (img.complete && img.naturalWidth ? r([img.naturalWidth, img.naturalHeight]) : (img.onload = () => r([img.naturalWidth, img.naturalHeight])))));
  expect(size).toEqual([1080, 1350]);
  await expect(sheet.getByRole("link", { name: "이미지 저장" })).toHaveAttribute("download", /^fumineko-\d{4}-\d{2}\.png$/);
});
