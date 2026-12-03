import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

const nav = (page: Page) => page.getByRole("navigation", { name: "주요 화면" });
const record = async (page: Page, mood: string, note?: string) => {
  await page.getByRole("radio", { name: mood }).check();
  if (note) await page.getByRole("textbox", { name: "한 줄 기록" }).fill(note);
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
};

test("AC-1 두 화면 아래에 내비가 있고, 키보드로 옮기며 누르는 곳은 44px 이상이다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await expect(nav(page).getByRole("link", { name: "오늘" })).toHaveAttribute("aria-current", "page");
  for (const link of await nav(page).getByRole("link").all()) {
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  await nav(page).getByRole("link", { name: "후미", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ko\/app\/me$/);
  await expect(nav(page).getByRole("link", { name: "후미", exact: true })).toHaveAttribute("aria-current", "page");
});

test("AC-1 본문이 내비 뒤로 지나가도 내비를 누르면 내비가 받는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  // 투명한 기분 선택 칸이 내비 바로 뒤에 오도록 스크롤한다
  await page.evaluate(() => {
    const mood = document.querySelector('input[type="radio"]')!.getBoundingClientRect();
    const bar = document.querySelector('nav[aria-label="주요 화면"]')!.getBoundingClientRect();
    window.scrollBy(0, mood.top + mood.height / 2 - (bar.top + bar.height / 2));
  });
  // 다른 요소가 가로채면 Playwright의 click이 실패한다
  await nav(page).getByRole("link", { name: "후미", exact: true }).click({ timeout: 3000 });
  await expect(page).toHaveURL(/\/ko\/app\/me$/);
});

