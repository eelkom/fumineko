import { messages } from "@fumineko/i18n/node";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ready } from "./welcome";

const ko = messages.ko;
const WIDTH = 375;

/**
 * 11월 1일부터 29일까지 매일 기록(좋아)과 그 마디를 넣는다. 11월 23일(오늘 11월 30일의 일주일 전)에는 회상에 뜰 한 줄이 있다.
 * 머리 쪽으로 마디가 여럿 이어져 있어 그날 마디를 가운데로 데려오면 머리가 무대 밖으로 밀리는 길이다
 */
const seedDays = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(["segments", "entries"], "readwrite");
      for (let d = 1; d <= 29; d++) {
        const date = `2026-11-${String(d).padStart(2, "0")}`;
        const n = String(d).padStart(12, "0");
        const at = `${date}T12:00:00.000Z`;
        const entryId = `94100000-0000-4000-8000-${n}`;
        tx.objectStore("entries").put({ id: entryId, createdAt: at, updatedAt: at, localDate: date, mood: 4, ...(d === 23 ? { note: "바람이 차가워졌다" } : {}) });
        tx.objectStore("segments").put({ id: `94000000-0000-4000-8000-${n}`, createdAt: at, updatedAt: at, source: "daily_entry", refId: entryId, patternId: "stripe", rarity: "common", earnedLocalDate: date });
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });

/** 옆으로 밀리는 무대(후미 머리의 조상 가운데 가로 overflow가 auto인 것) */
const scroller = (head: Locator) =>
  head.evaluateHandle((el) => {
    let s = el.parentElement;
    while (s && getComputedStyle(s).overflowX !== "auto") s = s.parentElement;
    return s;
  });
/** 무대에서 머리 쪽 끝까지 남은 거리 */
const fromHeadEnd = async (head: Locator) => (await scroller(head)).evaluate((s) => (s ? s.scrollWidth - s.clientWidth - s.scrollLeft : NaN));

async function openLongStage(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: WIDTH, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await seedDays(page);
  await page.reload();
  await ready(page);
  const stage = page.getByRole("region", { name: ko.today.stage });
  const head = stage.locator('[data-mark="head"]').first();
  const bubble = stage.getByText(ko.today.bubble.before);
  await expect(bubble).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => fromHeadEnd(head)).toBeLessThanOrEqual(1);
  return { stage, head, bubble };
}

/** 상자가 화면 폭 안에 온전히 있는지 */
async function inside(l: Locator) {
  const b = await l.boundingBox();
  if (!b) return `상자 없음`;
  return b.x >= 0 && b.x + b.width <= WIDTH ? "안" : `밖 x=${Math.round(b.x)} 오른쪽=${Math.round(b.x + b.width)}`;
}
const twoFrames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

test("회상 AC-1 열어 보기로 그날 시트를 열 때도 후미 얼굴과 말풍선이 화면 안에 있고, 시트를 닫으면 무대가 오늘 자리로 돌아온다", async ({ page }) => {
  const { stage, head, bubble } = await openLongStage(page);
  await page.getByRole("button", { name: /열어 보기/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("바람이 차가워졌다")).toBeVisible();
  // 무대 아래 그날 한 줄은 그날 시트가 대신한다
  await expect(stage.getByText("바람이 차가워졌다")).toHaveCount(0);
  await twoFrames(page);
  expect(await inside(head), "머리").toBe("안");
  expect(await inside(bubble), "말풍선").toBe("안");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => fromHeadEnd(head)).toBeLessThanOrEqual(1);
});

/** 무대에서 11월 23일 마디(선물 다음 23번째 기록)를 눌러 그날 한 줄을 연다 */
async function pickDay23(page: Page, stage: Locator) {
  await stage.getByRole("button", { name: /^24번째 마디/ }).click();
  await expect(stage.getByText("바람이 차가워졌다")).toBeVisible();
}

