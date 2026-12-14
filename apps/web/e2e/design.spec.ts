import { expect, test, type Locator } from "@playwright/test";
import { ready } from "./welcome";

test("AC-1 본문은 Noto Sans KR, 숫자·라벨은 Inter Tight를 사이트에서 받아 쓴다", async ({ page }) => {
  const fontHosts = new Set<string>();
  page.on("response", (r) => {
    if (r.request().resourceType() === "font") fontHosts.add(new URL(r.url()).host);
  });
  await page.goto("/ko/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
  });
  expect(loaded.some((f) => /Noto Sans KR/i.test(f))).toBe(true);
  expect(loaded.some((f) => /Inter Tight/i.test(f))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/Noto Sans KR/i);
  // 토큰이 감싸는 next/font 변수가 실제로 붙어 있다(비면 이름만으로 잡혀 크기 맞춘 대체 글꼴이 빠진다)
  const vars = await page.evaluate(() =>
    ["--font-noto-sans-kr", "--font-inter-tight"].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()),
  );
  expect(vars.every((v) => v.length > 0)).toBe(true);
  // 글꼴은 이 사이트에서만 받는다(실행 중 Google 요청 없음)
  expect([...fontHosts]).toEqual([new URL(page.url()).host]);
});

// 이슈가 정한 색을 그대로 고정한다(토큰이 바뀌면 이 기대도 함께 바뀌어야 한다)
const PAPER = "rgb(252, 250, 246)";
const BROWN = "rgb(58, 29, 14)";
const css = (el: Locator, prop: string) => el.evaluate((node, p) => getComputedStyle(node).getPropertyValue(p), prop);

test("시각 B안 AC-2 AC-3 AC-4 종이 바탕에 갈색 면과 선, 버튼, 입력 칸, 창의 모서리는 0, 오늘이 아닌 탭 머리는 탭 이름이다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  expect(await css(page.locator("body"), "background-color")).toBe(PAPER);
  const head = page.getByRole("heading", { level: 1 }).locator("xpath=ancestor::header");
  expect(await css(head, "border-bottom-color")).toBe(BROWN);
  const nav = page.getByRole("navigation", { name: "주요 화면" });
  expect(await css(nav.getByRole("link", { name: "오늘" }), "color")).toBe(BROWN);
  // 주 버튼은 기분을 고르면 나온다
  await page.getByRole("radio", { name: "좋아" }).check();
  expect(await css(page.getByRole("button", { name: "후미에게 보내기" }), "background-color")).toBe(BROWN);
  // 버튼, 입력 칸, 창은 종이처럼 모서리가 0이다
  const radii = await page.evaluate(() =>
    [...document.querySelectorAll("button, textarea, dialog, input:not([type=radio]):not([type=checkbox])")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ radius: getComputedStyle(el).borderRadius, html: el.outerHTML.slice(0, 80) })),
  );
  expect(radii.filter((r) => r.radius !== "0px").map((r) => r.html)).toEqual([]);

  // 탭 머리는 내비의 탭 이름과 같다
  for (const tab of ["돌아보기", "후미"]) {
    await nav.getByRole("link", { name: tab, exact: true }).click();
    const h1 = page.getByRole("heading", { level: 1, name: tab });
    await expect(h1).toBeVisible();
    expect([await css(h1, "font-size"), await css(h1, "font-weight")]).toEqual(["26px", "700"]);
    expect(await css(nav.getByRole("link", { name: tab, exact: true }), "color")).toBe(BROWN);
    expect(await css(h1.locator("xpath=ancestor::header"), "border-bottom-color")).toBe(BROWN);
  }
});

// 제목이 이 폭(머리 폭의 비율) 안에서 시작하면 왼쪽에 놓인 것이다. 가운데로 모이면 넘는다
const LEFT_SHARE = 1 / 4;
// 톱니와 제목의 세로 가운데 차이가 이 안이면 같은 줄이다
const SAME_LINE_PX = 2;

