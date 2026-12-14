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

test("월간 카드 AC-1 AC-3 AC-4 쪽지 없이 담장 달력과 후미의 한 줄로 두 비율 카드가 그려지고 넘치지 않으며, 시트에 axe 위반이 없다", async ({ page }) => {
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
  // 간직한 쪽지가 있어도 카드에 쪽지를 넣지 않으니 장수 안내와 한 줄 기록 스위치가 없다
  await expect(sheet.getByRole("img", { name: /카드 미리보기$/ })).toBeVisible();
  await expect(sheet.getByText(/간직한 쪽지/)).toHaveCount(0);
  await expect(sheet.getByRole("switch")).toHaveCount(0);
  const preview = sheet.getByRole("img", { name: /카드 미리보기$/ });
  await expect(preview).toHaveAttribute("data-ratio", "story");
  await expect(preview).toHaveAttribute("data-fits", "true");
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("radio", { name: "피드 3:4" }).check();
  await expect(preview).toHaveAttribute("data-ratio", "feed");
  await expect(preview).toHaveAttribute("data-fits", "true");
  const size = await preview.evaluate((img: HTMLImageElement) => new Promise<number[]>((r) => (img.complete && img.naturalWidth ? r([img.naturalWidth, img.naturalHeight]) : (img.onload = () => r([img.naturalWidth, img.naturalHeight])))));
  expect(size).toEqual([1080, 1440]);
  await expect(sheet.getByRole("link", { name: "이미지 저장" })).toHaveAttribute("download", /^fumineko-\d{4}-\d{2}\.png$/);
});

test.describe("맡긴 편지가 없는 달", () => {
  // 후미는 11월 30일에 왔고 그날 편지를 맡겼다. 12월 3일에 열면 12월은 빈 달이다. 두 달 모두 5주라 달력 높이가 같다
  const rows = async (page: Page, name: string) => {
    const month = page.getByRole("article", { name: `${name}의 후미` });
    await expect(month).toBeVisible();
    await settle(page);
    const box = async (l: ReturnType<Page["locator"]>) => {
      const b = await l.boundingBox();
      return { y: Math.round(b!.y), h: Math.round(b!.height) };
    };
    return {
      head: await box(month.getByRole("heading", { level: 2 })),
      summary: await box(month.locator('[data-mark="summary"]')),
      calendar: await box(month.getByRole("list", { name: `${name} 달력` })),
      legend: await box(month.locator('[data-mark="legend"]')),
      // 쪽지 카드는 위끝과 머리표, 아랫줄 높이를 본다. 본문은 그날 쪽지 길이에 따라 줄 수가 달라진다
      card: (await box(month.locator('[aria-live="polite"]'))).y,
      cardEyebrow: (await box(month.getByText(/^NOTE /))).h,
      cardFoot: (await box(month.getByText("후미가", { exact: true }).locator("xpath=.."))).h,
    };
  };

  test("AC-2 AC-3 AC-4 AC-5 편지가 있는 달과 없는 달의 줄 위치와 높이가 같고, 빈 달은 공유가 막히고 후미의 말이 온다", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
    await page.goto("/ko/app");
    await ready(page);
    await recordToday(page, "좋아");
    await page.clock.setFixedTime(new Date("2026-12-03T12:00:00+09:00"));
    await page.goto("/ko/app/report");
    const dec = await rows(page, "12월");
    const month = page.getByRole("article", { name: "12월의 후미" });
    await expect(month.getByText("아직 맡긴 편지가 없어요.")).toBeVisible();
    await expect(month.getByRole("button", { name: "카드로 공유" })).toHaveAttribute("aria-disabled", "true");
    await expect(month.getByText("NOTE 12월")).toBeVisible();
    await expect(month.getByText("12월에도 봉투가 오면 잘 간직할게.")).toBeVisible();
    await expect(month.locator('[data-mark="legend"]')).toBeEmpty();
    await page.screenshot({ path: test.info().outputPath("empty-month.png"), fullPage: true });

    await month.getByRole("button", { name: "지난달 보기" }).click();
    const nov = await rows(page, "11월");
    await page.screenshot({ path: test.info().outputPath("letter-month.png"), fullPage: true });
    expect(dec).toEqual(nov);

    // 오늘 봉투 보내기는 오늘 화면으로 간다
    await page.getByRole("article", { name: "11월의 후미" }).getByRole("button", { name: "다음 달 보기" }).click();
    await expect(page.getByRole("article", { name: "12월의 후미" })).toBeVisible();
    await page.getByRole("link", { name: "오늘 봉투 보내기" }).click();
    await expect(page).toHaveURL(/\/ko\/app$/);
  });

  test("달 넘기기 버튼은 누른 뒤에 초점 테두리가 남지 않는다", async ({ page }) => {
    await page.goto("/ko/app/report");
    const month = page.getByRole("article", { name: /월의 후미$/ });
    await expect(month).toBeVisible();
    const next = month.getByRole("button", { name: "다음 달 보기" });
    // 막힌 버튼(aria-disabled)도 마우스로 누를 수 있다. Playwright는 막힌 것으로 보고 기다리므로 강제로 누른다
    await next.click({ force: true });
    expect(await next.evaluate((el) => [el.matches(":focus-visible"), getComputedStyle(el).outlineStyle])).toEqual([false, "none"]);
    // 키보드 초점에는 테두리가 보인다
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    expect(await next.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
  });
});