test("무대 AC-2 마디를 눌러 그날 한 줄을 본 뒤 오늘 기분을 고르면 무대가 오늘 자리로 돌아오고 그날 한 줄이 사라진다", async ({ page }) => {
  const { stage, head } = await openLongStage(page);
  await pickDay23(page, stage);
  // 무대를 꼬리 쪽 끝으로 밀어 둔다
  await (await scroller(head)).evaluate((s) => s && (s.scrollLeft = 0));
  await page.getByRole("radio", { name: ko.mood[3] }).check();
  await expect(stage.getByText("바람이 차가워졌다")).toHaveCount(0);
  await expect.poll(() => fromHeadEnd(head)).toBeLessThanOrEqual(1);
});

test("무대 AC-2 그날 한 줄의 닫기나 오늘은 쉬기를 누르면 무대가 오늘 자리로 돌아오고 그날 한 줄이 사라진다", async ({ page }) => {
  const { stage, head } = await openLongStage(page);
  await pickDay23(page, stage);
  await (await scroller(head)).evaluate((s) => s && (s.scrollLeft = 0));
  await stage.getByRole("button", { name: ko.today.closeDetail }).click();
  await expect(stage.getByText("바람이 차가워졌다")).toHaveCount(0);
  await expect.poll(() => fromHeadEnd(head)).toBeLessThanOrEqual(1);

  await pickDay23(page, stage);
  await page.getByRole("button", { name: ko.today.rest }).click();
  await expect(stage.getByText("바람이 차가워졌다")).toHaveCount(0);
  await expect.poll(() => fromHeadEnd(head)).toBeLessThanOrEqual(1);
});

test("무대 AC-3 지나온 마디 띠를 누르면 무대가 그 자리로 가고 보이는 칸 테두리가 따라온다", async ({ page }) => {
  const { stage, head } = await openLongStage(page);
  const band = stage.getByRole("slider", { name: ko.today.band });
  // 처음에는 머리 쪽이 보인다
  await expect(band).toHaveAttribute("aria-valuetext", /30번째 마디가 보여요$/);
  // 띠 맨 왼쪽(꼬리 쪽 첫 칸)을 누른다
  const box = await band.boundingBox();
  if (!box) throw new Error("띠가 없다");
  await page.mouse.click(box.x + 2, box.y + box.height / 2);
  await expect.poll(async () => (await scroller(head)).evaluate((s) => s?.scrollLeft ?? NaN)).toBeLessThanOrEqual(1);
  await expect(band).toHaveAttribute("aria-valuetext", /가운데 1~/);
  // 키보드 End로 머리 쪽 마디로 돌아간다
  await band.press("End");
  await expect(band).toHaveAttribute("aria-valuetext", /30번째 마디가 보여요$/);
  await expect(band).toHaveAttribute("aria-valuenow", "30");
  // 끝에서 한 칸씩 돌아오면 값도 한 칸씩 바뀐다
  await band.press("ArrowLeft");
  await expect(band).toHaveAttribute("aria-valuenow", "29");
});

test("무대 AC-1 액자는 좌우 여백 16, 모서리 14, 접힘선 1px이고 AC-4 말풍선은 크림, 갈색 2px, 모서리 18, 폭 240 이하로 액자 가장자리 16 안에 있다", async ({ page }) => {
  const { stage, bubble } = await openLongStage(page);
  const frame = bubble.locator("xpath=ancestor::div[contains(@class, 'print')][1]");
  const f = await frame.evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { left: r.left, right: innerWidth - r.right, radius: s.borderTopLeftRadius, border: s.borderTopWidth, outline: `${s.outlineWidth} ${s.outlineStyle}` };
  });
  // 접힘선은 시안처럼 종이 바깥에 그려 종이 폭이 여백 안쪽 폭 그대로다
  expect(f).toEqual({ left: 16, right: 16, radius: "14px", border: "0px", outline: "1px solid" });
  const b = await bubble.evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { radius: s.borderTopLeftRadius, border: s.borderTopWidth, width: r.width, left: r.left, right: r.right };
  });
  expect(b.radius).toBe("18px");
  expect(b.border).toBe("2px");
  expect(b.width).toBeLessThanOrEqual(240);
  expect(b.left).toBeGreaterThanOrEqual(16 + 16);
  expect(b.right).toBeLessThanOrEqual(WIDTH - 16 - 16);
  await expect(stage).toBeVisible();
});

