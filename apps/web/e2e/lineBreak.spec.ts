import { messages } from "@fumineko/i18n/node";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

const WIDTHS = [320, 375, 440];

/** 글 상자의 줄마다의 글과, 가장 긴 줄 옆에 남은 빈자리(px) */
const measure = (box: Locator) =>
  box.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode() as Text;
    while (!node.data.trim()) node = walker.nextNode() as Text;
    const lines: { top: number; left: number; right: number; text: string }[] = [];
    for (let i = 0; i < node.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (!r || !node.data[i]!.trim()) {
        if (lines.length) lines.at(-1)!.text += " ";
        continue;
      }
      const last = lines.at(-1);
      if (last && Math.abs(last.top - r.top) < 4) {
        last.text += node.data[i];
        last.right = r.right;
      } else lines.push({ top: r.top, left: r.left, right: r.right, text: node.data[i]! });
    }
    const s = getComputedStyle(el);
    const inner = el.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 2 * parseFloat(s.borderLeftWidth);
    return { width: s.width, lines: lines.map((l) => l.text.trim()), slack: Math.round(inner - Math.max(...lines.map((l) => l.right - l.left))) };
  });

/** 처음 온 날의 첫 인사(오늘). 두 문장이라 어느 폭에서나 여러 줄이다 */
async function todayBubble(page: Page, lang: string) {
  await page.goto(`/${lang}/app`);
  await ready(page);
  return page.locator("section").first().locator("p:has(> svg)").first();
}
/** 마당의 후미를 누르면 하는 대답. 이날(12월 10일) 소식은 한국어에서 가장 긴 문장이다 */
async function yardBubble(page: Page, lang: string) {
  await page.goto(`/${lang}/app/me`);
  await ready(page);
  const stage = page.locator("section", { has: page.locator("button[data-face]") }).first();
  await stage.locator("button[data-face] [data-part='head']").first().click();
  return stage.locator("p");
}
const BUBBLES = [["오늘", todayBubble], ["마당", yardBubble]] as const;

for (const [name, open] of BUBBLES) {
  test(`줄바꿈 AC-1 AC-2 ${name} 말풍선은 띄어쓰기에서 끊고 폭이 가장 긴 줄에 맞는다`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-10T13:00:00+09:00"));
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const lang of ["ko", "en", "ja"]) {
        const bubble = await open(page, lang);
        await page.evaluate(() => document.fonts.ready);
        const { lines, slack } = await measure(bubble);
        if (lines.length > 1) expect(slack, `${lang} ${width}`).toBeLessThanOrEqual(4);
        if (lang !== "ko") continue;
        expect(lines.length, `${width}에서 여러 줄을 잰다`).toBeGreaterThan(1);
        const words = (await bubble.textContent())!.trim().split(/\s+/);
        expect(lines.flatMap((l) => l.split(/\s+/))).toEqual(words);
      }
    }
  });

  test(`줄바꿈 AC-3 ${name} 말풍선은 화면 폭이 넓어지거나 좁아지면 그 폭으로 처음 연 것과 같은 줄로 다시 맞춘다`, async ({ page }) => {
    // 이날 소식은 짧아 넓은 폭에서는 한 줄, 좁은 폭에서는 두 줄이다. 낮에는 후미가 오른쪽에서 졸아 좁은 폭에서도 말풍선이 넓어지므로 저녁에 잰다
    await page.clock.setFixedTime(new Date("2026-12-14T18:30:00+09:00"));
    const fresh = new Map<number, Awaited<ReturnType<typeof measure>>>();
    for (const width of [440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const bubble = await open(page, "ko");
      await page.evaluate(() => document.fonts.ready);
      fresh.set(width, await measure(bubble));
    }
    expect(fresh.get(320)!.lines, "두 폭의 줄이 달라야 다시 맞추는지 보인다").not.toEqual(fresh.get(440)!.lines);
    const bubble = await open(page, "ko");
    for (const width of [440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(200);
      expect(await measure(bubble), `${width}`).toEqual(fresh.get(width));
    }
  });
}

test("줄바꿈 AC-3 손글씨 글꼴이 늦게 도착해도 처음부터 있던 것과 같은 줄로 다시 맞춘다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T13:00:00+09:00"));
  await page.setViewportSize({ width: 440, height: 900 });
  let arrive = () => {};
  const held = new Promise<void>((done) => (arrive = done));
  await page.route(/\.woff2(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/ko/app", { waitUntil: "commit" });
  const late = page.locator("section").first().locator("p:has(> svg)").first();
  await expect(late).toBeVisible();
  const before = await measure(late);
  arrive();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const after = await measure(late);
  const again = await todayBubble(page, "ko");
  await page.evaluate(() => document.fonts.ready);
  const fresh = await measure(again);
  expect(after).toEqual(fresh);
  expect(await late.evaluate((el) => getComputedStyle(el).width), "글꼴이 오기 전과 폭이 같으면 다시 맞추는지 보이지 않는다").not.toBe(before.width);
});

