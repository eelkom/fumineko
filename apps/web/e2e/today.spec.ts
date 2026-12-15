import AxeBuilder from "@axe-core/playwright";
import { messages } from "@fumineko/i18n/node";
import { expect, test, type Page } from "@playwright/test";
import { ready, settle } from "./welcome";

const record = async (page: Page, mood: string, note?: string) => {
  await page.getByRole("radio", { name: mood }).check();
  if (note) await page.getByRole("textbox", { name: "한 줄 기록" }).fill(note);
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await expect(page.getByRole("heading", { name: `오늘 보낸 봉투 ${mood}` })).toBeVisible();
};

// 핵심 E2E(@core)는 CI에서 필수다. 기록 보존을 지키는 검사만 붙인다
test("AC-3 기분을 고르고 후미에게 보내기를 누르면 마디가 하나 늘고 새로고침해도 남는다", { tag: "@core" }, async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  await expect(page.getByText("허리 5cm")).toBeVisible();
  await record(page, "좋아", "새 산책 코스");
  await expect(page.getByText("허리 10cm")).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(page.getByText("허리 10cm")).toBeVisible();
  await expect(page.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();
  await expect(page.getByText("새 산책 코스", { exact: true })).toBeVisible();
});

test("AC-4 두 탭이 열려 있을 때 한쪽에서 기록하면 다른 탭에도 보이고 어느 쪽 기록도 사라지지 않는다", { tag: "@core" }, async ({ context }) => {
  const tabA = await context.newPage();
  const tabB = await context.newPage();
  await tabA.goto("/ko/app");
  await tabB.goto("/ko/app");
  await ready(tabA);
  await ready(tabB);

  await record(tabA, "최고야");
  await expect(tabB.getByRole("heading", { name: "오늘 보낸 봉투 최고야" })).toBeVisible();
  await expect(tabB.getByText("허리 10cm")).toBeVisible();

  // 같은 날 두 번째 마디는 어느 탭에서도 생기지 않는다
  await tabB.reload();
  await ready(tabB);
  await expect(tabB.getByText("허리 10cm")).toBeVisible();
  await expect(tabA.getByText("허리 10cm")).toBeVisible();
});

