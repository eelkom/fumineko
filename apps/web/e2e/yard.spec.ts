import { messages } from "@fumineko/i18n/node";
import { expect, test } from "@playwright/test";
import { ready } from "./welcome";

const LANGS = ["ko", "en", "ja"] as const;

for (const width of [320, 375, 440]) {
  test(`마당 AC-7 ${width}px에서 어떤 답장과 소식도 말풍선이 무대 밖으로 나가거나 후미와 친구 얼굴을 덮지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of LANGS) {
      const lines = [...Object.values(messages[lang].news.items), ...Object.values(messages[lang].note.items)];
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
                bubble.dataset.aside = "above";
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
                const out = b.left < frame.left || b.right > frame.right || b.top < frame.top || b.bottom > frame.bottom;
                const hit = faces.find((f) => b.left < f.right && b.right > f.left && b.top < f.bottom && b.bottom > f.top);
                const at = (r: DOMRect) => [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top].map(Math.round).join(" ");
                return out || hit ? [`${line} (말풍선 ${at(b)}${hit ? `, 얼굴 ${at(hit)}` : ""})`] : [];
              });
            },
            [lines, gathered] as const,
          );
          expect(bad, `${lang} ${now} ${gathered}`).toEqual([]);
        }
      }
    }
  });
}