test("AC-2 탭을 오가도 저장소를 다시 열지 않고 기록이 그대로 보인다", async ({ page }) => {
  // 저장소를 여는 횟수와 로딩 화면이 다시 뜨는지 센다
  await page.addInitScript(() => {
    const w = window as unknown as { __opens: number; __busy: number };
    w.__opens = 0;
    w.__busy = 0;
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...args: Parameters<IDBFactory["open"]>) => {
      w.__opens += 1;
      return open(...args);
    };
    new MutationObserver(() => {
      if (document.querySelector('[aria-busy="true"]')) w.__busy += 1;
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아", "새 산책 코스");
  const busyAfterLoad = await page.evaluate(() => (window as unknown as { __busy: number }).__busy);

  for (let i = 0; i < 2; i++) {
    await nav(page).getByRole("link", { name: "후미", exact: true }).click();
    await page.getByRole("region", { name: "내 기록" }).getByRole("link", { name: /보낸 봉투/ }).click();
    await expect(page.getByText("새 산책 코스")).toBeVisible();
    await page.getByRole("link", { name: "뒤로" }).click();
    await nav(page).getByRole("link", { name: "오늘" }).click();
    await expect(page.getByText("새 산책 코스", { exact: true })).toBeVisible();
  }
  const counts = await page.evaluate(() => {
    const w = window as unknown as { __opens: number; __busy: number };
    return { opens: w.__opens, busy: w.__busy };
  });
  expect(counts.opens).toBe(1);
  expect(counts.busy).toBe(busyAfterLoad);
});

test("AC-3 놀기 버튼으로 동작을 하고 끝나면 다시 누를 수 있다", async ({ page }) => {
  await page.goto("/ko/app/me");
  await ready(page);
  const surf = page.getByRole("group", { name: "놀이 동작" }).getByRole("button", { name: "파도 타기" });
  await surf.click();
  await expect(surf).toHaveAttribute("aria-pressed", "true");
  await expect(surf).toHaveAttribute("aria-pressed", "false", { timeout: 10_000 });
  await expect(surf).not.toHaveAttribute("aria-disabled", "true");
});

test("AC-5 내 기록의 보낸 봉투 줄로 목록 화면을 열고, 봉투를 누르면 그날 시트가 열린다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "최고야", "첫 기록");
  await nav(page).getByRole("link", { name: "후미", exact: true }).click();
  await page.getByRole("region", { name: "내 기록" }).getByRole("link", { name: "보낸 봉투 1통" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/me\/envelopes$/);
  await expect(nav(page)).toHaveCount(0);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // 봉투를 누르면 그 자리에서 그날 시트가 열린다(다섯 곳은 day.spec.ts)
  await page.getByRole("button", { name: /최고야.*첫 기록/ }).click();
  await expect(page.getByRole("dialog").getByText("첫 기록", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/ko\/app\/me\/envelopes$/);
});

test("설정 AC-3 AC-4 후미 탭 톱니로 설정을 열면 하단 내비 없이 뒤로 버튼이 있고, 뒤로 가면 후미 탭이다", async ({ page }) => {
  await page.goto("/ko/app/me");
  await ready(page);
  const gear = page.getByRole("link", { name: "설정" });
  const box = await gear.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  await gear.click();
  await expect(page).toHaveURL(/\/ko\/app\/me\/settings$/);
  await expect(page.getByRole("heading", { level: 1, name: "설정" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "주요 화면" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "계정" }).getByText(/이 브라우저에만/)).toBeVisible();
  await expect(page.getByRole("region", { name: "알림" }).getByRole("switch")).toHaveCount(2);
  await page.getByRole("link", { name: "뒤로" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/me$/);
  await expect(page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "후미", exact: true })).toHaveAttribute("aria-current", "page");
});

test("AC-7 오늘, 후미 탭, 설정에 axe 위반이 없다", async ({ page }) => {
  for (const path of ["/ko/app", "/ko/app/me", "/ko/app/me/settings"]) {
    await page.goto(path);
    await ready(page);
    await settle(page);
    expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
  }
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("짝꿍 AC-1 AC-2 AC-4 포테를 짝꿍으로 고르면 오늘 무대 담장 위에 포테가 앉고 긴 몸은 후미이며, 새로 고침 뒤에도 남는다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await page.goto("/ko/app/me");
  await ready(page);
  const group = page.getByRole("group", { name: "짝꿍" });
  await expect(group.getByRole("radio", { name: "후미만" })).toBeChecked();
  await group.getByRole("radio", { name: "포테" }).check();
  await expect(group.getByRole("radio", { name: /포테/ })).toBeChecked();
  await expect(page.locator("body")).not.toContainText(/닥스|코기|먼치킨|오리엔탈/);
  // 무대는 저장이 끝나 스토어가 바뀐 뒤에만 바뀐다. 그 뒤에 새로 고친다
  await nav(page).getByRole("link", { name: "오늘" }).click();
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  await expect(stage.getByRole("img", { name: "짝꿍 포테" })).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(stage.getByRole("img", { name: "짝꿍 포테" })).toBeVisible();
  await expect(stage.locator("[data-companion] svg")).toHaveAttribute("data-character", "pote");
  await expect(stage.locator("svg[data-character]").first()).toHaveAttribute("data-character", "fumi");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // 짝꿍이 답장을 물어 오고, 엽서에는 후미 얼굴과 담장 위 짝꿍이 그려진다
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /^포테가 후미의 답장을 물어 왔어요/ }).click();
  await page.getByRole("dialog", { name: "후미의 답장" }).getByRole("button", { name: "친구에게 건네기" }).click();
  const panel = page.getByRole("region", { name: "쪽지 카드 만들기" });
  await expect(panel.getByRole("img", { name: /미리보기/ })).toBeVisible();
  await expect(panel.locator("[data-part=pet] svg")).toHaveAttribute("data-character", "fumi");
  await expect(panel.locator("[data-part=companion] svg")).toHaveAttribute("data-character", "pote");
  await page.keyboard.press("Escape");
  await nav(page).getByRole("link", { name: "후미", exact: true }).click();
  await expect(page.getByRole("group", { name: "짝꿍" }).getByRole("radio", { name: /포테/ })).toBeChecked();
});

test("받은 답장 AC-1 AC-4 AC-5 편지 시트에서 간직한 답장이 후미 탭 내 기록의 받은 답장 목록에 날짜와 함께 모이고, axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아", "붕어빵");
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await sheet.getByRole("button", { name: "간직하기" }).click();
  await expect(sheet.getByText("간직한 답장은 후미 탭의 받은 답장에서 언제든 다시 읽을 수 있어요.")).toBeVisible();
  await page.keyboard.press("Escape");
  await nav(page).getByRole("link", { name: "후미", exact: true }).click();
  await page.getByRole("region", { name: "내 기록" }).getByRole("link", { name: "받은 답장 간직한 1장" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/me\/replies$/);
  const replies = page.getByRole("main");
  await expect(replies.getByRole("listitem")).toHaveCount(1);
  // 1년 배달이 화면에 없어 첫날 쪽지도 약속 문구가 아니다
  await expect(replies.getByRole("listitem")).not.toContainText("1년 뒤");
  await expect(replies).not.toContainText("붕어빵");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("함께한 날 AC-1 AC-3 AC-4 AC-5 후미 탭 소개 세 칸이 있고, 가격 없는 잠긴 우표첩의 신청 시트에서 기대하는 것을 골라 앱 알림을 신청하면 새로 고쳐도 신청한 상태이며 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  await nav(page).getByRole("link", { name: "후미", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "후미" })).toBeVisible();
  const intro = page.getByRole("region", { name: "후미", exact: true });
  await expect(intro.getByRole("term")).toHaveText(["함께한 날", "처음 만난 날", "지금 허리"]);
  await expect(intro.getByRole("definition").first()).toHaveText("1일");
  await expect(page.locator("body")).not.toContainText("연속 기록");
  const book = page.getByRole("region", { name: "후미 우표첩" });
  await expect(book).toContainText("기록과 답장은 계속 무료예요. 꾸미기와 다시 보기는 앱에서 열려요.");
  await expect(book).not.toContainText("₩");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await book.getByRole("button", { name: "앱 나오면 알려 주세요" }).click();
  const sheet = page.getByRole("dialog", { name: "앱 나오면 알려 주세요" });
  await sheet.getByText("계절 옷").click();
  await expect(sheet.getByRole("radio", { name: "계절 옷" })).toBeChecked();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations, "신청 시트").toEqual([]);
  await sheet.getByRole("button", { name: "신청하기" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(book.getByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(page.getByRole("region", { name: "후미 우표첩" }).getByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeVisible();
});