for (const [lang, hour] of [["ko", 12], ["en", 12], ["ja", 12], ["ko", 21], ["en", 21], ["ja", 21]] as const) {
  test(`무대 AC-3 ${lang} ${hour}시: 하늘 그림은 말풍선과 꼬리 둘레 12를 비우고 집 벽은 땅 선까지 내려온다`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`2026-11-30T${hour}:00:00+09:00`));
    await page.goto(`/${lang}/app`);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const alley = page.locator("div:has(> svg[data-scene])").first();
    await expect(alley.locator("> svg")).toHaveAttribute("data-scene", hour === 21 ? "night" : "day");
    const read = () =>
      alley.evaluate((layer) => {
        const box = (el: Element) => {
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        };
        const root = layer.closest("section")!;
        const bubble = root.querySelector("p:has(> svg)")!;
        const o = layer.getBoundingClientRect();
        const v = (name: string) => parseFloat(layer.style.getPropertyValue(name));
        return {
          hole: { left: o.left + v("--clear-x"), top: o.top + v("--clear-y"), right: o.left + v("--clear-x") + v("--clear-w"), bottom: o.top + v("--clear-y") + v("--clear-h") },
          bubble: [box(bubble), box(bubble.querySelector("svg")!)],
          skyItems: root.querySelectorAll("[data-sky-item]").length,
          houses: box(root.querySelector("[data-part='houses']")!),
          ground: (() => {
            const g = box(root.querySelector("[data-part='ground']")!);
            return (g.top + g.bottom) / 2;
          })(),
        };
      });
    const holeCovers = (s: Awaited<ReturnType<typeof read>>) =>
      s.bubble.every((b) => s.hole.left <= b.left - 11.5 && s.hole.top <= b.top - 11.5 && s.hole.right >= b.right + 11.5 && s.hole.bottom >= b.bottom + 11.5);
    const before = await read();
    expect(before.skyItems).toBeGreaterThan(0);
    expect(holeCovers(before), JSON.stringify(before)).toBe(true);
    // 집 벽은 안쪽으로 선을 그려 아래 끝이 땅 선 가운데와 선 굵기 안에서 맞는다(떠 보이지 않는다)
    expect(Math.abs(before.houses.bottom - before.ground)).toBeLessThanOrEqual(1.5);
    // 무대를 밀어 말풍선이 움직여도 비운 자리가 따라온다
    await page
      .locator('[data-mark="head"]')
      .first()
      .evaluate((head) => {
        let s = head.parentElement;
        while (s && getComputedStyle(s).overflowX !== "auto") s = s.parentElement;
        s?.scrollBy({ left: -60 });
      });
    await expect.poll(async () => holeCovers(await read())).toBe(true);
  });
}

test("무대 AC-5 같이 놀기 무대는 흰 종이에 접힘선 1px, 그림자 없이 우체통 없는 골목이고 후미 발바닥이 땅 선 위에 선다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-30T12:00:00+09:00"));
  await page.goto("/ko/app/me");
  await ready(page);
  const frame = page.locator("#me-play").locator("xpath=following-sibling::div[1]");
  const f = await frame.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`, shadow: s.boxShadow };
  });
  expect(f).toEqual({ bg: "rgb(255, 255, 255)", outline: "1px solid rgb(217, 211, 200)", shadow: "none" });
  await expect(frame.locator("[data-part='postbox']")).toHaveCount(0);
  await expect(frame.locator("[data-part='houses']")).toHaveCount(1);
  // 발바닥은 후미 그림(높이 130) 안 y=108이고 땅 선(굵기 1.5) 윗변에 닿는다
  const gap = () =>
    frame.evaluate((el) => {
      const ground = el.querySelector("[data-part='ground']")!.getBoundingClientRect();
      const pet = el.querySelector('[data-mark="head"]')!.closest("svg")!.getBoundingClientRect();
      return Math.round(Math.abs(pet.top + (pet.height * 108) / 130 - (ground.top + ground.height / 2 - 1)));
    });
  await expect.poll(gap).toBeLessThanOrEqual(1);
});
