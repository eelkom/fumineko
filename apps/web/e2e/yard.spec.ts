import { messages } from "@fumineko/i18n/node";
import { expect, test } from "@playwright/test";
import { ready } from "./welcome";

const LANGS = ["ko", "en", "ja"] as const;

for (const [width, lang] of [320, 375, 440].flatMap((width) => LANGS.map((lang) => [width, lang] as const))) {
  test(`마당 AC-7 ${lang} ${width}px에서 어떤 답장과 소식도 말풍선이 무대 밖으로 나가거나 후미와 친구 얼굴을 덮지 않고 꼬리가 후미 머리를 가리킨다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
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
              const out = b.left < frame.left || b.right > frame.right || b.top < frame.top || b.bottom > frame.bottom;
              const over = (r: DOMRect) => faces.find((f) => r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top);
              const tail = bubble.querySelector("svg path")?.getBoundingClientRect();
              const hit = over(b) ?? (tail && over(tail));
              const at = (r: DOMRect) => [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top].map(Math.round).join(" ");
              return out || hit ? [`${line} (말풍선 ${at(b)}${hit ? `, 얼굴 ${at(hit)}` : ""})`] : [];
            });
          },
          [lines, gathered] as const,
        );
        expect(bad, `${lang} ${now} ${gathered}`).toEqual([]);
      }
      // 자세마다 후미 자리가 달라 조는 자리와 마중 나온 자리로도 옮겨, 꼬리 끝(그림 오른쪽 끝)이 머리 폭 안인지 본다.
      // 조는 후미는 친구를 비킨 말풍선보다 오른쪽에 있어 친구가 없을 때만 잰다
      for (const pose of friend ? ["", "greet"] : ["", "doze", "greet"]) {
        await page.reload();
        await ready(page);
        if (friend) await expect(stage.locator(`[data-friend='${friend}'] svg`)).toBeVisible();
        await stage.locator("button[data-face] [data-part='head']").first().click();
        const aim = () =>
          stage.evaluate((el, pose) => {
            if (pose) (el as HTMLElement).dataset.pose = pose;
            // 마중은 친구가 있어도 입 쪽 꼬리다(단위 테스트가 본다)
            if (pose === "greet") {
              el.querySelector<SVGElement>("p svg")!.removeAttribute("data-reach");
              el.querySelector("p svg path")!.setAttribute("d", "M3 0 L19 18.5 L13 0");
            }
            const head = el.querySelector("button[data-face] [data-part='head']")!.getBoundingClientRect();
            const tip = el.querySelector("p svg path")!.getBoundingClientRect().right;
            return tip > head.left && tip < head.right ? "머리" : `꼬리 ${tip}, 머리 ${head.left}~${head.right}`;
          }, pose);
        await expect.poll(aim, { message: `${lang} ${friend} ${pose}` }).toBe("머리");
      }
    }
  });
}