// 운영처럼 주소로 바로 열 때와 내비로 옮겨 갈 때 모두, CSS 파일이 실리는 순서와 상관없이 머리는 한 줄이다
test("탭 머리는 제목이 왼쪽, 톱니가 같은 줄 오른쪽이다", async ({ page }) => {
  const row = async (tab: string, hasGear: boolean) => {
    const h1 = page.getByRole("heading", { level: 1, name: tab });
    await expect(h1).toBeVisible();
    const head = h1.locator("xpath=ancestor::header");
    const [headBox, titleBox] = await Promise.all([head.boundingBox(), h1.boundingBox()]);
    // 제목은 머리의 왼쪽 절반에서 시작한다(가운데로 모이지 않는다)
    expect(titleBox!.x - headBox!.x, `${tab} 제목 왼쪽`).toBeLessThan(headBox!.width * LEFT_SHARE);
    if (!hasGear) return;
    const gearBox = await head.getByRole("link", { name: "설정" }).boundingBox();
    // 톱니는 제목 오른쪽, 같은 줄(세로 가운데가 맞는다)이다
    expect(gearBox!.x, `${tab} 톱니 오른쪽`).toBeGreaterThan(titleBox!.x + titleBox!.width);
    expect(Math.abs(gearBox!.y + gearBox!.height / 2 - (titleBox!.y + titleBox!.height / 2)), `${tab} 같은 줄`).toBeLessThanOrEqual(SAME_LINE_PX);
  };
  for (const [path, tab, gear] of [["/ko/app/me", "후미", true], ["/ko/app/report", "돌아보기", false]] as const) {
    await page.goto(path);
    await row(tab, gear);
  }
  await page.goto("/ko/app");
  await ready(page);
  const nav = page.getByRole("navigation", { name: "주요 화면" });
  for (const [tab, gear] of [["후미", true], ["돌아보기", false]] as const) {
    await nav.getByRole("link", { name: tab, exact: true }).click();
    await row(tab, gear);
  }
});

// 화면 끝에서는 다른 앱처럼 고무줄처럼 튕긴다
test("화면 끝에서 고무줄처럼 튕긴다", async ({ page }) => {
  for (const path of ["/ko/app", "/ko/app/report", "/ko/app/me"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY), path).not.toBe("none");
  }
});

// 하단 내비는 휴대폰 브라우저에서도 스크롤해도 비키지 않고 화면 아래 그 자리에 있다
test("아래로 읽어 내려가도 내비는 화면 아래 그 자리에 있다", async ({ page }) => {
  await page.goto("/ko/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // 오늘 화면이 짧은 기기에서도 스크롤할 거리를 만든다
  await page.addStyleTag({ content: "body { min-height: 300vh; }" });
  const nav = page.getByRole("navigation", { name: "주요 화면" });
  const bottomGap = () => nav.evaluate((el) => Math.round(window.innerHeight - el.getBoundingClientRect().bottom));
  const before = await bottomGap();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("touchstart"));
    window.dispatchEvent(new Event("touchmove"));
    window.scrollTo(0, 700);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(await bottomGap()).toBe(before);
  await expect(nav.getByRole("link", { name: "오늘" })).toBeInViewport();
});

test("모서리 AC-2 AC-3 세 탭의 테두리 있는 상자는 모두 모서리 0이고 둥근 것은 후미의 말풍선뿐이다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T13:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("radio", { name: "최고야" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("button", { name: /후미의 답장이 왔어요/ })).toBeVisible();
  const rounded = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const framed = (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none") || (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.backgroundColor !== "rgba(0, 0, 0, 0)";
          return r.width > 40 && r.height > 24 && framed && parseFloat(s.borderTopLeftRadius) > 0;
        })
        .map((el) => `${el.tagName} ${getComputedStyle(el).borderTopLeftRadius} ${(el.textContent ?? "").trim().slice(0, 20)}`),
    );
  // 오늘: 말풍선만 18로 둥글다
  const today = await rounded();
  expect(today.filter((t) => !t.startsWith("P 18px"))).toEqual([]);
  expect(today.some((t) => t.startsWith("P 18px"))).toBe(true);
  // 창(답장 시트)도 각지다
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: /의 답장$/ });
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("0px");
  expect((await rounded()).filter((t) => !t.startsWith("P 18px"))).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  for (const tab of ["돌아보기", "후미"]) {
    await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: tab })).toBeVisible();
    // 돌아보기는 오늘을 골라 고른 날 카드를 띄운 채로 본다
    if (tab === "돌아보기") {
      await page.getByRole("article", { name: /월의 후미$/ }).getByRole("button", { name: /, 최고야$/ }).click();
      await expect(page.getByText("그날 기록 보기")).toBeVisible();
    }
    // 후미 탭은 후미네 마당이라 무대에 후미의 말풍선(18)이 있다. 말풍선은 마당을 읽은 뒤에 뜨므로 기다렸다 잰다
    if (tab === "후미") await expect(page.getByRole("region", { name: "후미네 마당 무대" }).locator("p")).toBeVisible();
    const found = await rounded();
    const bubble = (t: string) => tab === "후미" && t.startsWith("P 18px");
    expect(found.filter((t) => !bubble(t)), tab).toEqual([]);
    if (tab === "후미") expect(found.some(bubble), tab).toBe(true);
  }
});
