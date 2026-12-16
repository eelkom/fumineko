import { expect, test } from "@playwright/test";
import { installAppBridge } from "./figma/appBridge";
import { ready, settle } from "./welcome";

// 앱용 정적 빌드에서만 돈다(`e2e:app`). 결제 화면은 앱에만 있다
test.skip(process.env.E2E_BUILD !== "app", "앱 빌드에서만 본다");

for (const trial of [true, false]) {
  for (const [lang, open] of [["ko", "7일 무료로 해 보기"], ["en", "Try 7 days free"], ["ja", "7日間無料でためす"]] as const) {
    test(`결제 칸 높이 AC-1 연간과 월간을 번갈아 골라도 칸, 버튼, 링크의 자리가 그대로다(${lang}, 체험 ${trial ? "있음" : "없음"})`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await installAppBridge(page, { trial });
      await page.goto(`/${lang}/app/me/`);
      await ready(page);
      await page.getByRole("button", { name: open }).click();
      const plans = page.getByRole("radio");
      const panel = page.getByRole("region").filter({ has: plans });
      await expect(plans).toHaveCount(2);
      await settle(page);
      const boxes = () => panel.evaluate((el) => [el, ...el.querySelectorAll("button, a")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.height].map(Math.round); }));
      const yearly = await boxes();
      await plans.nth(1).click();
      await expect(plans.nth(1)).toBeChecked();
      expect(await boxes()).toEqual(yearly);
      await plans.nth(0).click();
      expect(await boxes()).toEqual(yearly);
    });
  }
}

const OPEN = { ko: "7일 무료로 해 보기", en: "Try 7 days free", ja: "7日間無料でためす" } as const;

for (const lang of ["ko", "en", "ja"] as const) {
  test(`이슈 613 AC-2 상품을 기다리는 동안의 결제 칸 높이가 체험 안내가 온 뒤와 같다(${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await installAppBridge(page);
    // 검사가 풀어 줄 때까지 스토어가 상품을 주지 않는다
    await page.addInitScript(() => {
      const w = window as unknown as { Capacitor: { nativePromise: (plugin: string, method: string) => Promise<unknown> }; giveProducts: () => void };
      const answer = w.Capacitor.nativePromise;
      const held = new Promise<void>((resolve) => { w.giveProducts = resolve; });
      w.Capacitor.nativePromise = async (plugin, method) => {
        if (method === "products") await held;
        return answer(plugin, method);
      };
    });
    await page.goto(`/${lang}/app/me/`);
    await ready(page);
    await page.getByRole("button", { name: OPEN[lang] }).click();
    const panel = page.locator("dialog[open] section").filter({ has: page.locator("[role='status'], [role='radiogroup']") });
    await expect(panel.getByRole("status")).toBeVisible();
    await settle(page);
    const height = () => panel.evaluate((el) => el.getBoundingClientRect().height);
    const waiting = await height();
    await page.evaluate(() => (window as unknown as { giveProducts: () => void }).giveProducts());
    await expect(panel.getByRole("radio")).toHaveCount(2);
    expect(Math.abs((await height()) - waiting)).toBeLessThan(1);
  });
}

for (const [lang, sign] of [["ko", "후미네"], ["en", "Fumi's"], ["ja", "ふみの家"]] as const) {
  test(`AC-1 대표 그림의 간판이 고른 언어이고 간판 안에 든다(${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await installAppBridge(page);
    await page.goto(`/${lang}/app/me/`);
    await ready(page);
    await page.getByRole("button", { name: OPEN[lang] }).click();
    await settle(page);
    await page.evaluate(() => document.fonts.ready);
    const hero = page.locator("dialog [data-art='hero']");
    await expect(hero.locator("text")).toHaveText([sign]);
    // 간판 안쪽은 그림 327 폭에서 13.6~38 자리다
    const [left, right] = await hero.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const text = el.querySelector("text")!.getBoundingClientRect();
      const scale = 327 / box.width;
      return [(text.left - box.left) * scale, (text.right - box.left) * scale];
    });
    expect(left).toBeGreaterThanOrEqual(13.6);
    expect(right).toBeLessThanOrEqual(38);
  });
}

for (const [width, fills] of [[430, true], [440, true], [519, true], [520, false]] as const) {
  test(`AC-2 폭 ${width}에서 결제 화면과 아래 내비가 ${fills ? "화면을 가득 채운다" : "한 단 420이다"}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 932 });
    await installAppBridge(page);
    await page.goto("/en/app/me/");
    await ready(page);
    const want = fills ? width : 420;
    const widthOf = (selector: string) => page.locator(selector).first().evaluate((el) => Math.round(el.getBoundingClientRect().width));
    expect(await widthOf("main")).toBe(want);
    expect(await widthOf("nav")).toBe(want);
    await page.getByRole("button", { name: OPEN.en }).click();
    await settle(page);
    expect(await widthOf("dialog[open]")).toBe(want);
  });
}

for (const lang of ["ko", "en", "ja"] as const) {
  for (const width of [320, 375, 390, 440]) {
    test(`AC-4 연간과 월간 칸이 같은 크기이고 체험 딱지가 칸 안에 들며, 375부터는 한 줄이다(${lang}, 폭 ${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await installAppBridge(page);
      await page.goto(`/${lang}/app/me/`);
      await ready(page);
      await page.getByRole("button", { name: OPEN[lang] }).click();
      await settle(page);
      await page.evaluate(() => document.fonts.ready);
      const plans = page.getByRole("radio");
      await expect(plans).toHaveCount(2);
      const [yearly, monthly] = await plans.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      const badge = (await page.locator("[data-badge]").boundingBox())!;
      if (width >= 375) expect(badge.height).toBeLessThanOrEqual(18);
      expect(yearly!.width).toBeCloseTo(monthly!.width, 1);
      expect(badge.x + badge.width).toBeLessThanOrEqual(yearly!.right - 4);
    });
  }
}
