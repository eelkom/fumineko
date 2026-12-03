import { messages } from "@fumineko/i18n";
import { expect, test, type Page } from "@playwright/test";
import { ready } from "./welcome";

// 디자인 기준 9절 모션 패턴. 동작 줄이기에서는 자리를 옮기지 않고 불투명도만 바뀌며, 상태 변화 글은 남는다
const ko = messages.ko;
const seconds = (value: string) => (value.endsWith("ms") ? parseFloat(value) / 1000 : parseFloat(value));

const record = async (page: Page, mood: string) => {
  await page.getByRole("radio", { name: mood }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
};

/** 다음 화면 전환에서 도는 ::view-transition 애니메이션의 이름과 시간(초)을 모은다 */
const watchScreenMotion = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { screenMotion: [string, string, number][] };
    w.screenMotion = [];
    const start = Document.prototype.startViewTransition.bind(document);
    document.startViewTransition = ((arg: Parameters<Document["startViewTransition"]>[0]) => {
      const vt = start(arg);
      void vt.ready.then(() => {
        for (const a of document.getAnimations()) {
          const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement ?? "";
          if (a instanceof CSSAnimation && pseudo.startsWith("::view-transition-")) w.screenMotion.push([pseudo, a.animationName, Number(a.effect?.getTiming().duration) / 1000]);
        }
      });
      return vt;
    }) as Document["startViewTransition"];
  });
const screenMotion = (page: Page) => page.evaluate(() => (window as unknown as { screenMotion: [string, string, number][] }).screenMotion);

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
    return ["--motion-distance-rise", "--motion-distance-slide", "--motion-press-scale", "--motion-press-stamp"].map((v) => s.getPropertyValue(v).trim());
  });
  expect(vars).toEqual(["0px", "0px", "1", "1"]);

  // 마디 자람: 길이는 바로 마지막 모습, 오늘 변화 문장은 fast로 나타나고 화면 읽기 알림도 남는다
  await record(page, "좋아");
  await expect(page.getByText("허리 10cm")).toBeVisible();
  // 첫 기록은 작은 목표(연필)를 넘는다
  const change = page.getByText(ko.today.change.milestone.replace("{name}", ko.milestone.pencil), { exact: true });
  await expect(change).toBeVisible();
  expect(seconds(await change.evaluate((el) => getComputedStyle(el).animationDuration))).toBeCloseTo(0.2);
  await expect(page.getByRole("status").filter({ hasText: "허리가 5cm 자랐어요" })).toBeAttached();

  // 탭 전환: 이동 없이 fast로 흐려지고 나타난다
  await watchScreenMotion(page);
  await page.getByRole("navigation").getByRole("link", { name: ko.nav.me }).click();
  await expect(page).toHaveURL(/\/app\/me$/);
  await expect.poll(() => screenMotion(page)).not.toEqual([]);
  for (const [, , s] of await screenMotion(page)) expect(s).toBeCloseTo(0.2);

  // 누름: 크기 대신 불투명도 0.7. 놓으면 시트가 열린다
  expect(await pressed(page, "이름 지어 주기")).toEqual({ scale: "1", opacity: "0.7" });

  // 시트: 올라오지 않고 fast로 나타난다
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const sheetStyle = await sheet.evaluate((el) => ({ translate: getComputedStyle(el).translate, duration: getComputedStyle(el).transitionDuration }));
  expect(["none", "0px"]).toContain(sheetStyle.translate);
  expect(seconds(sheetStyle.duration.split(",")[0]!)).toBeCloseTo(0.2);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // 설정 밀기: 이동 없이 fast
  await watchScreenMotion(page);
  await page.getByRole("link", { name: ko.settings.title }).click();
  await expect(page).toHaveURL(/\/app\/me\/settings$/);
  await expect.poll(() => screenMotion(page)).not.toEqual([]);
  for (const [, , s] of await screenMotion(page)) expect(s).toBeCloseTo(0.2);

  // 목록: 늦춤 없이 한꺼번에 불투명도만
  await page.goto("/ko/app/me/envelopes");
  const row = page.locator("ol > li").first();
  await expect(row).toBeVisible();
  const rowStyle = await row.evaluate((el) => ({ delay: getComputedStyle(el).animationDelay, duration: getComputedStyle(el).animationDuration }));
  expect(seconds(rowStyle.delay)).toBe(0);
  expect(seconds(rowStyle.duration)).toBeCloseTo(0.2);
});

test("패턴은 토큰 값대로 움직인다(동작 줄이기 없음)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/ko/app");
  await ready(page);
  const rise = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--motion-distance-rise").trim());
  expect(rise).toBe("8px");

  // 탭 전환: 나감 fast, 들어옴 base
  await watchScreenMotion(page);
  await page.getByRole("navigation").getByRole("link", { name: ko.nav.me }).click();
  await expect(page).toHaveURL(/\/app\/me$/);
  await expect.poll(async () => (await screenMotion(page)).map(([, name, s]) => `${name} ${s}`)).toEqual(expect.arrayContaining(["screen-out 0.2", "screen-in 0.28"]));

  // 누름: 0.97로 준다
  expect(await pressed(page, "이름 지어 주기")).toEqual({ scale: "0.97", opacity: "1" });
});
