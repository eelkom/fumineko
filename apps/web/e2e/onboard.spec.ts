import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { settle } from "./welcome";

test("AC-1 첫 방문은 환영 장 없이 오늘 화면이고, 후미가 말풍선으로 인사하며 선물 우표 한 장(5cm)이 있다", async ({ page }) => {
  await page.goto("/ko/app");
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  const bubble = stage.locator("p", { hasText: /와 줘서 반가워, 나는 후미야\.\s*기분 우표를 보내 주면, 꼭 답장할게\./ });
  await expect(bubble).toBeVisible();
  // 말풍선은 무대 하늘 안, 후미 머리 높이에 뜬다. 위치 계산이 깨지면 무대 아래 글 위로 떨어진다
  // 머리는 무대 아래 끝에서 100px쯤 위라, 아래 끝과 60px 넘게 떨어져 있으면 땅이나 무대 밖이 아니다
  const MIN_GAP_ABOVE_STAGE_BOTTOM = 60;
  const bubbleBox = await bubble.boundingBox();
  const stageBox = await stage.boundingBox();
  if (!bubbleBox || !stageBox) throw new Error("말풍선이나 무대가 화면에 없다");
  expect(bubbleBox.y).toBeGreaterThanOrEqual(stageBox.y);
  expect(bubbleBox.y + bubbleBox.height).toBeLessThan(stageBox.y + stageBox.height - MIN_GAP_ABOVE_STAGE_BOTTOM);
  await expect(stage.getByText("허리 5cm")).toBeVisible();
  await expect(page.getByRole("button", { name: "시작하기" })).toHaveCount(0);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("AC-1 AC-2 첫 답장 시트의 서명은 후미이고 이름 칸이 없으며, 후미 탭에도 이름 짓기가 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await expect(sheet.getByText("후미", { exact: true })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /이름/ })).toHaveCount(0);
  await expect(sheet.getByRole("textbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "후미", exact: true }).click();
  // 후미 탭은 후미네 마당이고 화면 제목(level 1)이 "후미"다
  await expect(page.getByRole("heading", { level: 1, name: "후미", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /이름/ })).toHaveCount(0);
});

for (const [lang, greeting] of [
  ["ko", /와 줘서 반가워, 나는 후미야\.\s*기분 우표를 보내 주면, 꼭 답장할게\./],
  ["en", /So glad you're here\. I'm Fumi\.\s*Send me a mood stamp, and I'll write you back\./],
  ["ja", /来てくれてうれしいな。ぼく、ふみだよ。\s*気分の切手を送ってくれたら、きっとお返事書くね。/],
] as const) {
  // 375는 흔한 폰, 320은 가장 좁은 폰이다. ja·en 첫 인사는 머리 위 하늘보다 길어 아래로 자라는 경우라,
  // 무대 위끝 검사가 "무대 위로 넘지 않는다"를 본다
  for (const width of [375, 320]) {
    test(`AC-2 ${lang} ${width}px에서 첫 인사 말풍선이 무대 밖으로 넘치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(`/${lang}/app`);
      const bubble = page.locator("section").first().locator("p", { hasText: greeting });
      await expect(bubble).toBeVisible();
      // 말풍선을 품은 무대 그림 상자(.print)와 비교한다
      const stage = bubble.locator("xpath=ancestor::div[contains(@class, 'print')][1]");
      const [b, s] = await Promise.all([bubble.boundingBox(), stage.boundingBox()]);
      if (!b || !s) throw new Error("말풍선이나 무대 상자를 찾지 못했다");
      expect(b.x).toBeGreaterThanOrEqual(s.x);
      expect(b.y).toBeGreaterThanOrEqual(s.y);
      expect(b.x + b.width).toBeLessThanOrEqual(s.x + s.width);
      expect(b.y + b.height).toBeLessThanOrEqual(s.y + s.height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

// 말풍선은 하늘 위에 얹히므로, 해 자리(무대 왼쪽에서 45.5까지)와 그 둘레 12에 닿으면 해를 가린다
for (const width of [375, 620]) {
  test(`AC-3 ${width}px에서 첫 인사 말풍선 왼쪽 끝이 무대 왼쪽에서 57 이상 떨어져 해가 온전히 보인다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.clock.setFixedTime(new Date("2026-12-10T13:00:00+09:00"));
    await page.goto("/ko/app");
    const bubble = page.locator("section").first().locator("p", { hasText: /와 줘서 반가워/ });
    await expect(bubble).toBeVisible();
    const stage = bubble.locator("xpath=ancestor::div[contains(@class, 'print')][1]");
    const sun = stage.locator('[data-sky-item="sun"]');
    await expect(sun).toBeVisible();
    const [b, s, sunBox] = await Promise.all([bubble.boundingBox(), stage.boundingBox(), sun.boundingBox()]);
    if (!b || !s || !sunBox) throw new Error("말풍선, 무대, 해를 찾지 못했다");
    expect(b.x - s.x).toBeGreaterThanOrEqual(57);
    expect(b.x - (sunBox.x + sunBox.width)).toBeGreaterThanOrEqual(12);
  });
}

test("AC-3 무대 폭이 330보다 좁은 폰에서는 해와 달을 숨기고 말풍선이 무대 안에 든다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.clock.setFixedTime(new Date("2026-12-10T13:00:00+09:00"));
  await page.goto("/ko/app");
  const bubble = page.locator("section").first().locator("p", { hasText: /와 줘서 반가워/ });
  await expect(bubble).toBeVisible();
  await expect(page.locator('[data-sky-item="sun"]').first()).toBeHidden();
});