test("줄바꿈 AC-1 띄어쓰기 없이 긴 한국어는 칸을 넘지 않고 글자에서 끊고, 일본어와 영어의 줄바꿈 규칙은 그대로다", async ({ page }) => {
  for (const [lang, wordBreak] of [["ko", "keep-all"], ["en", "normal"], ["ja", "normal"]] as const) {
    await page.goto(`/${lang}/app`);
    await ready(page);
    expect(await page.evaluate(() => getComputedStyle(document.body).wordBreak), lang).toBe(wordBreak);
  }
  await page.goto("/ko/app");
  await ready(page);
  const over = await page.evaluate(() => {
    const p = document.body.appendChild(document.createElement("p"));
    p.style.width = "100px";
    p.textContent = "띄어쓰기없이아주길게이어지는한국어글자들";
    return p.scrollWidth - p.clientWidth;
  });
  expect(over).toBeLessThanOrEqual(0);
});

for (const width of WIDTHS) {
  test(`줄바꿈 AC-4 ${width}px에서 한국어 주요 화면이 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/app", "/app/report", "/app/me", "/app/me/settings", "/app/me/decorate", "/app/me/emoticons"]) {
      await page.goto(`/ko${path}`);
      await ready(page);
      await settle(page);
      const over = await page.evaluate(() =>
        [...document.querySelectorAll("main :is(p, h1, h2, h3, li, a, button, span, label, dt, dd)")]
          .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === "visible" && !el.querySelector("svg"))
          .map((el) => `${el.tagName} ${(el.textContent ?? "").slice(0, 30)}`),
      );
      expect(over, path).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}

for (const width of WIDTHS) {
  test(`일본어 줄바꿈 AC-1 AC-2 ${width}px에서 후미의 일본어 말은 구 사이에서만 줄을 바꾼다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const { today, news, note, yard, character } = messages.ja;
    const speech = Object.values(yard.speech).map((line) => line.replace("{friend}", character.pote).replace("{day}", "100"));
    // 만난 첫날의 오늘 화면, 친구가 없는 마당, 포테가 와서 말풍선이 비킨 마당, 후미가 문 앞으로 마중 나온 마당
    for (const [now, open, said, pose] of [
      ["2026-12-10T18:30:00+09:00", todayBubble, [today.bubble, news.items], ""],
      ["2026-12-17T18:30:00+09:00", yardBubble, [news.items, note.items, speech], ""],
      ["2026-12-17T18:30:00+09:00", yardBubble, [news.items, note.items, speech], "greet"],
      ["2027-01-08T18:30:00+09:00", yardBubble, [news.items, note.items, speech], ""],
      ["2027-01-08T18:30:00+09:00", yardBubble, [news.items, note.items, speech], "greet"],
    ] as const) {
      await page.clock.setFixedTime(new Date(now));
      const bubble = await open(page, "ja");
      await page.evaluate(() => document.fonts.ready);
      const cut = await bubble.evaluate((el, [all, pose]) => {
        if (pose) el.closest("section")!.dataset.pose = pose;
        const text = el.querySelector("span")!;
        return all.flatMap((line) => {
          el.style.width = "";
          text.textContent = line;
          const node = text.firstChild as Text;
          let top: number | undefined;
          const split: string[] = [];
          for (let i = 0; i < node.length; i++) {
            if (/[\u200b\n]/.test(line[i]!)) continue;
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const y = range.getClientRects()[0]!.top;
            if (top !== undefined && Math.abs(y - top) > 4 && !/[\u200b\n、。]/.test(line[i - 1]!)) split.push(`${line.slice(0, i)} / ${line.slice(i)}`);
            top = y;
          }
          return split;
        });
      }, [said.flatMap((group) => Object.values(group)), pose] as const);
      expect.soft(cut, `${now} ${pose}`).toEqual([]);
    }
  });
}

test("첫 인사는 세 언어 모두 가장 좁은 폰에서도 세 줄 안에 든다", async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of ["ko", "en", "ja"]) {
      const bubble = await todayBubble(page, lang);
      await page.evaluate(() => document.fonts.ready);
      expect((await measure(bubble)).lines.length, `${lang} ${width}`).toBeLessThanOrEqual(3);
    }
  }
});
