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

test("시각 B안 AC-2 AC-3 AC-4 종이 바탕에 갈색 면과 선, 각진 틀, 오늘이 아닌 탭 머리는 탭 이름이다", async ({ page }) => {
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
  // 화면 틀(버튼, 입력 칸, 창)은 모서리가 0이다. 둥근 것은 무대 그림 안의 말풍선과 점뿐이다
  const rounded = await page.evaluate(() =>
    [...document.querySelectorAll("button, textarea, dialog, input:not([type=radio]):not([type=checkbox])")]
      .filter((el) => el.getClientRects().length > 0)
      .filter((el) => getComputedStyle(el).borderRadius !== "0px")
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(rounded).toEqual([]);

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

// 휴대폰 브라우저에서는 아래로 읽는 동안 내비가 비키고, 위로 올리면 돌아온다(움직임 줄이기라 바로 바뀐다).
// 마우스로 쓰는 데스크톱 브라우저에서는 늘 그 자리에 있다
test("휴대폰 브라우저에서 아래로 읽으면 내비가 비키고 위로 올리면 돌아온다", async ({ page }) => {
  await page.goto("/ko/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // 오늘 화면이 짧은 기기에서도 스크롤할 거리를 만든다
  await page.addStyleTag({ content: "body { min-height: 300vh; }" });
  const nav = page.getByRole("navigation", { name: "주요 화면" });
  const below = () => nav.evaluate((el) => el.getBoundingClientRect().top >= window.innerHeight - 1);
  const phone = await page.evaluate(() => matchMedia("(display-mode: browser) and (pointer: coarse)").matches);
  // 손가락으로 미는 스크롤만 내비를 움직인다. 앱이 스스로 옮긴 스크롤로는 숨지 않는다
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(nav).not.toHaveAttribute("data-reading-down");
  await page.evaluate(() => window.scrollTo(0, 0));
  const swipe = (y: number) =>
    page.evaluate((to) => {
      window.dispatchEvent(new Event("touchstart"));
      window.dispatchEvent(new Event("touchmove"));
      window.scrollTo(0, to);
    }, y);
  await swipe(400);
  await expect(nav).toHaveAttribute("data-reading-down", "true");
  if (!phone) {
    expect(await below()).toBe(false);
    return;
  }
  await expect.poll(below).toBe(true);
  expect(await nav.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // 움직임 줄이기에서는 전역 규칙이 전환을 거의 0으로 줄인다
  expect(await nav.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001);
  await swipe(300);
  await expect(nav).not.toHaveAttribute("data-reading-down");
  await expect.poll(below).toBe(false);
  // 숨은 내비에 키보드로 가면 보인다
  await swipe(700);
  await expect(nav).toHaveAttribute("data-reading-down", "true");
  await nav.getByRole("link", { name: "오늘" }).focus();
  await expect.poll(below).toBe(false);
});