test("AC-9 웹 앱의 다른 화면은 noindex 헤더를 내고 첫 화면은 내지 않는다", async ({ request }) => {
  expect((await request.get("/ko/app/report")).headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect((await request.get("/ko/app")).headers()["x-robots-tag"]).toBeUndefined();
});

test("AC-11 오늘 화면은 기록 전후로 axe 위반이 없다", async ({ page }) => {
  await page.goto("/ko/app");
  await ready(page);
  const before = await new AxeBuilder({ page }).analyze();
  expect(before.violations).toEqual([]);
  // 기분을 고르면 질문 칩이 나온다
  await page.getByRole("radio", { name: "좋아" }).check();
  await expect(page.getByRole("group", { name: "한 줄 질문" })).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await record(page, "그럭저럭");
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await expect(page.getByRole("dialog", { name: "후미의 답장" }).getByText("후미", { exact: true })).toBeVisible();
  await settle(page);
  const after = await new AxeBuilder({ page }).analyze();
  expect(after.violations).toEqual([]);
});

test("AC-4 375×812에서 기록 직후 쪽지가 스크롤 없이 보이고, AC-5 작은 목표는 창 없이 캡션 한 줄로만 알린다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  const note = page.getByRole("button", { name: /후미의 답장이 왔어요/ });
  await expect(note).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("연필만큼 길어졌어요", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await note.click();
  await expect(page.getByRole("dialog", { name: "후미의 답장" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByText("후미", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("편지 시트 AC-1 AC-5 AC-8 375×812에서 답장 시트가 위 330에서 멈추고, 공유 창 버튼 줄은 아래에 붙으며, Esc로 닫으면 초점이 다시 펴 보기로 온다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("region", { name: "지금까지 자란 허리" })).toBeInViewport();
  const stageBottom = (await page.getByRole("region", { name: "지금까지 자란 허리" }).boundingBox())!;
  // 무대 아래 끝에서 멈추되 화면 높이의 330/812(SHEET_TOP_MAX)보다 내려가지 않는다. 375×812에서는 Figma 확정 쪽지 시트처럼 위 330이다
  await expect.poll(async () => Math.round((await sheet.boundingBox())!.y)).toBe(Math.round(Math.min(stageBottom.y + stageBottom.height, 330)));
  // 아래 고정 버튼 줄은 주 버튼 간직하기가 먼저이고 화면 아래에 붙는다
  const keep = sheet.getByRole("button", { name: "간직하기" });
  await expect(keep).toBeInViewport({ ratio: 1 });
  expect(812 - (await keep.boundingBox())!.y).toBeLessThan(110);
  await expect(sheet.locator("p[tabindex]")).toBeFocused();
  // 후미의 말(답장)은 손글씨, 버튼 같은 화면 글은 기존 글꼴이다
  const fonts = await sheet.evaluate((el) => {
    const root = getComputedStyle(document.documentElement);
    const first = (list: string) => list.split(",")[0]!.trim().replace(/["']/g, "");
    return { hand: first(root.getPropertyValue("--font-gaegu")), text: first(getComputedStyle(el.querySelector("p[tabindex]")!).fontFamily), button: first(getComputedStyle(el.querySelector("button")!).fontFamily) };
  });
  expect(fonts.hand).toContain("Gaegu");
  expect(fonts.text).toBe(fonts.hand);
  expect(fonts.button).not.toBe(fonts.hand);
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("button", { name: "친구에게 건네기" }).click();
  // 같은 시트가 제목이 누른 버튼의 말인 공유 창이 된다
  const share = page.getByRole("dialog", { name: "친구에게 건네기" });
  await expect(share.getByRole("heading", { name: "친구에게 건네기" })).toBeVisible();
  // 미리보기가 그려져야 버튼 줄이 화면 아래 자리에 선다. 바쁜 환경에서는 그리기가 늦어 먼저 기다린다
  await expect(share.getByRole("img", { name: /미리보기/ })).toBeVisible();
  const save = share.getByRole("button", { name: "링크 복사" });
  await expect(save).toBeInViewport({ ratio: 1 });
  const box = (await save.boundingBox())!;
  // 버튼 줄 아래 여백은 Figma 확정 공유 창처럼 24다
  expect(812 - (box.y + box.height)).toBeLessThanOrEqual(24);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByRole("button", { name: "다시 펴 보기" })).toBeFocused();
});

test("편지 시트 AC-1 낮은 화면에서는 시트가 화면 높이 330/812보다 아래로 내려오지 않고, 내려간 뒤 열면 무대를 먼저 데려온다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 560 });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  const note = page.getByRole("button", { name: /후미의 답장이 왔어요/ });
  await note.evaluate((el) => el.scrollIntoView({ block: "start" }));
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  await expect(stage).not.toBeInViewport({ ratio: 1 });
  await note.click();
  const sheet = page.getByRole("dialog", { name: "후미의 답장" });
  await expect(sheet).toBeVisible();
  await expect(stage).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => Math.round((await sheet.boundingBox())!.y)).toBeLessThanOrEqual(Math.round((560 * 330) / 812));
});

test("AC-6 쪽지를 끄면 기록해도 쪽지가 오지 않는다", async ({ page }) => {
  // 오늘 화면을 먼저 열어 첫 방문 환영 한 장을 넘겨 둔다
  await page.goto("/ko/app");
  await ready(page);
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "후미", exact: true }).click();
  await page.getByRole("link", { name: "설정" }).click();
  const notes = page.getByRole("switch", { name: "오늘의 쪽지 받기" });
  await notes.click();
  await expect(notes).toHaveAttribute("aria-checked", "false");
  // 저장이 끝나면 다른 화면으로 옮겨도 꺼진 채다. 그 뒤에 새로 고친다
  await page.getByRole("link", { name: "뒤로" }).click();
  await page.getByRole("link", { name: "설정" }).click();
  await expect(notes).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await ready(page);
  await expect(notes).toHaveAttribute("aria-checked", "false");
  await page.getByRole("link", { name: "뒤로" }).click();
  await page.getByRole("navigation", { name: "주요 화면" }).getByRole("link", { name: "오늘" }).click();
  await ready(page);
  await record(page, "좋아");
  await expect(page.getByText("연필만큼 길어졌어요", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "오늘의 쪽지" })).toHaveCount(0);
});

test.describe("아이폰 Safari에서", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", hasTouch: true });

  test("AC-1 AC-3 AC-4 1년 배달이 화면에 없어 처음 기록한 날 펼친 쪽지도 약속이 아니고, 둘째 기록한 날 안내 한 줄의 방법 보기 시트까지 axe 위반이 없다", async ({ page }) => {
    const send = async () => {
      await page.getByRole("radio", { name: "좋아" }).check();
      await page.getByRole("button", { name: "후미에게 보내기" }).click();
      await page.getByRole("button", { name: /답장이 왔어요/ }).click();
      await expect(page.getByRole("dialog", { name: "후미의 답장" })).toBeVisible();
      await page.keyboard.press("Escape");
    };
    await page.clock.setFixedTime(new Date("2026-11-25T21:00:00+09:00"));
    await page.goto("/ko/app");
    await ready(page);
    await send();
    await expect(page.getByRole("region", { name: "오늘의 쪽지" }).getByRole("button", { name: "다시 펴 보기" })).toBeVisible();
    await expect(page.getByText("첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.")).toBeHidden();
    // 홈 화면 안내는 둘째 기록한 날 온다
    await expect(page.getByText("홈 화면에 두면 기록이 더 안전해요")).toBeHidden();
    await page.clock.setFixedTime(new Date("2026-11-26T21:00:00+09:00"));
    await page.goto("/ko/app");
    await ready(page);
    await send();
    await expect(page.getByText("홈 화면에 두면 기록이 더 안전해요")).toBeVisible();
    await settle(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "방법 보기" }).click();
    const sheet = page.getByRole("dialog", { name: "홈 화면에 후미 두기" });
    await expect(sheet.getByRole("tab", { name: "iPhone" })).toHaveAttribute("aria-selected", "true");
    await settle(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("1년 배달 날 AC-1 AC-3 AC-5 1년 전 오늘 편지 카드가 오고, 무대에 봉투가 놓이며, 열어도 axe 위반이 없다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-26T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction("entries", "readwrite");
      tx.objectStore("entries").put({ id: "90000000-0000-4000-8000-000000000001", createdAt: "2025-11-26T12:00:00.000Z", updatedAt: "2025-11-26T12:00:00.000Z", localDate: "2025-11-26", mood: 4, note: "붕어빵을 나눠 먹었다" });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.reload();
  const card = page.getByRole("region", { name: "1년 전 편지" });
  await expect(card.getByText("후미가 1년 전 편지를 갖다줬어요")).toBeVisible();
  await expect(page.getByRole("region", { name: "지금까지 자란 허리" }).locator("svg[data-year-letter]")).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await card.getByRole("button", { name: "열어 보기" }).click();
  await expect(card.getByText("붕어빵을 나눠 먹었다")).toBeVisible();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("후미의 소식 AC-1 AC-2 우체통의 소식 봉투를 열면 말풍선이 소식이 되고, 새로 고쳐도 그날은 봉투가 다시 오지 않으며 axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ko/app");
  await ready(page);
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  const envelope = stage.getByRole("button", { name: "우체통에 후미의 소식이 와 있어요" });
  await expect(envelope).toBeInViewport();
  await settle(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await envelope.click();
  await expect(envelope).toHaveCount(0);
  const said = await stage.locator("p[aria-live=polite]").textContent();
  expect(Object.values(messages.ko.news.items)).toContain(said);
  await page.reload();
  await ready(page);
  await expect(page.getByRole("region", { name: "지금까지 자란 허리" }).getByRole("button", { name: "우체통에 후미의 소식이 와 있어요" })).toHaveCount(0);
});

test("AC-1 스크롤해 무대가 머리줄 밑으로 지나가면 말풍선도 머리줄에 가려진다", async ({ page }) => {
  // 휴대폰 높이를 줄여 첫 방문 화면도 스크롤되게 한다. 무대가 위에 붙은 머리줄 밑으로 지나가는 조건이다
  await page.setViewportSize({ width: 375, height: 560 });
  await page.goto("/ko/app");
  const bubble = page.getByRole("region", { name: "지금까지 자란 허리" }).locator("p", { hasText: /반가워, 난 후미냥/ });
  await expect(bubble).toBeVisible();
  // 위에 붙은 머리줄(TopBar). main 안에 있어 banner 역할이 없으므로 태그로 찾는다
  const headerBox = await page.getByRole("main").locator("header").boundingBox();
  const bubbleBox = await bubble.boundingBox();
  if (!headerBox || !bubbleBox) throw new Error("머리줄이나 말풍선이 화면에 없다");
  const headerCenterY = headerBox.y + headerBox.height / 2;
  const bubbleCenterY = bubbleBox.y + bubbleBox.height / 2;
  // 말풍선 가운데가 머리줄 가운데 높이에 오도록 스크롤한 뒤, 그 점에 무엇이 보이는지 본다
  await page.evaluate((y) => window.scrollTo(0, y), bubbleCenterY - headerCenterY);
  const bubbleCenterX = bubbleBox.x + bubbleBox.width / 2;
  const topmost = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return { inHeader: el?.closest("header") !== null, tag: el?.tagName, className: String(el?.className ?? "") };
  }, { x: bubbleCenterX, y: headerCenterY });
  expect(topmost, `머리줄 자리에 보이는 것: ${topmost.tag} ${topmost.className}`).toMatchObject({ inHeader: true });
});

/** 기기 저장소의 프로필에 단골 카드를 닫은 것이 저장되었는가 */
const dangolNudgeClosedSaved = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const profiles = await new Promise<{ dangolNudgeClosed?: boolean }[]>((res, rej) => {
      const r = db.transaction("profiles").objectStore("profiles").getAll();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return profiles.some((p) => p.dangolNudgeClosed === true);
  });

/** 지난날 선물 마디를 n개 넣어 무대가 옆으로 밀리는 긴 몸을 만든다. 1년 배달 날이 되도록 1년 전 오늘 기록도 하나 둔다 */
const seedLongBody = (page: Page, n: number) =>
  page.evaluate(async (count) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(["segments", "entries"], "readwrite");
      for (let i = 0; i < count; i++) {
        const date = `2026-10-${String(i + 1).padStart(2, "0")}`;
        tx.objectStore("segments").put({ id: `93000000-0000-4000-8000-${String(i).padStart(12, "0")}`, createdAt: `${date}T12:00:00.000Z`, updatedAt: `${date}T12:00:00.000Z`, source: "gift", patternId: "stripe", rarity: "common", earnedLocalDate: date });
      }
      tx.objectStore("entries").put({ id: "93100000-0000-4000-8000-000000000001", createdAt: "2025-11-26T12:00:00.000Z", updatedAt: "2025-11-26T12:00:00.000Z", localDate: "2025-11-26", mood: 4, note: "붕어빵" });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, n);

test("말풍선 AC-1 긴 몸에서 무대를 옆으로 밀면 말풍선이 머리와 같은 거리만큼 움직이고, 1년 배달 봉투는 놓이지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-26T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await seedLongBody(page, 20);
  await page.reload();
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  const head = stage.locator('[data-mark="head"]').first();
  const bubble = stage.locator("p", { hasText: messages.ko.today.bubble.before });
  await expect(bubble).toBeVisible();
  await expect(stage.locator("svg[data-year-letter]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  // 처음에는 무대가 머리 쪽 끝을 보여 준다
  await expect
    .poll(() =>
      head.evaluate((el) => {
        let s = el.parentElement;
        while (s && getComputedStyle(s).overflowX !== "auto") s = s.parentElement;
        return s ? s.scrollWidth - s.clientWidth - s.scrollLeft : NaN;
      }),
    )
    .toBeLessThanOrEqual(1);
  // 말풍선은 오른쪽 끝으로 자리를 잡으므로 오른쪽 끝을 잰다
  const right = async (l: typeof head) => {
    const b = await l.boundingBox();
    return b ? b.x + b.width : NaN;
  };
  const x = async () => ({ head: await right(head), bubble: await right(bubble) });
  const before = await x();
  // 옆으로 밀리는 무대(스크롤되는 요소)를 꼬리 쪽으로 200 민다
  const moved = await head.evaluate((el) => {
    let s: Element | null = el;
    while (s && !(s instanceof HTMLElement && s.scrollWidth > s.clientWidth && getComputedStyle(s).overflowX === "auto")) s = s.parentElement;
    if (!(s instanceof HTMLElement)) return 0;
    const from = s.scrollLeft;
    s.scrollLeft = from - 200;
    return from - s.scrollLeft;
  });
  expect(moved).toBe(200);
  // 앵커에 붙은 것은 브라우저가 다음 그리기에서 스크롤만큼 옮긴다
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const after = await x();
  expect(after.head - before.head).toBeCloseTo(200, 0);
  expect(after.bubble - before.bubble).toBeCloseTo(after.head - before.head, 0);
});

test("AC-1 AC-2 무대 후미는 0.85배로 그리고, 짧은 말풍선은 아래 끝이 그 머리 높이에 붙는다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-26T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await seedLongBody(page, 3);
  await page.reload();
  const bubble = page.getByRole("region", { name: "지금까지 자란 허리" }).locator("p", { hasText: messages.ko.today.bubble.before });
  await expect(bubble).toBeVisible();
  const stage = bubble.locator("xpath=ancestor::div[contains(@class, 'print')][1]");
  const [b, s] = await Promise.all([bubble.boundingBox(), stage.boundingBox()]);
  if (!b || !s) throw new Error("말풍선이나 무대 상자를 찾지 못했다");
  // 후미 그림 상자(1배 130)와 캐릭터 키(1배 108)는 무대 배율 0.85를 따른다
  const pet = await stage.locator("svg[data-character=fumi]").first().boundingBox();
  if (!pet) throw new Error("후미 그림을 찾지 못했다");
  expect(pet.height).toBeCloseTo(130 * 0.85, 0);
  // 머리 높이: 무대 아래에서 발바닥 자리(22)와 캐릭터 키만큼 위, 8 내린 곳. 액자 접힘선은 종이 바깥에 그려 무대 상자에 들지 않는다
  expect(s.y + s.height - (b.y + b.height)).toBeCloseTo(22 + 108 * 0.85 - 8, 0);
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
test.skip("말풍선 AC-3 1년 배달 봉투가 미끄러져 오는 동안에도 무대의 가로 스크롤 길이가 늘지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.clock.setFixedTime(new Date("2026-11-26T12:00:00+09:00"));
  await page.goto("/ko/app");
  await ready(page);
  await seedLongBody(page, 20);
  await page.reload();
  const stage = page.getByRole("region", { name: "지금까지 자란 허리" });
  const letter = stage.locator("svg[data-year-letter]");
  await expect(letter).toBeAttached();
  // 옆으로 스크롤되는 무대(후미 머리의 조상 가운데 가로 overflow가 auto인 것)와 페이지의 가로 스크롤 길이
  const scrollWidth = () =>
    stage
      .locator('[data-mark="head"]')
      .first()
      .evaluate((el) => {
        let s = el.parentElement;
        while (s && getComputedStyle(s).overflowX !== "auto") s = s.parentElement;
        return { stage: s?.scrollWidth ?? NaN, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
  // 미끄러짐을 출발 자리(왼쪽 화면 밖)에 멈춰 재고, 끝까지 보낸 뒤 다시 잰다. 끝까지 채워 두는 애니메이션이라 끝난 뒤에도 잡힌다
  const pausedAtStart = await letter.evaluate((el) => {
    const slides = el.getAnimations();
    for (const a of slides) {
      a.pause();
      a.currentTime = 0;
    }
    return slides.length;
  });
  expect(pausedAtStart).toBeGreaterThan(0);
  const sliding = await scrollWidth();
  expect(Number.isFinite(sliding.stage)).toBe(true);
  expect(sliding.page).toBeLessThanOrEqual(0);
  await letter.evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  expect(sliding).toEqual(await scrollWidth());
});

for (const lang of ["ko", "en", "ja"] as const) {
  test(`말풍선 AC-2 320 폭에서 처음 열면 말풍선 전체가 화면 안에 있다(${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`/${lang}/app`);
    await ready(page);
    const firstLine = messages[lang].today.bubble.welcome.split("\n")[0]!;
    const bubble = page.getByRole("region", { name: messages[lang].today.stage }).locator("p", { hasText: firstLine });
    await expect(bubble).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const box = await bubble.boundingBox();
    if (!box) throw new Error("말풍선이 화면에 없다");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    // 위로도 잘리지 않는다: 말풍선 윗선 바로 안쪽에 보이는 것이 말풍선이다
    const topVisible = await bubble.evaluate((el, y) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, y));
    }, box.y + 4);
    expect(topVisible).toBe(true);
  });
}

test("단골 카드 AC-8 AC-10 375×812에서 첫 답장을 닫으면 탭 바 위에 카드가 오고, 끝까지 내리면 본문이 카드에 가리지 않으며, axe 위반이 없다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ko/app");
  await ready(page);
  await record(page, "좋아");
  await page.getByRole("button", { name: /후미의 답장이 왔어요/ }).click();
  await expect(page.getByRole("dialog", { name: "후미의 답장" })).toBeVisible();
  await page.keyboard.press("Escape");
  const card = page.getByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
  await expect(card).toBeInViewport({ ratio: 1 });
  const nav = (await page.getByRole("navigation").last().boundingBox())!;
  expect((await card.boundingBox())!.y + (await card.boundingBox())!.height).toBeLessThanOrEqual(nav.y);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  // 빈자리와 화면 읽기 전용 글을 뺀 본문의 마지막 칸은 끝까지 내렸을 때 카드 위에서 끝난다
  const overlap = await card.evaluate((el) => {
    let last = el.previousElementSibling;
    while (last && (last.getAttribute("aria-hidden") === "true" || last.getBoundingClientRect().height <= 1)) last = last.previousElementSibling;
    return last!.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
  });
  expect(overlap).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await card.getByRole("button", { name: "닫기" }).click();
  await expect(card).toHaveCount(0);
  // 카드는 누르자마자 걷히고 닫은 것은 뒤이어 저장된다. 저장이 끝난 뒤 새로고침해야 다시 오지 않음을 본다
  await expect.poll(() => dangolNudgeClosedSaved(page)).toBe(true);
  await page.reload();
  await ready(page);
  await expect(page.getByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeVisible();
  await expect(card).toHaveCount(0);
});
