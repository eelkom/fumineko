import { messages } from "@fumineko/i18n/node";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

// 디자인 기준 9절 모션 패턴. 동작 줄이기에서는 자리를 옮기지 않고 불투명도만 바뀌며, 상태 변화 글은 남는다
const ko = messages.ko;
const seconds = (value: string) => (value.endsWith("ms") ? parseFloat(value) / 1000 : parseFloat(value));

const record = async (page: Page, mood: string) => {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
};

/** 화면 전환(View Transition)이 시작되면 센다. 화면을 옮길 때는 0이어야 한다 */
const watchScreenMotion = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { screenMotion: number };
    w.screenMotion = 0;
    const start = Document.prototype.startViewTransition.bind(document);
    document.startViewTransition = ((arg: Parameters<Document["startViewTransition"]>[0]) => {
      w.screenMotion += 1;
      return start(arg);
    }) as Document["startViewTransition"];
  });
const screenMotion = (page: Page) => page.evaluate(() => (window as unknown as { screenMotion: number }).screenMotion);
/** 지금 도는 유한 애니메이션(후미의 숨쉬기처럼 끝없이 도는 것은 뺀다)의 이름 */
const finiteAnimations = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity)
      .map((a) => (a instanceof CSSAnimation ? a.animationName : "transition")),
  );

/** 누르는 동안의 크기와 불투명도 */
const pressed = async (page: Page, name: string) => {
  // 화면 전환 중에는 옮겨지는 화면이 누름을 받지 않으므로 전환이 끝나기를 기다린다
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  const button = page.getByRole("button", { name });
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  const style = await button.evaluate((el) => ({ scale: getComputedStyle(el).scale, opacity: getComputedStyle(el).opacity }));
  await page.mouse.up();
  return style;
};

test("AC-3 동작 줄이기에서는 자리를 옮기지 않고 불투명도만 fast로 바뀌며, 기록하면 상태 변화 글이 남는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ko/app");
  await ready(page);

  // 거리와 누름 크기 토큰이 줄이기 값으로 덮인다
  const vars = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return ["--motion-distance-rise", "--motion-press-scale", "--motion-press-stamp"].map((v) => s.getPropertyValue(v).trim());
  });
  expect(vars).toEqual(["0px", "1", "1"]);

  // 마디 자람: 길이는 바로 마지막 모습, 오늘 변화 문장은 fast로 나타나고 화면 읽기 알림도 남는다
  await record(page, "좋아");
  await expect(page.getByText("허리 10cm")).toBeVisible();
  // 첫 기록은 작은 목표(연필)를 넘는다
  const change = page.getByText(ko.today.change.milestone.replace("{name}", ko.milestone.pencil), { exact: true });
  await expect(change).toBeVisible();
  expect(seconds(await change.evaluate((el) => getComputedStyle(el).animationDuration))).toBeCloseTo(0.2);
  await expect(page.getByRole("status").filter({ hasText: "허리가 5cm 자랐어요" })).toBeAttached();

  await page.getByRole("navigation").getByRole("link", { name: ko.nav.me }).click();
  await expect(page).toHaveURL(/\/app\/me$/);
  await page.getByRole("link", { name: "설정" }).click();
  await expect(page).toHaveURL(/\/app\/me\/settings$/);

  // 누름: 크기 대신 불투명도 0.7. 놓으면 언어 시트가 열린다
  expect(await pressed(page, "언어 한국어")).toEqual({ scale: "1", opacity: "0.7" });

  // 시트: 올라오지 않고 fast로 나타난다
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const sheetStyle = await sheet.evaluate((el) => ({ translate: getComputedStyle(el).translate, duration: getComputedStyle(el).transitionDuration }));
  expect(["none", "0px"]).toContain(sheetStyle.translate);
  expect(seconds(sheetStyle.duration.split(",")[0]!)).toBeCloseTo(0.2);
});

test("AC-2 AC-3 탭, 설정, 목록, 달과 날 넘기기에는 모션이 없고 남긴 패턴은 토큰 값대로 움직인다(동작 줄이기 없음)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // 11월 30일에 기록하고 12월 3일에 연다. 지난달로 넘기고 그날 시트에서 다음 날로 넘길 수 있다
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  const rise = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--motion-distance-rise").trim());
  expect(rise).toBe("8px");
  await record(page, "좋아");
  await page.clock.setFixedTime(new Date("2026-12-03T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await settle(page);

  // 탭 전환과 설정 오가기: 화면 전환이 시작되지 않고 도는 애니메이션도 없다
  await watchScreenMotion(page);
  for (const [name, url] of [[ko.nav.report, /\/app\/report$/], [ko.nav.me, /\/app\/me$/]] as const) {
    await page.getByRole("navigation").getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    expect(await finiteAnimations(page)).toEqual([]);
  }
  await page.getByRole("link", { name: ko.settings.title }).click();
  await expect(page).toHaveURL(/\/app\/me\/settings$/);
  expect(await finiteAnimations(page)).toEqual([]);
  expect(await screenMotion(page)).toBe(0);

  // 목록: 한 줄씩 나타나지 않는다
  await page.goto("/ko/app/me/envelopes");
  await expect(page.locator("ol > li").first()).toBeVisible();
  expect(await finiteAnimations(page)).toEqual([]);

  // 달 넘기기와 그날 넘기기: 바로 바뀐다
  await page.goto("/ko/app/report");
  await expect(page.getByRole("article", { name: "12월의 후미" })).toBeVisible();
  await settle(page);
  await page.getByRole("button", { name: "지난달 보기" }).click();
  const month = page.getByRole("article", { name: "11월의 후미" });
  await expect(month).toBeVisible();
  expect(await finiteAnimations(page)).toEqual([]);
  await month.getByRole("button", { name: "그날 기록 보기" }).click();
  const day = page.getByRole("dialog");
  await expect(day).toBeVisible();
  await settle(page);
  await day.getByRole("button", { name: /다음 날/ }).click();
  await expect(day.getByRole("heading", { name: /^12월 1일/ })).toBeVisible();
  expect(await finiteAnimations(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(day).toBeHidden();

  // 누름: 0.97로 준다
  await page.goto("/ko/app/me/settings");
  expect(await pressed(page, "언어 한국어")).toEqual({ scale: "0.97", opacity: "1" });
});