test.describe("카드에 옮기는 숨긴 그림", () => {
  // 동작 줄이기를 끈 사람에게서만 드러난다. 표정이 나타나는 애니메이션 도중에 그리면 눈이 투명도 0으로 잡혀 빠진다
  test.use({ reducedMotion: "no-preference" });
  /** 시트 안에 카드용으로 숨겨 그린(1px) 그림에서 도는 애니메이션 수 */
  const hiddenAnimations = (page: Page) =>
    page.getByRole("dialog").evaluate((dialog) =>
      [...dialog.querySelectorAll('div[aria-hidden="true"]')]
        .filter((box) => box.getBoundingClientRect().width <= 1)
        .flatMap((box) => [...box.querySelectorAll("*")].flatMap((el) => el.getAnimations()))
        .map((a) => (a as CSSAnimation).animationName ?? "animation"),
    );

  test("엽서와 월간 카드에 옮기는 후미 얼굴과 무대는 움직이지 않는 그림이라 눈이 빠지지 않는다", async ({ page }) => {
    await page.goto("/ko/app");
    await ready(page);
    await recordToday(page, "좋아", { read: false });
    await page.getByRole("button", { name: /답장이 왔어요/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "친구에게 건네기" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /미리보기$/ })).toBeVisible();
    expect(await hiddenAnimations(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await nav(page).getByRole("link", { name: "돌아보기" }).click();
    await monthly(page).getByRole("button", { name: "카드로 공유" }).click();
    await expect(page.getByRole("dialog").getByRole("img", { name: /카드 미리보기$/ })).toBeVisible();
    expect(await hiddenAnimations(page)).toEqual([]);
  });
});

test("달력 밀기 AC-2 AC-3 담장 달력을 손가락으로 오른쪽으로 밀면 지난 달, 왼쪽으로 밀면 다음 달이고, 막힌 달에서는 그대로이며 옆으로 미는 동안 세로 스크롤은 잠기고 세로로 밀면 스크롤된다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "손가락 밀기는 터치 기기(mobile 프로젝트)에서 본다");
  // 11월 30일에 왔고 12월 3일에 연다. 11월과 12월 사이만 넘길 수 있다
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "좋아");
  await page.clock.setFixedTime(new Date("2026-12-03T12:00:00+09:00"));
  await page.goto("/ko/app/report");
  const cdp = await page.context().newCDPSession(page);
  /** 달력 가운데에서 손가락 하나로 (dx, dy)만큼 민다 */
  const drag = async (dx: number, dy: number) => {
    const box = (await monthly(page).getByRole("list", { name: /월 달력$/ }).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const at = (t: number) => [{ x: x + dx * t, y: y + dy * t, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (const t of [0.25, 0.5, 0.75, 1]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(t) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await expect(page.getByRole("article", { name: "12월의 후미" })).toBeVisible();
  await drag(120, 0);
  await expect(page.getByRole("article", { name: "11월의 후미" })).toBeVisible();
  // 밀고 뗀 자리의 칸은 눌리지 않는다(고른 날이 그대로 11월 30일)
  await expect(monthly(page).getByRole("button", { name: /11월 30일 .*좋아$/ })).toHaveAttribute("aria-pressed", "true");
  // 후미가 오기 전 달로는 넘어가지 않는다
  await drag(120, 0);
  await expect(page.getByRole("article", { name: "11월의 후미" })).toBeVisible();
  await drag(-120, 0);
  await expect(page.getByRole("article", { name: "12월의 후미" })).toBeVisible();
  // 이번 달 뒤로는 넘어가지 않는다
  await drag(-120, 0);
  await expect(page.getByRole("article", { name: "12월의 후미" })).toBeVisible();
  // 비스듬히 옆으로 밀면 달이 넘어가고 그동안 화면은 위아래로 움직이지 않는다
  await page.evaluate(() => scrollTo(0, 0));
  await drag(120, -60);
  await expect(page.getByRole("article", { name: "11월의 후미" })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // 세로로 밀면 달은 그대로이고 화면이 스크롤된다
  const before = await page.evaluate(() => scrollY);
  await drag(10, -200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
  await expect(page.getByRole("article", { name: "11월의 후미" })).toBeVisible();
});

test("AC-1 AC-2 AC-3 AC-4 담장 달력의 오늘 숫자 아래에 끝이 둥글고 살짝 기운 짧은 갈색 막대가 있고 우표 줄은 그대로다", async ({ page }) => {
  // 오늘 줄에 다른 우표(오지 않은 날의 빈 틀)가 있어야 줄 맞춤을 잴 수 있다. 토요일이면 오늘 줄에 오늘 우표만 남으므로 수요일로 둔다
  await page.clock.setFixedTime(new Date("2026-11-25T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await recordToday(page, "좋아", { read: false });
  await nav(page).getByRole("link", { name: "돌아보기" }).click();
  const today = monthly(page).locator("[aria-pressed='true']");
  await expect(today).toHaveCount(1);
  const look = await today.evaluate((el) => {
    const day = el.querySelector("[data-tone='today']")!;
    const stamp = el.querySelector("[data-stamp]")!;
    const bar = getComputedStyle(day, "::after");
    return {
      weight: getComputedStyle(day).fontWeight,
      color: getComputedStyle(day).color,
      bar: { width: bar.width, height: Math.round(parseFloat(bar.height) * 10) / 10, background: bar.backgroundColor, radius: bar.borderTopLeftRadius, tilted: bar.transform !== "none" },
      shadow: getComputedStyle(stamp).boxShadow,
    };
  });
  const tokens = await page.evaluate(() => {
    const read = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    return { ink: read("--color-ink"), brown: read("--color-brown") };
  });
  // 오늘 막대: 16×2.8, 3도 기운다(DayStamp.module.css)
  const BAR = { width: 16, height: 2.8, tilt: 3 };
  expect(look).toEqual({
    weight: "700",
    color: tokens.ink,
    bar: { width: `${BAR.width}px`, height: BAR.height, background: tokens.brown, radius: "99px", tilted: true },
    shadow: "none",
  });
  // 막대는 숫자 가운데 아래에 있고 우표와 겹치지 않는다
  const place = await today.evaluate((el, BAR) => {
    const day = el.querySelector("[data-tone='today']")!;
    const r = day.getBoundingClientRect();
    const bar = getComputedStyle(day, "::after");
    const left = r.left + parseFloat(bar.left) + parseFloat(bar.marginLeft);
    const top = r.top + parseFloat(bar.top);
    const stampTop = el.querySelector("[data-stamp]")!.getBoundingClientRect().top;
    // 기운 막대는 끝이 세로로 폭 × sin(기울기) / 2 만큼 더 내려온다
    const tiltDrop = (BAR.width * Math.sin((BAR.tilt * Math.PI) / 180)) / 2;
    return { offCenter: Math.abs(left + BAR.width / 2 - (r.left + r.width / 2)), gapBelow: stampTop - (top + BAR.height + tiltDrop) };
  }, BAR);
  expect(place.offCenter).toBeLessThanOrEqual(0.5);
  expect(place.gapBelow).toBeGreaterThanOrEqual(1);
  // 오늘이 아닌 칸에는 막대가 없다
  const others = await monthly(page)
    .locator("[data-tone='past'], [data-tone='faint']")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el, "::after").content));
  expect(others.length).toBeGreaterThan(0);
  expect(others.every((c) => c === "none" || c === "normal")).toBe(true);
  // 막대가 생겨도 오늘이 있는 줄의 우표 윗변은 같다
  const todayTop = await today.locator("[data-stamp]").evaluate((el) => el.getBoundingClientRect().top);
  const row = await monthly(page)
    .locator("[data-stamp]")
    .evaluateAll(
      (els, top) => els.map((el) => el.getBoundingClientRect().top - top).filter((d) => Math.abs(d) < 20).map(Math.abs),
      todayTop,
    );
  expect(row.length).toBeGreaterThan(1);
  expect(Math.max(...row)).toBeLessThanOrEqual(0.5);
});