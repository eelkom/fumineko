import { expect, test } from "@playwright/test";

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
