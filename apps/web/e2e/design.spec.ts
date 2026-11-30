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
