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
    await nav(page).getByRole("link", { name: "돌아보기" }).click();
    await page.getByRole("navigation", { name: "내 기록" }).getByRole("link", { name: /보낸 봉투/ }).click();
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

test("AC-5 돌아보기 맨 아래 보낸 봉투 줄로 목록 화면을 열고, 봉투를 누르면 그날 시트가 열린다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "최고야", "첫 기록");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await page.getByRole("navigation", { name: "내 기록" }).getByRole("link", { name: "보낸 봉투 1통" }).click();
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

test("받은 답장 AC-1 AC-4 AC-5 편지 시트에서 간직한 답장이 돌아보기 맨 아래 받은 답장 목록에 날짜와 함께 모이고, axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아", "붕어빵");
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await sheet.getByRole("button", { name: "간직하기" }).click();
  await expect(sheet.getByText("간직한 답장은 돌아보기의 받은 답장에서 언제든 다시 읽을 수 있어요.")).toBeVisible();
  await page.keyboard.press("Escape");
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  await page.getByRole("navigation", { name: "내 기록" }).getByRole("link", { name: "받은 답장 간직한 1장" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/me\/replies$/);
  const replies = page.getByRole("main");
  await expect(replies.getByRole("listitem")).toHaveCount(1);
  // 1년 배달이 화면에 없어 첫날 쪽지도 약속 문구가 아니다
  await expect(replies.getByRole("listitem")).not.toContainText("1년 뒤");
  await expect(replies).not.toContainText("붕어빵");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("후미네 마당 AC-1 AC-2 AC-10 숫자 셋과 무대, 아이콘 셋이 있고 쓰다듬으면 오늘 후미네에 적히며, 동작 줄이기에서도 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  await nav(page).getByRole("link", { name: "후미", exact: true }).click();
  await expect(page.getByRole("heading", { name: "후미네 마당", exact: true })).toBeVisible();
  await expect(page.locator("dl dt")).toHaveText(["만난 지", "허리", "만난 친구"]);
  await expect(page.locator("dl dd").first()).toHaveText("1일");
  await expect(page.getByRole("region", { name: "후미네 마당 무대" })).toBeVisible();
  const actions = page.getByRole("group", { name: "후미와 놀기" }).getByRole("button");
  await expect(actions).toHaveCount(3);
  for (const action of await actions.all()) expect((await action.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await actions.first().click();
  await expect(page.getByRole("region", { name: "오늘 후미네" })).toContainText("쓰다듬어 줬어요");
  await expect(page.locator("body")).not.toContainText("연속 기록");
  await expect(page.getByRole("region", { name: "후미 우표첩" })).toHaveCount(0);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("후미네 마당 AC-1 AC-2 AC-10 아침 후미는 기지개를 켜고, 문지르면 골골하며 쓰다듬기로 적히고, 동작 줄이기에서는 떨지 않으며 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-12-10T08:10:00+09:00"));
  await page.goto("/ko/app/me");
  await ready(page);
  const fumi = page.getByRole("region", { name: "후미네 마당 무대" }).getByRole("button", { name: "후미", exact: true });
  await expect(fumi).toHaveAttribute("data-pose", "stretch");
  const box = (await fumi.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (const dx of [30, -30, 30, -30]) await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(fumi).toHaveAttribute("data-purr", "");
  await expect(page.getByRole("region", { name: "후미네 마당 무대" })).toContainText("골골");
  // 동작 줄이기에서는 골골해도 후미 그림이 떨지 않는다(글자 "골골"만 남는다)
  const shake = await fumi.locator("svg[data-character]").evaluate((el) => ({ purring: el.closest("[data-purr]") !== null, name: getComputedStyle(el).animationName }));
  expect(shake).toEqual({ purring: true, name: "none" });
  await expect(page.getByRole("region", { name: "오늘 후미네" })).toContainText("쓰다듬어 줬어요");
  // 1단계는 아직 고개 움직이기가 열리지 않았다
  await expect(fumi).not.toHaveAttribute("data-turn", "");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("단골 입구 AC-7 AC-10 무료 마당 맨 아래 잠긴 꾸미기가 잠긴 꾸미기 화면을, 그 안의 잠긴 칸과 카드가 단골은 앱에서 열려요 시트를 열고, 가격이 없으며 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app/me");
  await ready(page);
  const decorate = page.getByRole("region", { name: "꾸미기" });
  await expect(decorate.getByRole("listitem")).toHaveCount(5);
  for (const item of await decorate.getByRole("link").all()) expect((await item.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await decorate.getByRole("link", { name: "방울 모자 단골에게 열려요" }).click();
  await expect(page).toHaveURL(/\/ko\/app\/me\/decorate\/?$/);
  await expect(page.getByRole("tab", { name: "머리", selected: true })).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "방울 모자 단골에게 열려요" }).click();
  let sheet = page.getByRole("dialog", { name: "단골은 앱에서 열려요" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("link", { name: "뒤로" }).click();
  await ready(page);
  await decorate.getByRole("button", { name: "이모티콘 단골에게 열려요" }).click();
  sheet = page.getByRole("dialog", { name: "단골은 앱에서 열려요" });
  await expect(sheet).toContainText("같은 계정으로 로그인하면 지금까지의 기록이 그대로 이어져요.");
  await expect(sheet).not.toContainText(/원|₩/);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("button", { name: "닫기" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "7일 무료로 해 보기" }).click();
  await expect(page.getByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeVisible();
});

test("단골 입구 320px 폰에서도 꾸미기 다섯 칸이 가로로 넘치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/ko/app/me");
  await ready(page);
  const decorate = page.getByRole("region", { name: "꾸미기" });
  await expect(decorate.getByRole("listitem")).toHaveCount(5);
  const box = await decorate.boundingBox();
  const last = await decorate.getByRole("listitem").last().boundingBox();
  expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0) + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
