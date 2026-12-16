import { messages } from "@fumineko/i18n/node";
import { expect, test } from "@playwright/test";
import { ready } from "./welcome";

const LANGS = ["ko", "en", "ja"] as const;

for (const [width, lang] of [320, 375, 440].flatMap((width) => LANGS.map((lang) => [width, lang] as const))) {
  test(`마당 AC-7 ${lang} ${width}px에서 어떤 답장과 소식도 말풍선이 무대 밖으로 나가거나 후미와 친구 얼굴을 덮지 않고 점이 후미 머리 쪽으로 이어진다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const lines = [...Object.values(messages[lang].news.items), ...Object.values(messages[lang].note.items)];
    // 친구가 없는 첫날에 그려진 점. 마중 자세로 바꿔 볼 때 쓴다
    let near = "";
    // 만난 첫날(친구 없음), 30일(포테가 온 날), 100일(유즈가 온 날)
    for (const [now, friend] of [
      ["2026-12-10T18:30:00+09:00", null],
      ["2027-01-08T18:30:00+09:00", "pote"],
      ["2027-03-19T18:30:00+09:00", "yuzu"],
    ] as const) {
      await page.clock.setFixedTime(new Date(now));
      await page.goto(`/${lang}/app/me`);
      await ready(page);
      const stage = page.locator("section", { has: page.locator("button[data-face]") }).first();
      await expect(stage.locator("p")).toBeVisible();
      if (friend) await expect(stage.locator(`[data-friend='${friend}'] svg`)).toBeVisible();
      await stage.locator("button[data-face] [data-part='head']").first().click();
      const said = await stage.locator("p").textContent();
      expect(lines).toContain(said);
      // 글만 바꿔 가며 가장 긴 문장까지 자리를 잰다. 셋이 모이는 날은 단골에게만 와서, 유즈를 모이는 날 자리로 옮겨 본다
      for (const gathered of friend === "yuzu" ? [false, true] : [false]) {
        const bad = await stage.evaluate(
          async (el, [all, gathered]) => {
            const bubble = el.querySelector("p span")!.parentElement!;
            if (gathered) {
              bubble.parentElement!.dataset.aside = "above";
              bubble.querySelector("svg")?.remove();
              el.querySelector<HTMLElement>("[data-friend='yuzu']")!.dataset.gathered = "";
              // 움직임 줄이기의 아주 짧은 전환이 끝나 새 자리에 놓인 뒤에 잰다
              await new Promise((done) => setTimeout(done, 50));
            }
            const frame = el.getBoundingClientRect();
            const faces = [el.querySelector("button[data-face] [data-part='head']")!, ...el.querySelectorAll("[data-friend] svg")].map((f) => f.getBoundingClientRect());
            return all.flatMap((line) => {
              bubble.style.width = "";
              bubble.querySelector("span")!.textContent = line;
              const b = bubble.getBoundingClientRect();
              const dots = [...bubble.querySelectorAll("svg circle")].map((dot) => dot.getBoundingClientRect());
              const out = b.left < frame.left || b.right > frame.right || b.top < frame.top || b.bottom > frame.bottom || dots.some((dot) => dot.top <= b.bottom);
              const over = (r: DOMRect) => faces.find((f) => r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top);
              const hit = over(b) ?? dots.map(over).find(Boolean);
              const at = (r: DOMRect) => [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top].map(Math.round).join(" ");
              return out || hit ? [`${line} (말풍선 ${at(b)}${hit ? `, 얼굴 ${at(hit)}` : ""})`] : [];
            });
          },
          [lines, gathered] as const,
        );
        expect(bad, `${lang} ${now} ${gathered}`).toEqual([]);
      }
      // 자세마다 후미 자리가 달라 조는 자리와 마중 나온 자리로도 옮겨, 후미 쪽 작은 점의 가운데가 머리 폭 안인지 본다.
      // 조는 후미는 친구를 비킨 말풍선보다 오른쪽에 있어 친구가 없을 때만 잰다
      for (const pose of friend ? ["", "greet"] : ["", "doze", "greet"]) {
        await page.reload();
        await ready(page);
        if (friend) await expect(stage.locator(`[data-friend='${friend}'] svg`)).toBeVisible();
        await stage.locator("button[data-face] [data-part='head']").first().click();
        if (!friend) near = await stage.locator("p svg").innerHTML();
        const aim = () =>
          stage.evaluate((el, [pose, near]) => {
            if (pose) (el as HTMLElement).dataset.pose = pose;
            // 마중은 친구가 있어도 바로 아래로 이어지는 점이다(단위 테스트가 본다)
            if (pose === "greet") {
              el.querySelector<SVGElement>("p svg")!.removeAttribute("data-far");
              if (near) el.querySelector("p svg")!.innerHTML = near;
            }
            const head = el.querySelector("button[data-face] [data-part='head']")!.getBoundingClientRect();
            const small = el.querySelector("p svg circle:last-child")!.getBoundingClientRect();
            const tip = small.left + small.width / 2;
            return tip > head.left && tip < head.right ? "머리" : `작은 점 ${tip}, 머리 ${head.left}~${head.right}`;
          }, [pose, near] as const);
        await expect.poll(aim, { message: `${lang} ${friend} ${pose}` }).toBe("머리");
      }
    }
  });
}

test("말풍선 점 AC-2 마당에서 후미를 눌러 뛰는 동안에도 점이 귀에 닿지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const width of [320, 375, 440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date("2026-12-17T18:30:00+09:00"));
    await page.goto("/ko/app/me");
    await ready(page);
    const stage = page.locator("section", { has: page.locator("button[data-face]") }).first();
    const gap = stage.evaluate(
      (el) =>
        new Promise<{ least: number; hop: number }>((done) => {
          const head = el.querySelector("button[data-face] [data-part='head']")!;
          const rest = head.getBoundingClientRect().top;
          let least = Infinity;
          let hop = 0;
          let from = 0;
          const look = (now: number) => {
            const dot = el.querySelector("p svg circle:last-child");
            const top = head.getBoundingClientRect().top;
            if (dot) {
              from ||= now;
              hop = Math.max(hop, rest - top);
              // 그림자가 점 아래로 2 내려온다
              least = Math.min(least, top - dot.getBoundingClientRect().bottom - 2);
            }
            if (from && now - from > 1500) done({ least, hop });
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
    );
    await stage.locator("button[data-face] [data-part='head']").first().click();
    const { least, hop } = await gap;
    expect(hop, `${width} 뛴 높이`).toBeGreaterThan(3);
    expect(least, `${width} 점과 귀 사이`).toBeGreaterThan(0);
  }
});

// 영어에서 때가 가장 긴 아침(Morning 10:29)과 낮(Midday 4:29). 첫 방문 기록은 하루에 한 번이라 시각마다 새로 연다
for (const [lang, hour, shown] of LANGS.flatMap((lang) => [[lang, 10, "10:29"], [lang, 16, "4:29"]] as const)) {
  test(`AC-5 오늘 후미네 기록의 때는 한 줄이고 내용과 붙지 않는다(${lang}, ${shown})`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`2026-12-16T${hour}:29:00+09:00`));
    await page.goto(`/${lang}/app/me`);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const { gap, height } = await page.locator("li", { hasText: shown }).first().evaluate((li) => {
      const [when, what] = [...li.children].map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      });
      return { gap: what!.left - when!.right, height: when!.height };
    });
    expect(gap).toBeGreaterThanOrEqual(8);
    expect(height).toBeLessThan(24);
    // 같은 칸에 오는 가장 긴 말(Until yesterday)도 8 띄워 들어간다
    const room = await page.locator("li", { hasText: shown }).first().evaluate((li, text) => {
      const when = li.children[0]!;
      when.textContent = text;
      const range = document.createRange();
      range.selectNodeContents(when);
      return [range.getClientRects().length, li.children[1]!.getBoundingClientRect().left - range.getBoundingClientRect().right] as const;
    }, messages[lang].yard.log.when.untilYesterday);
    expect(room[0]).toBe(1);
    expect(room[1]).toBeGreaterThanOrEqual(8);
  });
}
