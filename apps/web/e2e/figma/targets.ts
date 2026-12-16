import type { Locator, Page } from "@playwright/test";

/**
 * 웹 화면을 Figma 정본과 대조할 대상. 화면 코드와 Figma 노드를 기계가 읽게 잇는 곳은 여기 하나다.
 * 이 파일은 스냅샷 스크립트(`scripts/figma-snapshot.mjs`, Node가 타입을 지우고 읽는다)와 E2E(`e2e/figma.spec.ts`)가 함께 읽으므로
 * 타입 밖의 TypeScript 문법(enum 등)과 다른 모듈 import를 쓰지 않는다.
 * 절차와 설계는 `docs/specs/007-figma-drift-check/spec.md`.
 */

export const FIGMA_FILE_KEY = "fpmFGPNrWdvxX04iJc8Kmq";
/** Figma 프레임 폭이자 검사 화면 폭 */
export const FRAME_WIDTH = 375;

/**
 * 대조할 속성.
 * x(왼쪽), right(오른쪽 끝), cx(가로 가운데)는 화면(프레임) 왼쪽에서, y는 대상의 기준 노드 위에서 잰다. 기준 노드는 y를 대조하지 않는다.
 * 가운데 맞춘 글자는 cx, 오른쪽 맞춘 글자는 right로 대조하면 글자 폭이 조금 달라도 자리를 본다.
 * fill은 상자의 배경색, stroke와 strokeWidth는 테두리, color는 글자색이다
 */
export type FigmaProp = "x" | "right" | "cx" | "y" | "w" | "h" | "fill" | "stroke" | "strokeWidth" | "color" | "fontSize" | "fontWeight";
export const POSITION_PROPS: readonly FigmaProp[] = ["x", "right", "cx", "y", "w", "h"];

/**
 * 화면 요소를 재는 방식.
 * - box: 요소의 상자와 배경·테두리
 * - text: 글자 범위의 가로 범위와, 글자 세로 가운데에서 line-height만큼의 상자(Figma 글자 상자와 같다)
 * - edgeLeft: 요소의 왼쪽 테두리를 1px 막대 노드로 본다(세로선이 이웃 칸의 테두리인 경우)
 * - edgeBottom: 요소의 아래 테두리를 가로 막대 노드로 본다(머리 아래 선)
 */
export type MeasureKind = "box" | "text" | "edgeLeft" | "edgeBottom";

export interface FigmaNodeCheck {
  /** Figma 노드 ID */
  id: string;
  kind: MeasureKind;
  props: FigmaProp[];
  find: (page: Page) => Locator;
  /** 대조에서 뺀 속성이나 accept가 있으면 그 이유. accept를 쓰면 반드시 적는다 */
  note?: string;
  /**
   * 화면이 Figma와 일부러 다른 값. 문서(`docs/design/`)에 근거가 있을 때만 쓰고 note에 근거를 적는다.
   * 검사는 화면이 이 값인지 보고, 표에는 Figma 값과 함께 "예외"로 보인다
   */
  accept?: Partial<Record<FigmaProp, string | number>>;
}

/** 앱 대상의 가짜 스토어 상태 */
export interface AppState {
  /** 연간 구독 단골 권한이 있다 */
  dangol?: boolean;
  /** false면 연간 체험 자격이 없다(이미 쓴 계정) */
  trial?: boolean;
  /** 결제 버튼을 눌렀을 때 스토어의 답. failed는 스토어 오류다 */
  purchase?: "purchased" | "pending" | "cancelled" | "failed";
  /** 지금 홈 화면 아이콘의 대체 아이콘 이름(`APP_ICONS`의 값). 없으면 기본 아이콘이다 */
  appIcon?: string;
}

export interface FigmaTarget {
  /** 스냅샷 파일 이름(영문 소문자와 -) */
  name: string;
  /** 위치를 대조하는 노드가 들어 있는 프레임 */
  frame: string;
  /** 검사할 화면 경로 */
  path: string;
  /**
   * 화면을 띄우는 빌드. 없으면 웹 빌드다. app이면 앱용 정적 빌드를 iOS 앱처럼 띄워(가짜 결제 플러그인) 앱에서만 열리는 화면을 본다.
   * app 대상은 `e2e:app`(playwright.app.config.ts)만 돌린다. 정적 빌드라 경로 끝에 /를 붙인다
   */
  build?: "app";
  /** 앱 대상의 가짜 스토어 상태(`e2e/figma/appBridge.ts`). 없으면 연간 체험 자격이 있는 무료 계정이고 결제는 취소된다 */
  app?: AppState;
  /**
   * 이 화면의 모양을 정하는 소스 폴더(저장소 루트 기준). 이 안의 CSS·TSX가 바뀐 PR에서만 이 대상을 돌린다(`scripts/figma-affected.mjs`).
   * 토큰, 공용 화면 부품, 앱 레이아웃은 모든 대상에 걸리므로 적지 않는다
   */
  sources: string[];
  /** y를 잴 때 0으로 삼는 노드(nodes의 열쇠) */
  origin: string;
  /** 붙인 이미지로 남길 세로 범위. 기준 노드 위에서 위아래로 몇 px까지인가 */
  capture: { above: number; below: number };
  /** 화면을 여는 기기 시각(ISO). 없으면 `DEFAULT_NOW`. Figma 프레임의 시간대 모습에 맞춘다 */
  now?: string;
  /** 화면을 연 뒤 Figma 프레임과 같은 상태로 만든다(기분 고르기, 답장 닫기 등). 화면에서 사람이 하듯 누른다 */
  prepare?: (page: Page) => Promise<void>;
  nodes: Record<string, FigmaNodeCheck>;
}

/** Figma 마당 프레임의 시각(낮 1:30) */
export const DEFAULT_NOW = "2026-12-14T13:30:00+09:00";

const TEXT: FigmaProp[] = ["x", "y", "w", "h", "color", "fontSize", "fontWeight"];
/** 글자가 Figma 예시와 다른 노드(값, 다른 낱말)는 폭을 대조하지 않는다 */
const TEXT_NO_W: FigmaProp[] = ["x", "y", "h", "color", "fontSize", "fontWeight"];
/** 칸 아래 가운데 맞춘 이름 */
const TEXT_CENTER: FigmaProp[] = ["cx", "y", "w", "h", "color", "fontSize", "fontWeight"];
/**
 * Figma 그림에 변수 대신 손으로 칠한 색을 토큰 색으로 읽는다(`docs/design/design-system.md` 1 시각).
 * 새 후미 페이지의 본문 글자 #2e2620·#2e261f는 color.ink(#111111), 카드 테두리 #e4ded6은 color.line(#e6e6e6), 고르는 칸 테두리 #e0d9cf는 color.fold(#d9d3c8)로 구현한다.
 * 보조 글자 #6b6159는 기존 토큰 color.ink-warm(#6b5e55)과 같은 색으로 본다(색 허용 안)
 */
export const FIGMA_COLOR_AS_TOKEN: Record<string, string> = { "#2e2620": "#111111", "#2e261f": "#111111", "#e4ded6": "#e6e6e6", "#e0d9cf": "#d9d3c8" };

const DIVIDER_NOTE = "세로선은 바깥 테두리 안쪽에만 그린다. Figma 세로선은 위아래 1px이 같은 색 테두리와 겹쳐 보이는 모양이 같아 y와 h는 뺀다";
/** Figma 버튼 줄은 오른쪽 끝이 356으로 다른 줄(359)보다 3px 안쪽이다. 화면은 좌우 여백 16(디자인 기준 5 무대)의 내용 폭 끝에 맞춘다 */
const ROW_END = { accept: { x: 250 }, note: "Figma 버튼 줄 오른쪽 끝(356)이 다른 줄(359)과 어긋나 화면은 디자인 기준 5 무대의 좌우 여백 16 끝에 맞춘다" };
/**
 * Figma 오늘 C 프레임에는 우표를 고른 뒤 보이는 질문 줄(requirements의 기록 FR)이 없고, 쉬기와 보내기 버튼이 누르는 영역 44(NFR 접근성)보다 낮다.
 * 그래서 한 줄 칸 아래 줄들의 세로 자리와 보내기 높이는 대조하지 않고, 쉬기는 다른 줄처럼 내용 폭 끝(359)에 맞춘다
 */
const COMPOSE_ROWS = { note: "Figma 오늘 C 프레임에 질문 줄이 없고 버튼이 누르는 영역 44보다 낮아(requirements 기록 FR, NFR 접근성) 세로 자리는 빼고, 쉬기는 내용 폭 끝 359에 맞춘다" };
/** Figma 글자 상자가 글자보다 넓은 고정 폭이라 폭은 대조하지 않는다 */
const FIXED_WIDTH = { note: "Figma 글자 상자가 글자보다 넓은 고정 폭(카드와 시트 안 폭)이라 폭은 빼고 왼쪽 끝과 줄 높이로 본다" };
/** 오늘 탭에서 기분을 골라 보내고, 답장 시트를 펴서 닫는다(첫 답장 뒤 작은 카드가 오는 상태) */
async function sendAndCloseReply(page: Page) {
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).click();
  await page.getByRole("dialog", { name: /의 답장$/ }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: /의 답장$/ }).waitFor({ state: "detached" });
}
const nudge = (page: Page) => page.getByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
const dangolSheet = (page: Page) => page.getByRole("dialog", { name: "단골은 앱에서 열려요" });
const settingsHead = (page: Page) => page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: "설정" }) });
const boxHead = (page: Page) => page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: "단골 상자" }) });
const emoticonHead = (page: Page) => page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: "이모티콘" }) });
const emoticonCell = (page: Page, name: string) => page.getByRole("list").getByRole("button", { name, exact: true });
const giftSheet = (page: Page) => page.getByRole("dialog", { name: "겨울 선물이 도착했어요" });
const boxItem = (page: Page, i: number) => page.getByRole("list").getByRole("listitem").nth(i);
const boxCell = (page: Page, i: number) => boxItem(page, i).locator("> span").first();
const boxName = (page: Page, i: number) => boxItem(page, i).locator("> span").last();
/**
 * Figma 단골 상자(체험 끝)와 같은 상자를 기기 저장소에 넣는다: 베레모, 노란 목도리, 눈 오는 마당을 입던 채 체험이 끝났고
 * 잠옷 고깔, 벚꽃 마당, 방울 모자도 골라 봤다. 웹은 단골이 될 수 없어 저장소에 바로 쓰고 다시 연다
 */
async function fillBox(page: Page) {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("app-data");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const profiles = await new Promise<Record<string, unknown>[]>((res, rej) => {
      const r = db.transaction("profiles").objectStore("profiles").getAll();
      r.onsuccess = () => res(r.result as Record<string, unknown>[]);
      r.onerror = () => rej(r.error);
    });
    const profile = profiles[0]!;
    const yard = { ...(profile.yard as object), tried: ["nightcap", "blossom", "hat", "beret", "scarf", "snow"], wear: { head: "beret", neck: "scarf", yard: "snow" } };
    await new Promise((res, rej) => {
      const tx = db.transaction("profiles", "readwrite");
      tx.objectStore("profiles").put({ ...profile, yard });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.reload();
  await page.getByRole("listitem").nth(5).waitFor();
}
const accountGroup = (page: Page) => page.getByRole("region", { name: "계정" });
const paywall = (page: Page) => page.getByRole("dialog", { name: "단골이 되면 후미네 마당이 북적여요" });
const plans = (page: Page) => paywall(page).getByRole("region", { name: "요금제" });
const planCard = (page: Page, name: string) => plans(page).getByRole("radio", { name: new RegExp(`^${name}`) });
/** 앱에서 꾸미기 잠금 칸을 눌러 단골 결제 화면을 연다(웹이면 단골 시트가 열리는 같은 입구) */
async function openPaywall(page: Page) {
  await page.getByRole("button", { name: "이모티콘 단골에게 열려요" }).click();
  await plans(page).getByRole("radio").first().waitFor();
}
/** 손글씨 글꼴은 글자 상자 높이가 Figma와 달라, 글자가 같은 높이여도 상자 위 끝이 2px쯤 다르다 */
const HAND_TEXT = "손글씨 글꼴의 글자 상자 높이가 Figma와 달라 y는 빼고 가운데 x로 본다. 세로 자리는 붙인 이미지로 본다";
/** 혜택 카드가 한 화면에 다 보이게 화면을 길게 늘려 결제 화면을 연다 */
async function openPaywallTall(page: Page) {
  await page.setViewportSize({ width: FRAME_WIDTH, height: 2700 });
  await openPaywall(page);
}
const benefit = (page: Page, title: string) => paywall(page).getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
/** 혜택 그림에 얹은 글 한 줄 */
const artText = (page: Page, card: string, text: string) => benefit(page, card).locator("svg").getByText(text, { exact: true });
const decoTab = (page: Page, name: string) => page.getByRole("tab", { name });
const decoPanel = (page: Page) => page.getByRole("tabpanel");
const decoCell = (page: Page, name: RegExp) => decoPanel(page).getByRole("button", { name });
const decoName = (page: Page, name: RegExp, text: string) => decoCell(page, name).getByText(text, { exact: true });
/** 꾸미기 화면 머리는 디자인 기준 7절(Figma 256:24507)의 화면 이동 머리라 옛 Figma 꾸미기 프레임의 가운데 제목은 대조하지 않는다 */
const DECO_BOX: FigmaProp[] = ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"];
/** Figma 꾸미기 탭(110)과 칸(108) 줄은 오른쪽 끝이 354, 356에서 끝난다. 화면은 내용 폭 343을 셋으로 나눈다(디자인 기준 6 꾸미기 화면) */
const DECO_GRID = "Figma 탭과 칸 줄이 내용 폭 끝(359)보다 안쪽에서 끝나 화면은 내용 폭을 셋으로 나눈다(디자인 기준 6 꾸미기 화면). 둘째, 셋째 열은 그만큼 오른쪽에 온다";
/** 고른 칸 이름은 굵다(단골 프레임 252:9163). 무료 프레임은 고른 '없음'이 보통 굵기로 남아 있다 */
const DECO_PICKED = "고른 칸 이름은 굵다(디자인 기준 6 꾸미기 화면, 단골 프레임 252:9163). 무료 프레임은 고른 '없음'이 보통 굵기로 그려져 있다";
/** 결제 화면을 열고 요금제를 고른다 */
const pickPlan = (plan: string) => async (page: Page) => {
  await openPaywall(page);
  await planCard(page, plan).click();
};
/** 연간을 골라 결제 버튼을 누른다(가짜 스토어의 결제 답이 화면에 온다) */
async function buyYearly(page: Page) {
  await pickPlan("연간")(page);
  await plans(page).getByRole("button", { name: /시작하기$/ }).click();
}
/** 첫 친구 다음 날 결제 화면. 제목이 그날 말이라 이름이 다르다 */
const friendPaywall = (page: Page) => page.getByRole("dialog", { name: /^매일 친구가 놀러 오는 마당/ });
const welcome = (page: Page) => page.getByRole("dialog", { name: "단골이 되었어요" });
/** 요금제 칸은 첫 화면(116)이 아니라 세 줄이 테두리에 닿지 않는 전체 스크롤 판(252:5194)의 높이 134를 쓴다(디자인 기준 6 결제 화면). 칸 아래는 그만큼(18) 내려온다 */
const PLAN_TALL = "요금제 칸 높이는 252:5194의 134라 첫 화면보다 18 높고 그 아래가 18 내려온다(디자인 기준 6 결제 화면)";
const PLAN_PICKED = "연간이 골라진 채 열려(requirements FR-BILLING-04) 고르기 전 테두리는 대조하지 않는다. 고른 모습은 paywall-yearly가 본다";
const planTall = (accept: NonNullable<FigmaNodeCheck["accept"]>) => ({ accept, note: PLAN_TALL });
const PAY_SOURCES = ["apps/web/src/entities/dangol/"];
const DECO_SOURCES = ["apps/web/src/features/decorate/", "apps/web/src/entities/pet/", "apps/web/src/entities/dangol/"];
/** 단골 마당은 후미를 만난 뒤에 열린다. 오늘 탭에서 한 번 보내고 꾸미기 화면으로 간다 */
async function openDecorateAsDangol(page: Page) {
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).waitFor();
  await page.goto("/ko/app/me/decorate/");
}
/** 꾸미기 화면에서 탭을 고르고, 칸이 있으면 눌러 입힌다 */
const pickDeco = (tab: string, cell?: RegExp) => async (page: Page) => {
  await decoTab(page, tab).click();
  if (cell) await decoCell(page, cell).click();
};
const DANGOL_PREVIEW = { accept: { stroke: "#3a1d0e" }, note: "미리보기 테두리는 1px color.brown이다(디자인 기준 6 꾸미기 화면, 무료 프레임 252:10037). 단골 프레임만 손칠 #3d332b로 남아 있다" };
const heartCaption = (page: Page) => page.getByText("후미 마음", { exact: true }).locator("xpath=following-sibling::span[2]");
/** 다른 날의 후미 탭. 같은 배치에서 날마다 바뀌는 것(눌린 행동 칸과 이름, 후미 마음 한 줄, 지금 후미는)만 본다 */
function yardDay(o: {
  name: string;
  frame: string;
  now: string;
  build?: "app";
  app?: AppState;
  path?: string;
  prepare?: (page: Page) => Promise<void>;
  /** 행동 칸 셋(쓰다듬기, 가운데, 우체통)과 눌린 칸 이름, 후미 마음 한 줄, 지금 후미는 제목과 한 줄 */
  ids: { first: string; second: string; activeLabel: [number, string, string]; caption: string; doingTitle: string; doingHint: string };
  /** 눌린 칸 이름의 예외 근거 */
  labelNote?: string;
}): FigmaTarget {
  const [at, labelId, label] = o.ids.activeLabel;
  return {
    name: o.name,
    frame: o.frame,
    path: o.path ?? "/ko/app/me",
    ...(o.build ? { build: o.build } : {}),
    ...(o.app ? { app: o.app } : {}),
    now: o.now,
    sources: ["apps/web/src/features/yard/"],
    origin: "first",
    capture: { above: 12, below: 190 },
    ...(o.prepare ? { prepare: o.prepare } : {}),
    nodes: {
      first: { id: o.ids.first, kind: "box", props: ["x", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => action(p, 0) },
      second: { id: o.ids.second, kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => action(p, 1) },
      activeLabel: { id: labelId, kind: "text", props: TEXT_CENTER, find: (p) => action(p, at).getByText(label, { exact: true }), ...(o.labelNote ? { note: o.labelNote } : {}) },
      caption: { id: o.ids.caption, kind: "text", props: ["right", "y", "h", "color", "fontSize", "fontWeight"], find: (p) => heartCaption(p), note: "후미 마음 한 줄은 그날 상태 문구라 폭 대신 오른쪽 끝을 본다" },
      doingTitle: { id: o.ids.doingTitle, kind: "text", props: TEXT_NO_W, find: (p) => doing(p).locator("p").nth(0) },
      doingHint: { id: o.ids.doingHint, kind: "text", props: TEXT_NO_W, find: (p) => doing(p).locator("p").nth(1) },
    },
  };
}
const LIGHTS_NOTE = "끈 불은 아침에 저절로 켜지고 다시 켜는 버튼은 없다(requirements 후미 탭). 그래서 Figma의 \"불 켜기\" 대신 눌린 \"불 끄기\" 칸 이름을 본다. 두 이름은 글자 수와 폭이 같다";
/** 오늘 탭에서 기분을 골라 보낸다 */
async function sendToday(page: Page) {
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).waitFor();
}
/** 오늘 보내고 후미 탭에서 불을 끈다. 단골 마당은 그 계절 처음 열 때 뜨는 계절 선물 시트를 먼저 닫는다 */
async function sendAndLightsOff(page: Page, yard: string, dangol = false) {
  await sendToday(page);
  await page.goto(yard);
  if (dangol) {
    await page.getByRole("dialog", { name: /선물이 도착했어요$/ }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog", { name: /선물이 도착했어요$/ }).waitFor({ state: "detached" });
  }
  await action(page, 1).click();
  await action(page, 1).and(page.locator('[aria-pressed="true"]')).waitFor();
}
const yardTitle = (page: Page) => page.getByRole("heading", { level: 2, name: "후미네 마당" });
const actions = (page: Page) => page.getByRole("button", { name: /^쓰다듬기/ }).locator("xpath=..");
const action = (page: Page, i: number) => actions(page).locator(":scope > button").nth(i);
const doing = (page: Page) => page.getByRole("heading", { level: 3, name: "지금 후미는" }).locator("xpath=..");
const card = (page: Page) => page.getByRole("region", { name: "후미네 마당이 북적여요" });
const numbers = (page: Page) => page.locator('dl[aria-label="후미네 숫자"]');
const decorate = (page: Page) => page.getByRole("region", { name: "꾸미기" });
const thumb = (page: Page, name: string) => decorate(page).getByRole("link", { name: `${name} 단골에게 열려요` }).locator("span").first();
const thumbName = (page: Page, name: string) => decorate(page).getByRole("link", { name: `${name} 단골에게 열려요` }).getByText(name, { exact: true });

const THUMBS = [
  ["hat", "방울 모자", "252:2574", "252:2586"],
  ["scarf", "노란 목도리", "252:2587", "252:2598"],
  ["beret", "빨간 베레모", "252:2599", "252:2609"],
  ["nightcap", "잠옷 고깔", "252:2610", "252:2623"],
  ["pin", "벚꽃 핀", "252:2624", "252:2639"],
] as const;

const iconHead = (page: Page) => page.locator("header").filter({ has: page.getByRole("heading", { level: 1, name: "앱 아이콘" }) });
const iconChoice = (page: Page, name: string) => page.getByRole("list").getByRole("button", { name, exact: true });
const iconThumb = (page: Page, name: string) => iconChoice(page, name).locator("> span").first();
const iconName = (page: Page, name: string) => iconChoice(page, name).locator("> span").last();
const ICON_SOURCES = ["apps/web/src/features/appIcon/"];
/** Figma 칸 이름은 칸 폭(100) 글 상자에 가운데 맞춘 글이라 폭은 빼고 가운데 자리로 본다 */
const ICON_NAME_NOTE = "Figma 칸 이름은 칸 폭(100) 글 상자에 가운데 맞춘 글이라 폭은 빼고 가운데 자리로 본다";
/** 앱 아이콘 화면은 설정에서 여는 화면 이동이라 머리는 설정 대상(256:24507)과 같다 */
const ICON_TITLE_NOTE = "Figma 뒤로 꺾쇠는 글자 하나(폭 8)라 제목이 28에서 시작한다. 화면은 뒤로 버튼이 누르는 영역 44(NFR 접근성)라 제목이 52에서 시작한다(설정 대상과 같다)";
/** 단골 마당은 후미를 만난 뒤에 열린다. 오늘 탭에서 한 번 보내고 앱 아이콘 화면으로 간다 */
async function openAppIconAsDangol(page: Page) {
  await page.getByRole("radio", { name: "좋아" }).check();
  await page.getByRole("button", { name: "후미에게 보내기" }).click();
  await page.getByRole("button", { name: /답장이 왔어요/ }).waitFor();
  await page.goto("/ko/app/me/settings/icon/");
  await iconChoice(page, "밤").and(page.locator("[aria-pressed=true]")).waitFor();
}

export const FIGMA_TARGETS: FigmaTarget[] = [
  {
    name: "yard-numbers",
    frame: "252:4076",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/"],
    origin: "box",
    capture: { above: 12, below: 90 },
    nodes: {
      box: { id: "252:4078", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => numbers(p) },
      divider1: { id: "252:4079", kind: "edgeLeft", props: ["x", "w", "fill"], find: (p) => numbers(p).locator(":scope > div").nth(1), note: DIVIDER_NOTE },
      divider2: { id: "252:4080", kind: "edgeLeft", props: ["x", "w", "fill"], find: (p) => numbers(p).locator(":scope > div").nth(2), note: DIVIDER_NOTE },
      metLabel: { id: "252:4081", kind: "text", props: TEXT, find: (p) => numbers(p).getByText("만난 지", { exact: true }) },
      metValue: { id: "252:4082", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(0) },
      lengthLabel: { id: "252:4083", kind: "text", props: TEXT, find: (p) => numbers(p).getByText("허리", { exact: true }) },
      lengthValue: { id: "252:4084", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(1) },
      friendsLabel: { id: "252:4085", kind: "text", props: TEXT, find: (p) => numbers(p).getByText("만난 친구", { exact: true }) },
      friendsValue: { id: "252:4086", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(2) },
    },
  },
  {
    name: "yard-decorate",
    frame: "252:2402",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/", "apps/web/src/entities/pet/", "apps/web/src/entities/dangol/"],
    origin: "title",
    capture: { above: 12, below: 132 },
    nodes: {
      title: { id: "252:2572", kind: "text", props: TEXT, find: (p) => decorate(p).getByRole("heading", { name: "꾸미기" }) },
      emoticon: {
        id: "252:2573",
        kind: "text",
        props: ["right", "y", "h", "color", "fontSize", "fontWeight"],
        find: (p) => decorate(p).getByRole("button", { name: /^이모티콘 / }),
        note: "Figma 단골 마당은 '단골', 무료 마당은 잠긴 이모티콘이라 글자가 달라 폭 대신 오른쪽 끝을 본다",
      },
      ...Object.fromEntries(
        THUMBS.flatMap(([key, name, box, label]) => [
          [
            `${key}Thumb`,
            {
              id: box,
              kind: "box",
              props: ["x", "y", "w", "h", "stroke", "strokeWidth"],
              find: (p: Page) => thumb(p, name),
              note: "Figma는 이 노드에 테두리만 두고 바탕은 안쪽 그림 틀에 칠해 바탕은 thumbFill에서 본다",
            } satisfies FigmaNodeCheck,
          ],
          [`${key}Name`, { id: label, kind: "text", props: TEXT_CENTER, find: (p: Page) => thumbName(p, name) } satisfies FigmaNodeCheck],
        ]),
      ),
      thumbFill: { id: "252:2576", kind: "box", props: ["fill"], find: (p) => thumb(p, "방울 모자") },
      // 잠금 딱지는 꾸미기 화면 무료(252:10033)의 것이라 프레임이 달라 색만 본다. 62 칸에는 글자를 빼 크기도 다르다
      lock: { id: "252:10116", kind: "box", props: ["fill"], find: (p) => decorate(p).locator("[data-lock]").first() },
    },
  },
  {
    name: "yard-head",
    frame: "252:4076",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/"],
    origin: "title",
    capture: { above: 12, below: 380 },
    nodes: {
      title: { id: "252:4087", kind: "text", props: TEXT, find: (p) => yardTitle(p) },
      clock: {
        id: "252:4088",
        kind: "text",
        props: ["right", "y", "h", "color", "fontSize", "fontWeight"],
        find: (p) => yardTitle(p).locator("xpath=following-sibling::*//time"),
        accept: { right: 323.08 },
        note: "Figma 마당 판에는 찍기가 없다. 시계 오른쪽에 찍기(마당 찍기 입구)를 두어 시계는 그만큼 왼쪽으로 간다",
      },
      stage: { id: "252:4089", kind: "box", props: ["x", "y", "w", "h"], find: (p) => yardTitle(p).locator("xpath=../following-sibling::*[1]") },
    },
  },
  {
    name: "yard-actions",
    frame: "252:4076",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/"],
    origin: "pet",
    capture: { above: 12, below: 112 },
    nodes: {
      pet: { id: "252:4221", kind: "box", props: ["x", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => action(p, 0) },
      second: { id: "252:4225", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => action(p, 1) },
      mailbox: { id: "252:4229", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => action(p, 2), ...ROW_END },
      petLabel: { id: "252:4224", kind: "text", props: TEXT_CENTER, find: (p) => action(p, 0).getByText("쓰다듬기", { exact: true }) },
      mailboxLabel: { id: "252:4232", kind: "text", props: TEXT_CENTER, find: (p) => action(p, 2).getByText("우체통", { exact: true }), accept: { cx: 304.5 }, note: ROW_END.note },
      heartLabel: { id: "252:4234", kind: "text", props: TEXT, find: (p) => p.getByText("후미 마음", { exact: true }) },
    },
  },
  {
    name: "yard-now",
    frame: "252:4076",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/"],
    origin: "eyebrow",
    capture: { above: 12, below: 180 },
    nodes: {
      eyebrow: { id: "252:4206", kind: "text", props: TEXT, find: (p) => doing(p).getByRole("heading", { name: "지금 후미는" }) },
      doingTitle: { id: "252:4207", kind: "text", props: TEXT_NO_W, find: (p) => doing(p).locator("p").nth(0) },
      doingHint: { id: "252:4208", kind: "text", props: TEXT_NO_W, find: (p) => doing(p).locator("p").nth(1) },
      logTitle: { id: "252:4209", kind: "text", props: TEXT, find: (p) => p.getByRole("heading", { level: 3, name: "오늘 후미네" }) },
      firstWhen: { id: "252:4210", kind: "text", props: TEXT_NO_W, find: (p) => p.getByRole("region", { name: "오늘 후미네" }).getByRole("listitem").first().locator("span").nth(0) },
      firstWhat: { id: "252:4211", kind: "text", props: TEXT_NO_W, find: (p) => p.getByRole("region", { name: "오늘 후미네" }).getByRole("listitem").first().locator("span").nth(1) },
    },
  },
  {
    name: "yard-card",
    frame: "252:4076",
    path: "/ko/app/me",
    sources: ["apps/web/src/features/yard/"],
    origin: "box",
    capture: { above: 12, below: 172 },
    nodes: {
      box: { id: "252:4246", kind: "box", props: ["x", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => card(p) },
      eyebrow: { id: "252:4247", kind: "text", props: TEXT, find: (p) => card(p).getByText("FUMINEKO 단골", { exact: true }) },
      title: { id: "252:4248", kind: "text", props: TEXT, find: (p) => card(p).getByRole("heading", { name: "후미네 마당이 북적여요" }) },
      body: { id: "252:4249", kind: "text", props: TEXT, find: (p) => card(p).locator("p").nth(1) },
      cta: { id: "252:4250", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => card(p).getByRole("button") },
      ctaLabel: { id: "252:4251", kind: "text", props: TEXT_CENTER, find: (p) => card(p).getByRole("button") },
    },
  },
  {
    name: "today-compose",
    frame: "252:5131",
    path: "/ko/app",
    sources: ["apps/web/src/features/today/"],
    origin: "note",
    capture: { above: 12, below: 124 },
    prepare: async (page) => {
      await page.getByRole("radio", { name: "좋아" }).check();
      const note = page.getByRole("textbox", { name: "한 줄 기록" });
      await note.fill("볕이 좋아서 동네 한 바퀴 걸었어");
      await note.blur();
    },
    nodes: {
      note: { id: "252:5135", kind: "box", props: ["x", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => p.getByRole("textbox", { name: "한 줄 기록" }) },
      count: {
        id: "252:5137",
        kind: "text",
        props: ["right", "y", "h", "color", "fontSize", "fontWeight"],
        accept: { color: "#6e6e6e" },
        note: "Figma 글자 수 색 #b2a89e는 흰 칸 위 2.3:1이라 NFR 접근성(본문 4.5:1)에 맞춰 color.ink-3으로 둔다", find: (p) => p.getByRole("textbox", { name: "한 줄 기록" }).locator("xpath=following-sibling::span[1]"),
      },
      rest: { id: "252:5142", kind: "text", props: ["right", "h", "color", "fontSize", "fontWeight"], find: (p) => p.getByRole("button", { name: "오늘은 쉬기" }), ...COMPOSE_ROWS, accept: { right: 359 } },
      send: { id: "252:5138", kind: "box", props: ["x", "w", "fill"], find: (p) => p.getByRole("button", { name: "후미에게 보내기" }), ...COMPOSE_ROWS },
      sendLabel: {
        id: "252:5139",
        kind: "text",
        props: ["cx", "h", "color", "fontSize", "fontWeight"],
        find: (p) => p.getByRole("button", { name: "후미에게 보내기" }),
        accept: { color: "#fcfaf6" },
        note: "주 버튼 글자는 color.primary-ink(바탕 종이색)다(디자인 기준 1 시각)",
      },
    },
  },
  {
    name: "today-nudge",
    frame: "252:5144",
    path: "/ko/app",
    sources: ["apps/web/src/features/today/", "apps/web/src/entities/dangol/"],
    origin: "card",
    capture: { above: 12, below: 132 },
    prepare: sendAndCloseReply,
    nodes: {
      card: { id: "252:5152", kind: "box", props: ["x", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => nudge(p) },
      art: { id: "252:5153", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => nudge(p).locator("div").first() },
      title: { id: "252:5176", kind: "text", props: TEXT_NO_W, find: (p) => nudge(p).locator("p").nth(0), ...FIXED_WIDTH },
      body: { id: "252:5177", kind: "text", props: ["x", "y", "h", "color", "fontSize", "fontWeight"], find: (p) => nudge(p).locator("p").nth(1), ...FIXED_WIDTH },
      cta: { id: "252:5178", kind: "text", props: TEXT, find: (p) => nudge(p).getByRole("button", { name: "단골 혜택 보기" }) },
    },
  },
  {
    name: "dangol-sheet",
    frame: "256:24638",
    path: "/ko/app/me",
    sources: ["apps/web/src/entities/dangol/", "apps/web/src/shared/ui/"],
    origin: "sheet",
    capture: { above: 12, below: 150 },
    prepare: async (page) => {
      await page.getByRole("button", { name: "이모티콘 단골에게 열려요" }).click();
      await dangolSheet(page).waitFor();
    },
    nodes: {
      sheet: {
        id: "256:24816",
        kind: "box",
        props: ["x", "w", "fill"],
        find: (p) => dangolSheet(p),
        note: "검사 빌드는 로그인과 App Store 주소가 없어 두 단계 버튼이 빠지므로 시트 높이(와 화면 아래에 붙은 위 끝)는 대조하지 않는다",
      },
      grip: {
        id: "256:24817",
        kind: "box",
        props: ["y", "w", "h", "fill"],
        find: (p) => dangolSheet(p).locator("[class*='grip']"),
        note: "손잡이는 디자인 기준 7절대로 가운데에 둔다. Figma 손잡이는 왼쪽 24에 붙어 있어 가로 자리는 대조하지 않는다",
      },
      title: { id: "256:24819", kind: "text", props: ["x", "y", "h", "color", "fontSize", "fontWeight"], find: (p) => dangolSheet(p).getByRole("heading", { name: "단골은 앱에서 열려요" }), ...FIXED_WIDTH },
      body: { id: "256:24821", kind: "text", props: ["x", "y", "color", "fontSize", "fontWeight"], find: (p) => dangolSheet(p).getByText(/^앱에서는 후미네 마당에/), ...FIXED_WIDTH },
    },
  },
  {
    name: "settings",
    frame: "256:24507",
    path: "/ko/app/me/settings",
    sources: ["apps/web/src/features/me/"],
    origin: "head",
    capture: { above: 0, below: 160 },
    nodes: {
      head: { id: "256:24508", kind: "box", props: ["x", "w"], find: (p) => settingsHead(p), note: "Figma 머리 높이에는 아래 선(256:24511)이 빠져 있어 높이는 선의 y로 본다" },
      title: {
        id: "256:24510",
        kind: "text",
        props: TEXT,
        find: (p) => settingsHead(p).getByRole("heading", { level: 1, name: "설정" }),
        accept: { x: 52 },
        note: "Figma 뒤로 꺾쇠는 글자 하나(폭 8)라 제목이 28에서 시작한다. 화면은 뒤로 버튼이 누르는 영역 44(NFR 접근성)라 제목이 52에서 시작한다",
      },
      rule: { id: "256:24511", kind: "edgeBottom", props: ["x", "y", "w", "h", "fill"], find: (p) => settingsHead(p) },
      groupName: { id: "256:24514", kind: "text", props: TEXT_NO_W, find: (p) => accountGroup(p).getByRole("heading", { level: 2, name: "계정" }), note: "Figma 묶음 이름은 글자보다 넓은 고정 폭(343)이라 폭은 뺀다" },
      text: { id: "256:24516", kind: "text", props: ["x", "y", "color", "fontSize", "fontWeight"], find: (p) => accountGroup(p).locator("p").first(), note: "웹 E2E는 동기화가 없어 앱의 로그인 전 안내 대신 이 브라우저에만 저장된다는 안내가 보인다. 글이 달라 폭과 줄 수(높이)는 뺀다" },
    },
  },
  {
    name: "paywall-head",
    frame: "252:6680",
    path: "/ko/app/me/",
    build: "app",
    sources: ["apps/web/src/entities/dangol/"],
    origin: "rule",
    capture: { above: 60, below: 300 },
    prepare: openPaywall,
    nodes: {
      rule: { id: "252:6684", kind: "edgeBottom", props: ["x", "w", "h", "fill"], find: (p) => paywall(p).locator("header") },
      restore: { id: "252:6682", kind: "text", props: ["right", "y", "w", "h", "color", "fontSize", "fontWeight"], find: (p) => paywall(p).getByRole("button", { name: "구매 복원" }) },
      eyebrow: { id: "252:6685", kind: "text", props: TEXT, find: (p) => paywall(p).getByText("FUMINEKO 단골", { exact: true }) },
      title: { id: "252:6686", kind: "text", props: TEXT, find: (p) => paywall(p).getByRole("heading", { level: 2 }) },
      lead: { id: "252:6687", kind: "text", props: TEXT_NO_W, note: "Figma 글 상자가 글보다 넓은 고정 폭(327)이라 폭은 뺀다", find: (p) => paywall(p).getByRole("heading", { level: 2 }).locator("xpath=following-sibling::p[1]") },
      hero: { id: "252:6688", kind: "box", props: ["x", "y", "w"], find: (p) => paywall(p).locator("img").first(), note: "대표 무대는 Figma 그림을 옮긴 이미지라 테두리는 그림 안에 있고, 아래 끝은 밑에 붙는 결제 칸에 가려 높이는 붙인 이미지로 본다" },
    },
  },
  {
    name: "paywall-benefits",
    frame: "252:5194",
    path: "/ko/app/me/",
    build: "app",
    sources: ["apps/web/src/entities/dangol/"],
    origin: "heading",
    capture: { above: 10, below: 1290 },
    prepare: openPaywallTall,
    nodes: {
      heading: { id: "252:5347", kind: "text", props: ["x", "y", "w", "color", "fontSize", "fontWeight"], find: (p) => paywall(p).getByRole("heading", { level: 3 }) },
      decorate: { id: "252:5713", kind: "box", props: ["x", "y", "w", "h"], find: (p) => benefit(p, "후미를 꾸며요") },
      themes: { id: "252:5800", kind: "box", props: ["x", "y", "w", "h"], find: (p) => benefit(p, "마당 테마") },
      widgets: { id: "252:6053", kind: "box", props: ["x", "y", "w", "h"], find: (p) => benefit(p, "위젯") },
      hat: { id: "252:5726", kind: "box", props: ["x", "y"], find: (p) => artText(p, "후미를 꾸며요", "방울 모자") },
      ribbonSeason: { id: "252:5797", kind: "box", props: ["x", "y"], find: (p) => artText(p, "후미를 꾸며요", "언제나").last() },
      giftKeep: { id: "252:6038", kind: "box", props: ["x", "y"], find: (p) => artText(p, "계절 선물", "결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요") },
      cutGreat: { id: "252:20698", kind: "box", props: ["cx"], find: (p) => artText(p, "이모티콘 20컷", "최고야!"), note: HAND_TEXT },
      cutLove: { id: "252:20599", kind: "box", props: ["cx"], find: (p) => artText(p, "이모티콘 20컷", "좋아해"), note: HAND_TEXT },
      weekTitle: { id: "252:21090", kind: "box", props: ["x", "y"], find: (p) => artText(p, "위젯", "이번 주") },
      weekLastDay: { id: "252:21123", kind: "box", props: ["cx", "y"], find: (p) => artText(p, "위젯", "8") },
      cardLine: { id: "252:19257", kind: "box", props: ["cx"], find: (p) => artText(p, "마당 찍기 카드", "포테가 놀러 와서"), note: HAND_TEXT },
    },
  },
  {
    name: "paywall-plans",
    frame: "252:6680",
    path: "/ko/app/me/",
    build: "app",
    sources: ["apps/web/src/entities/dangol/"],
    origin: "panel",
    capture: { above: 2, below: 300 },
    prepare: openPaywall,
    nodes: {
      panel: {
        id: "252:7917",
        kind: "box",
        props: ["x", "w", "h", "fill"],
        find: (p) => plans(p),
        accept: { h: 305 },
        note: "Figma 결제 칸 아래 34는 iPhone 홈 막대 자리다. 화면은 아래를 홈 막대 자리와 12 중 큰 쪽만큼 띄워(디자인 기준 6 결제 화면) 홈 막대가 없는 검사 화면에서는 21 낮고, 요금제 칸은 18 높다",
      },
      yearly: { id: "252:7918", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => planCard(p, "연간"), accept: { h: 134 }, note: `${PLAN_TALL}. ${PLAN_PICKED}` },
      yearlyName: { id: "252:7919", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText("연간", { exact: true }) },
      yearlyPrice: { id: "252:7920", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText("39,000원", { exact: true }) },
      dot: { id: "252:7923", kind: "box", props: ["x", "y", "w", "h"], find: (p) => planCard(p, "연간").locator("span[aria-hidden]").first(), note: PLAN_PICKED },
      badge: { id: "252:7921", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => planCard(p, "연간").getByText("7일 무료", { exact: true }) },
      yearlyLead: { id: "252:7924", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText("7일 무료 체험 뒤 결제", { exact: true }) },
      yearlyRenew: { id: "252:7925", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText("1년마다 자동 갱신", { exact: true }) },
      perMonth: { id: "252:7926", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText(/꼴$/) },
      monthly: { id: "252:7927", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => planCard(p, "월간"), ...planTall({ h: 134 }) },
      monthlyPrice: { id: "252:7929", kind: "text", props: TEXT, find: (p) => planCard(p, "월간").getByText("4,900원", { exact: true }) },
      lifetime: { id: "252:7933", kind: "text", props: TEXT, find: (p) => plans(p).getByRole("button", { name: /^평생 단골/ }), ...planTall({ y: 156 }) },
      notes: { id: "252:7937", kind: "text", props: TEXT_NO_W, find: (p) => plans(p).locator("p").filter({ hasText: /자동 갱신돼요/, visible: true }), ...planTall({ y: 238 }) },
      terms: { id: "252:7938", kind: "text", props: TEXT, find: (p) => plans(p).getByRole("link", { name: "이용약관" }), ...planTall({ y: 278 }) },
      privacy: { id: "252:7940", kind: "text", props: TEXT, find: (p) => plans(p).getByRole("link", { name: "개인정보처리방침" }), ...planTall({ y: 278 }) },
    },
  },
  {
    name: "decorate-free",
    frame: "252:10033",
    path: "/ko/app/me/decorate",
    sources: ["apps/web/src/features/decorate/", "apps/web/src/entities/pet/"],
    origin: "preview",
    capture: { above: 2, below: 712 },
    nodes: {
      preview: { id: "252:10037", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => p.getByRole("img", { name: "꾸미기 미리보기" }) },
      tabHead: { id: "252:10094", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "머리"), accept: { w: 111.67 }, note: DECO_GRID },
      tabHeadLabel: { id: "252:10095", kind: "text", props: TEXT, find: (p) => decoTab(p, "머리") },
      tabNeck: { id: "252:10096", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "목"), accept: { x: 131.67, w: 111.67 }, note: DECO_GRID },
      tabNeckLabel: { id: "252:10097", kind: "text", props: TEXT, find: (p) => decoTab(p, "목"), accept: { x: 181 }, note: DECO_GRID },
      none: { id: "252:10100", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^없음$/) },
      noneName: { id: "252:10104", kind: "text", props: TEXT, find: (p) => decoName(p, /^없음$/, "없음"), accept: { fontWeight: 700 }, note: DECO_PICKED },
      hat: { id: "252:10105", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^방울 모자/) },
      beretName: { id: "252:10129", kind: "text", props: TEXT, find: (p) => decoName(p, /^빨간 베레모/, "빨간 베레모"), accept: { x: 258 }, note: DECO_GRID },
      badge: { id: "252:10116", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => decoPanel(p).locator("[data-lock]").first(), accept: { x: 194.6 }, note: DECO_GRID },
      badgeText: { id: "252:10120", kind: "text", props: TEXT, find: (p) => decoPanel(p).locator("[data-lock]").first(), accept: { x: 211.6 }, note: DECO_GRID },
      nightcap: { id: "252:10135", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^잠옷 고깔/) },
      note: { id: "252:10187", kind: "text", props: TEXT, find: (p) => p.getByText(/^단골이 되면 머리, 목, 마당을/) },
      cta: { id: "252:10188", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => p.getByRole("button", { name: "단골 혜택 보기" }) },
      ctaLabel: { id: "252:10189", kind: "text", props: TEXT, find: (p) => p.getByRole("button", { name: "단골 혜택 보기" }), accept: { color: "#fcfaf6" }, note: "주 버튼 글자는 color.primary-ink(바탕 종이색)다(디자인 기준 1 시각)" },
    },
  },
  {
    name: "decorate-free-neck",
    frame: "252:10190",
    path: "/ko/app/me/decorate#neck",
    sources: DECO_SOURCES,
    origin: "preview",
    capture: { above: 2, below: 500 },
    nodes: {
      preview: { id: "252:10194", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => p.getByRole("img", { name: "꾸미기 미리보기" }) },
      tabNeck: { id: "252:10253", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "목"), accept: { x: 131.67, w: 111.67 }, note: DECO_GRID },
      tabNeckLabel: { id: "252:10254", kind: "text", props: TEXT, find: (p) => decoTab(p, "목"), accept: { x: 181 }, note: DECO_GRID },
      none: { id: "252:10257", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^없음$/) },
      scarf: { id: "252:10262", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^노란 목도리/), accept: { x: 133.67, w: 109.33 }, note: DECO_GRID },
      greenName: { id: "252:10284", kind: "text", props: TEXT, find: (p) => decoName(p, /^초록 목도리/, "초록 목도리"), accept: { x: 258 }, note: DECO_GRID },
      badge: { id: "252:10271", kind: "box", props: ["y", "w", "h", "fill"], find: (p) => decoPanel(p).locator("[data-lock]").first() },
      note: { id: "252:10290", kind: "text", props: ["x", "w", "h", "color", "fontSize", "fontWeight"], find: (p) => p.getByText(/^단골이 되면 머리, 목, 마당을/), note: "칸 줄 아래 안내의 세로 자리는 디자인 기준 6 꾸미기 화면(무료 두 줄 안내는 칸 아래 22)을 따른다. 목 탭 무료 프레임은 안내와 버튼이 화면 아래에 따로 놓인 옛 배치다" },
    },
  },
  {
    name: "decorate-dangol",
    frame: "252:9163",
    path: "/ko/app/",
    build: "app",
    app: { dangol: true },
    sources: DECO_SOURCES,
    origin: "preview",
    capture: { above: 2, below: 630 },
    prepare: async (page) => {
      await openDecorateAsDangol(page);
      await pickDeco("머리", /^방울 모자/)(page);
    },
    nodes: {
      preview: { id: "252:9167", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => p.getByRole("img", { name: "꾸미기 미리보기" }), ...DANGOL_PREVIEW },
      tabHead: { id: "252:9239", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "머리"), accept: { w: 111.67 }, note: DECO_GRID },
      tabHeadLabel: { id: "252:9240", kind: "text", props: TEXT, find: (p) => decoTab(p, "머리") },
      none: { id: "252:9245", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^없음$/) },
      noneName: { id: "252:9249", kind: "text", props: TEXT, find: (p) => decoName(p, /^없음$/, "없음") },
      hat: { id: "252:9250", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^방울 모자/), accept: { x: 133.67, w: 109.33 }, note: DECO_GRID },
      hatName: { id: "252:9260", kind: "text", props: TEXT, find: (p) => decoName(p, /^방울 모자/, "방울 모자"), accept: { x: 141.67 }, note: DECO_GRID },
      nightcap: { id: "252:9270", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^잠옷 고깔/) },
      note: { id: "252:9307", kind: "text", props: TEXT, find: (p) => p.getByText("고르면 바로 마당에 입혀져요.", { exact: true }) },
    },
  },
  {
    name: "decorate-dangol-neck",
    frame: "252:9627",
    path: "/ko/app/",
    build: "app",
    app: { dangol: true },
    sources: DECO_SOURCES,
    origin: "preview",
    capture: { above: 2, below: 480 },
    prepare: async (page) => {
      await openDecorateAsDangol(page);
      await pickDeco("목", /^노란 목도리/)(page);
    },
    nodes: {
      preview: { id: "252:9631", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => p.getByRole("img", { name: "꾸미기 미리보기" }), ...DANGOL_PREVIEW },
      tabNeck: { id: "252:9705", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "목"), accept: { x: 131.67, w: 111.67 }, note: DECO_GRID },
      none: { id: "252:9709", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^없음$/) },
      scarf: { id: "252:9714", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^노란 목도리/), accept: { x: 133.67, w: 109.33 }, note: DECO_GRID },
      scarfName: { id: "252:9722", kind: "text", props: TEXT, find: (p) => decoName(p, /^노란 목도리/, "노란 목도리"), accept: { x: 141.67 }, note: DECO_GRID },
      note: { id: "252:9732", kind: "text", props: TEXT, find: (p) => p.getByText("고르면 바로 마당에 입혀져요.", { exact: true }) },
    },
  },
  {
    name: "decorate-dangol-yard",
    frame: "252:9733",
    path: "/ko/app/",
    build: "app",
    app: { dangol: true },
    sources: DECO_SOURCES,
    origin: "preview",
    capture: { above: 2, below: 480 },
    prepare: async (page) => {
      await openDecorateAsDangol(page);
      await pickDeco("마당", /^눈 오는 마당/)(page);
    },
    nodes: {
      preview: { id: "252:9737", kind: "box", props: ["x", "w", "h", "stroke", "strokeWidth"], find: (p) => p.getByRole("img", { name: "꾸미기 미리보기" }), ...DANGOL_PREVIEW },
      tabYard: { id: "252:9813", kind: "box", props: DECO_BOX, find: (p) => decoTab(p, "마당"), accept: { x: 247.33, w: 111.67 }, note: DECO_GRID },
      basic: { id: "252:9815", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^기본 마당/) },
      basicThumb: { id: "252:9816", kind: "box", props: ["x", "y", "w", "h"], find: (p) => decoCell(p, /^기본 마당/).locator("span").first() },
      basicName: { id: "252:9873", kind: "text", props: TEXT, find: (p) => decoName(p, /^기본 마당/, "기본 마당") },
      snow: { id: "252:9874", kind: "box", props: DECO_BOX, find: (p) => decoCell(p, /^눈 오는 마당/), accept: { x: 133.67, w: 109.33 }, note: DECO_GRID },
      snowName: { id: "252:9947", kind: "text", props: TEXT, find: (p) => decoName(p, /^눈 오는 마당/, "눈 오는 마당"), accept: { x: 141.67 }, note: DECO_GRID },
      note: { id: "252:10032", kind: "text", props: TEXT, find: (p) => p.getByText("눈 오는 마당은 겨울 계절 선물이에요.", { exact: true }) },
    },
  },
  {
    name: "paywall-yearly",
    frame: "256:21668",
    path: "/ko/app/me/",
    build: "app",
    sources: PAY_SOURCES,
    origin: "panel",
    capture: { above: 2, below: 300 },
    prepare: pickPlan("연간"),
    nodes: {
      panel: { id: "256:22809", kind: "box", props: ["x", "w", "fill"], find: (p) => plans(p) },
      yearly: { id: "256:22810", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => planCard(p, "연간"), ...planTall({ h: 134 }) },
      dot: { id: "256:22815", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke"], find: (p) => planCard(p, "연간").locator("span[aria-hidden]").first() },
      monthly: { id: "256:22819", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => planCard(p, "월간"), ...planTall({ h: 134 }) },
      monthlyPrice: { id: "256:22821", kind: "text", props: TEXT, find: (p) => planCard(p, "월간").getByText("4,900원", { exact: true }) },
      cta: { id: "256:22827", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => plans(p).getByRole("button", { name: "7일 무료로 시작하기" }), ...planTall({ y: 184 }) },
      ctaLabel: { id: "256:22828", kind: "text", props: TEXT, find: (p) => plans(p).getByRole("button", { name: "7일 무료로 시작하기" }), ...planTall({ y: 195.5 }) },
      notes: { id: "256:22829", kind: "text", props: TEXT_NO_W, find: (p) => plans(p).locator("p").filter({ hasText: /자동 갱신돼요/, visible: true }), ...planTall({ y: 238 }) },
    },
  },
  {
    name: "paywall-no-trial",
    frame: "256:22834",
    path: "/ko/app/me/",
    build: "app",
    app: { trial: false },
    sources: PAY_SOURCES,
    origin: "panel",
    capture: { above: 2, below: 300 },
    prepare: pickPlan("연간"),
    nodes: {
      panel: { id: "256:23975", kind: "box", props: ["x", "w", "fill"], find: (p) => plans(p) },
      yearly: { id: "256:23976", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => planCard(p, "연간"), ...planTall({ h: 134 }) },
      yearlyLead: { id: "256:23982", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText("바로 시작", { exact: true }) },
      perMonth: { id: "256:23984", kind: "text", props: TEXT, find: (p) => planCard(p, "연간").getByText(/꼴$/) },
      monthlyPrice: { id: "256:23987", kind: "text", props: TEXT, find: (p) => planCard(p, "월간").getByText("4,900원", { exact: true }) },
      cta: { id: "256:23993", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => plans(p).getByRole("button", { name: "연간 39,000원으로 시작하기" }), ...planTall({ y: 184 }) },
      ctaLabel: { id: "256:23994", kind: "text", props: TEXT, find: (p) => plans(p).getByRole("button", { name: "연간 39,000원으로 시작하기" }), ...planTall({ y: 195.5 }) },
      notes: { id: "256:23995", kind: "text", props: TEXT_NO_W, find: (p) => plans(p).locator("p").filter({ hasText: /자동 갱신돼요/, visible: true }), ...planTall({ y: 238 }) },
    },
  },
  {
    name: "dangol-welcome",
    frame: "256:24000",
    path: "/ko/app/me/",
    build: "app",
    app: { purchase: "purchased" },
    sources: PAY_SOURCES,
    origin: "dialog",
    capture: { above: 12, below: 240 },
    prepare: async (page) => {
      await buyYearly(page);
      await welcome(page).waitFor();
    },
    nodes: {
      dialog: {
        id: "256:24217",
        kind: "box",
        props: ["x", "w", "fill", "stroke", "strokeWidth"],
        find: (p) => welcome(p),
        note: "검사 빌드는 로그인 설정이 없어 로그인 권유 줄과 로그인 버튼이 빠지므로 창 높이는 대조하지 않는다",
      },
      title: { id: "256:24218", kind: "text", props: TEXT_NO_W, ...FIXED_WIDTH, find: (p) => welcome(p).getByRole("heading", { name: "단골이 되었어요" }) },
      lead: { id: "256:24219", kind: "text", props: TEXT_NO_W, find: (p) => welcome(p).locator("p").first(), note: "결제되는 날은 가짜 스토어의 체험 끝 날이라 글자가 달라 폭은 대조하지 않는다" },
      toYard: {
        id: "256:24222",
        kind: "box",
        props: ["x", "w", "h", "fill"],
        find: (p) => welcome(p).getByRole("button", { name: "마당으로 가기" }),
        accept: { h: 52 },
        note: "대화상자 버튼 높이는 size.button(52)이다(디자인 기준 7 대화상자). 세로 자리는 검사 빌드에 로그인 권유 줄이 없어 대조하지 않는다",
      },
    },
  },
  {
    name: "paywall-friend-day",
    frame: "252:7943",
    path: "/ko/app/",
    build: "app",
    sources: [...PAY_SOURCES, "apps/web/src/features/yard/"],
    origin: "rule",
    capture: { above: 60, below: 160 },
    prepare: async (page) => {
      // 오늘 후미를 만나고, 첫 친구가 온 날(7일째)의 다음 날 후미 탭을 연다
      await page.getByRole("radio", { name: "좋아" }).check();
      await page.getByRole("button", { name: "후미에게 보내기" }).click();
      await page.getByRole("button", { name: /답장이 왔어요/ }).waitFor();
      await page.clock.setFixedTime(new Date("2026-12-21T13:30:00+09:00"));
      await page.goto("/ko/app/me/");
      await friendPaywall(page).waitFor();
    },
    nodes: {
      rule: { id: "252:7947", kind: "edgeBottom", props: ["x", "w", "h", "fill"], find: (p) => friendPaywall(p).locator("header") },
      eyebrow: { id: "252:7948", kind: "text", props: TEXT, find: (p) => friendPaywall(p).getByText("어제 소바가 처음 놀러 왔었죠", { exact: true }) },
      title: { id: "252:7949", kind: "text", props: TEXT_NO_W, ...FIXED_WIDTH, find: (p) => friendPaywall(p).getByRole("heading", { level: 2 }) },
      lead: { id: "252:7950", kind: "text", props: TEXT_NO_W, ...FIXED_WIDTH, find: (p) => friendPaywall(p).getByRole("heading", { level: 2 }).locator("xpath=following-sibling::p[1]") },
      hero: { id: "252:7951", kind: "box", props: ["x", "y", "w"], find: (p) => friendPaywall(p).locator("img").first(), note: "대표 무대는 Figma 그림을 옮긴 이미지라 테두리는 그림 안에 있고, 아래 끝은 밑에 붙는 결제 칸에 가려 높이는 붙인 이미지로 본다" },
    },
  },
  yardDay({
    name: "yard-first-day",
    frame: "256:21276",
    now: "2026-12-14T13:30:00+09:00",
    path: "/ko/app",
    prepare: async (page) => {
      await sendToday(page);
      await page.goto("/ko/app/me");
    },
    ids: { first: "256:21421", second: "256:21425", activeLabel: [0, "256:21424", "쓰다듬기"], caption: "256:21435", doingTitle: "256:21407", doingHint: "256:21408" },
  }),
  yardDay({
    name: "yard-night",
    frame: "252:2666",
    now: "2026-12-14T23:20:00+09:00",
    path: "/ko/app",
    prepare: (page) => sendAndLightsOff(page, "/ko/app/me"),
    labelNote: LIGHTS_NOTE,
    ids: { first: "252:2754", second: "252:2758", activeLabel: [1, "252:2762", "불 끄기"], caption: "252:2778", doingTitle: "252:2734", doingHint: "252:2735" },
  }),
  yardDay({
    name: "yard-dangol-night",
    frame: "252:3864",
    now: "2026-12-14T23:20:00+09:00",
    path: "/ko/app/",
    build: "app",
    app: { dangol: true },
    prepare: (page) => sendAndLightsOff(page, "/ko/app/me/", true),
    labelNote: LIGHTS_NOTE,
    ids: { first: "252:3969", second: "252:3973", activeLabel: [1, "252:3977", "불 끄기"], caption: "252:3993", doingTitle: "252:3955", doingHint: "252:3956" },
  }),
  {
    name: "dangol-box",
    frame: "252:6456",
    path: "/ko/app/me/decorate/box",
    sources: ["apps/web/src/features/decorate/", "apps/web/src/entities/pet/StageScene.tsx", "apps/web/src/entities/pet/StageScene.module.css"],
    origin: "rule",
    capture: { above: 56, below: 500 },
    prepare: fillBox,
    nodes: {
      title: {
        id: "252:6458",
        kind: "text",
        props: ["x", "w", "color", "fontSize", "fontWeight"],
        find: (p) => boxHead(p).getByRole("heading", { level: 1, name: "단골 상자" }),
        accept: { x: 52 },
        note: "화면 이동 머리는 디자인 기준 7절대로 제목이 뒤로 버튼(누르는 영역 44) 오른쪽 52에서 시작한다(설정 256:24510과 같다). 이 프레임은 옛 머리라 제목이 가운데에 있고, 머리 안 세로 자리는 설정 대상이 본다",
      },
      rule: { id: "252:6459", kind: "edgeBottom", props: ["x", "w", "fill"], find: (p) => boxHead(p), note: "머리선 굵기와 높이는 설정 대상(256:24511)이 본다. 이 프레임은 옛 2px 선이라 아래 노드의 y는 선 위 끝에서 잰다" },
      heading: {
        id: "252:6460",
        kind: "text",
        props: TEXT_NO_W,
        find: (p) => p.getByRole("heading", { level: 2, name: "체험 때 고른 옷과 마당을 잘 넣어 뒀어요" }),
        note: "같은 글꼴(Noto Sans KR 700, 18)인데 굵은 글자 스물두 자의 폭이 Figma보다 2.1%(6px) 넓어 글자 폭 허용(2%)을 조금 넘는다. 글꼴 그리기 차이라 폭은 빼고 자리와 줄 높이로 본다",
      },
      lead: { id: "252:6461", kind: "text", props: TEXT, find: (p) => p.getByText("다시 단골이 되면 바로 입힐 수 있어요. 사라지지 않아요.") },
      cell: { id: "252:6462", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => boxCell(p, 0) },
      art: { id: "252:6463", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => boxCell(p, 0).locator("> span").first() },
      worn: { id: "252:6473", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke"], find: (p) => boxCell(p, 0).getByText("입던 것") },
      wornText: { id: "252:6474", kind: "text", props: ["x", "y", "h", "color", "fontSize", "fontWeight"], find: (p) => boxCell(p, 0).getByText("입던 것"), note: "딱지 글자는 딱지 상자 안 글자라 폭은 딱지(worn)에서 본다" },
      name: { id: "252:6475", kind: "text", props: TEXT_CENTER, find: (p) => boxName(p, 0), accept: { cx: 74 }, note: "Figma 상자 칸 이름은 칸마다 왼쪽 자리가 달라(칸 왼쪽에서 14.5, 14, 8) 디자인 기준의 단골 상자대로 칸 가운데에 둔다" },
      lastName: { id: "252:6676", kind: "text", props: TEXT_CENTER, find: (p) => boxName(p, 5), accept: { cx: 298 }, note: "Figma 상자 칸 이름은 칸마다 왼쪽 자리가 달라(칸 왼쪽에서 14.5, 14, 8) 디자인 기준의 단골 상자대로 칸 가운데에 둔다" },
      secondRow: { id: "252:6565", kind: "box", props: ["x", "y"], find: (p) => boxCell(p, 3) },
      thirdColumn: { id: "252:6490", kind: "box", props: ["x", "y"], find: (p) => boxCell(p, 2) },
      note: { id: "252:6677", kind: "text", props: TEXT, find: (p) => p.getByText("계절 선물은 결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요.") },
      cta: {
        id: "252:6678",
        kind: "box",
        props: ["x", "y", "w", "h", "fill"],
        find: (p) => p.getByRole("button", { name: "다시 단골 되기" }),
        accept: { y: 644 },
        note: "버튼은 Figma처럼 화면 위에서 700(아래 66 위)에 붙는다. 이 프레임은 옛 머리(선 위 끝 60)라 선에서 잰 자리가 640이고, 화면은 디자인 기준 7절의 머리(높이 56)라 644다",
      },
    },
  },
  {
    name: "season-gift",
    frame: "252:9549",
    path: "/ko/app/me/",
    build: "app",
    app: { dangol: true },
    sources: ["apps/web/src/features/yard/SeasonGift.tsx", "apps/web/src/features/yard/GiftSheet.tsx", "apps/web/src/features/yard/SeasonGift.module.css", "apps/web/src/entities/pet/StageScene.tsx", "apps/web/src/entities/pet/StageScene.module.css"],
    origin: "title",
    capture: { above: 18, below: 290 },
    prepare: async (p) => {
      await giftSheet(p).waitFor();
    },
    nodes: {
      title: {
        id: "252:9550",
        kind: "text",
        props: TEXT,
        find: (p) => giftSheet(p).getByRole("heading", { name: "겨울 선물이 도착했어요" }),
        accept: { x: 24, w: 195.2, h: 30, fontSize: 20 },
        note: "시트 틀(창 종류 7번의 시트: 안쪽 여백 24, 제목 20, 부제 13 흐린 글)은 다른 시트와 같다. Figma는 틀 없는 카드(여백 20, 제목 18, 부제 12)라 틀이 정하는 값은 예외로 둔다",
      },
      items: { id: "252:9551", kind: "text", props: TEXT_NO_W, find: (p) => giftSheet(p).getByText("방울 모자, 노란 목도리, 눈 오는 마당", { exact: true }), accept: { x: 24, y: 32.5, h: 19, color: "#555555", fontSize: 13 }, note: "Figma 글 상자는 \"테마 색\"까지 적힌 이름이라 폭은 뺀다. 시트 틀(창 종류 7번의 시트: 안쪽 여백 24, 제목 20, 부제 13 흐린 글)은 다른 시트와 같다. Figma는 틀 없는 카드(여백 20, 제목 18, 부제 12)라 틀이 정하는 값은 예외로 둔다" },
      stage: { id: "252:9552", kind: "box", props: ["x", "y", "w"], find: (p) => giftSheet(p).getByRole("img").first(), accept: { x: 24, y: 51.5, w: 327 }, note: "무대는 시트 안쪽 폭을 채운다. 시트 틀(창 종류 7번의 시트: 안쪽 여백 24, 제목 20, 부제 13 흐린 글)은 다른 시트와 같다. Figma는 틀 없는 카드(여백 20, 제목 18, 부제 12)라 틀이 정하는 값은 예외로 둔다" },
      note: {
        id: "252:9624",
        kind: "text",
        props: TEXT,
        find: (p) => giftSheet(p).getByText("결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요", { exact: false }),
        accept: { x: 28, y: 261 },
        note: "안내는 무대 왼쪽에서 4, 땅 선(무대 위에서 206) 4 아래로 Figma와 같다. 무대가 시트 여백 24에서 시작하고 Figma 무대는 343 무대를 0.98로 줄인 그림이라 땅 선이 1 높다",
      },
    },
  },
  {
    name: "emoticons",
    frame: "256:24833",
    path: "/ko/app/me/emoticons/",
    build: "app",
    app: { dangol: true },
    sources: ["apps/web/src/features/emoticons/", "apps/web/src/entities/pet/YardFriendArt.tsx", "apps/web/src/entities/pet/heartArt.ts"],
    origin: "rule",
    capture: { above: 56, below: 712 },
    prepare: async (p) => {
      await p.getByRole("button", { name: "사진에 저장" }).and(p.locator(":enabled")).waitFor();
    },
    nodes: {
      title: {
        id: "256:24835",
        kind: "text",
        props: ["x", "w", "color", "fontSize", "fontWeight"],
        find: (p) => emoticonHead(p).getByRole("heading", { level: 1, name: "이모티콘" }),
        accept: { x: 52 },
        note: "화면 이동 머리는 디자인 기준 7절대로 제목이 뒤로 버튼(누르는 영역 44) 오른쪽 52에서 시작한다(설정 256:24510과 같다). 머리 세로 자리와 선 굵기는 설정 대상이 본다",
      },
      rule: { id: "256:24836", kind: "edgeBottom", props: ["x", "w", "fill"], find: (p) => emoticonHead(p), note: "머리선 굵기와 높이는 설정 대상(256:24511)이 본다. 아래 노드의 y는 선 위 끝에서 잰다" },
      lead: {
        id: "256:24837",
        kind: "text",
        props: TEXT_NO_W,
        find: (p) => p.getByText("하나를 골라 사진에 저장하거나 메시지로 보내요.", { exact: true }),
        accept: { y: 17.25 },
        note: "본문 열은 머리 아래 열 간격 16을 그대로 써서, Figma(1.5 선 위 끝에서 16)보다 1.25 아래에 온다",
      },
      firstCell: { id: "256:24838", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => emoticonCell(p, "안녕") },
      secondCell: { id: "256:24844", kind: "box", props: ["x", "y", "w", "h"], find: (p) => emoticonCell(p, "좋아") },
      lastCell: { id: "256:25040", kind: "box", props: ["x", "y", "w", "h"], find: (p) => emoticonCell(p, "토닥토닥") },
      caption: {
        id: "256:24843",
        kind: "text",
        props: ["cx", "color", "fontWeight"],
        find: (p) => emoticonCell(p, "안녕").locator("[data-part=caption]"),
        note: "칸 안 컷은 360 컷을 78/360으로 줄여 그려 글자 크기와 세로 상자는 줄이기 전 값으로 읽힌다. 가운데와 색만 대조한다",
      },
      bar: { id: "256:25048", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => p.getByRole("button", { name: "사진에 저장" }).locator(".."), accept: { y: 647 }, note: "아래 줄은 Figma처럼 화면 아래 끝에 붙는다(위끝이 화면 위에서 703~704). Figma 프레임은 맨 위 상태 막대 44를 그려 머리선이 100에 있고, 화면은 머리선이 56에 있어 선에서 잰 자리가 44 다르다" },
      save: {
        id: "256:25049",
        kind: "box",
        props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"],
        find: (p) => p.getByRole("button", { name: "사진에 저장" }),
        accept: { y: 664, strokeWidth: 1 },
        note: "아래 줄은 Figma처럼 화면 아래 끝에 붙는다(위끝이 화면 위에서 703~704). Figma 프레임은 맨 위 상태 막대 44를 그려 머리선이 100에 있고, 화면은 머리선이 56에 있어 선에서 잰 자리가 44 다르다. 테두리 1.5는 기기 화소 1에서 1로 그려진다",
      },
      saveLabel: { id: "256:25050", kind: "text", props: ["cx", "color", "fontSize", "fontWeight"], find: (p) => p.getByRole("button", { name: "사진에 저장" }) },
      send: { id: "256:25051", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => p.getByRole("button", { name: "메시지로 보내기" }), accept: { y: 664 }, note: "아래 줄은 Figma처럼 화면 아래 끝에 붙는다(위끝이 화면 위에서 703~704). Figma 프레임은 맨 위 상태 막대 44를 그려 머리선이 100에 있고, 화면은 머리선이 56에 있어 선에서 잰 자리가 44 다르다" },
      sendLabel: {
        id: "256:25052",
        kind: "text",
        props: ["cx", "color", "fontSize", "fontWeight"],
        find: (p) => p.getByRole("button", { name: "메시지로 보내기" }),
        accept: { color: "#fcfaf6" },
        note: "주 버튼 글자는 color.primary-ink(바탕 종이색)다(디자인 기준 1 시각)",
      },
    },
  },
  {
    name: "app-icon-free",
    frame: "291:584",
    path: "/ko/app/me/settings/icon/",
    build: "app",
    sources: ICON_SOURCES,
    origin: "rule",
    capture: { above: 56, below: 460 },
    prepare: async (page) => {
      await iconChoice(page, "기본").and(page.locator("[aria-pressed=true]")).waitFor();
    },
    nodes: {
      rule: { id: "291:588", kind: "edgeBottom", props: ["x", "w", "h", "fill"], find: (p) => iconHead(p) },
      title: { id: "291:587", kind: "text", props: ["x", "color", "fontSize", "fontWeight"], find: (p) => iconHead(p).getByRole("heading", { level: 1, name: "앱 아이콘" }), accept: { x: 52 }, note: ICON_TITLE_NOTE },
      lead: { id: "291:609", kind: "text", props: TEXT, find: (p) => p.getByText("홈 화면에 보일 아이콘을 골라요.", { exact: true }) },
      basic: { id: "291:611", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => iconThumb(p, "기본") },
      basicIcon: { id: "291:612", kind: "box", props: ["x", "y", "w", "h"], find: (p) => iconThumb(p, "기본").locator("img") },
      basicName: { id: "291:613", kind: "text", props: ["cx", "y", "h", "color", "fontSize", "fontWeight"], note: ICON_NAME_NOTE, find: (p) => iconName(p, "기본") },
      current: { id: "291:614", kind: "box", props: ["x", "y", "h", "fill", "stroke"], find: (p) => p.getByText("쓰는 중", { exact: true }) },
      long: { id: "291:617", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => iconThumb(p, "우표 허리 단골에게 열려요") },
      longName: { id: "291:619", kind: "text", props: ["cx", "y", "h", "color", "fontSize", "fontWeight"], note: ICON_NAME_NOTE, find: (p) => iconName(p, "우표 허리 단골에게 열려요") },
      badge: { id: "291:620", kind: "box", props: ["right", "y", "h", "fill"], find: (p) => p.locator("[data-lock]").first() },
      night: { id: "291:631", kind: "box", props: ["x", "y", "w", "h"], find: (p) => iconThumb(p, "밤 단골에게 열려요") },
      note: { id: "291:644", kind: "text", props: TEXT_NO_W, ...FIXED_WIDTH, find: (p) => p.getByText(/^단골이 되면 아이콘 넷을/) },
      cta: { id: "291:645", kind: "box", props: ["x", "y", "w", "h", "fill"], find: (p) => p.getByRole("button", { name: "단골 혜택 보기" }) },
      ctaLabel: { id: "291:646", kind: "text", props: TEXT, find: (p) => p.getByRole("button", { name: "단골 혜택 보기" }) },
    },
  },
  {
    name: "app-icon-dangol",
    frame: "291:647",
    path: "/ko/app/",
    build: "app",
    app: { dangol: true, appIcon: "AppIconNight" },
    sources: ICON_SOURCES,
    origin: "rule",
    capture: { above: 56, below: 360 },
    prepare: openAppIconAsDangol,
    nodes: {
      rule: { id: "291:651", kind: "edgeBottom", props: ["x", "w", "h", "fill"], find: (p) => iconHead(p) },
      lead: { id: "291:672", kind: "text", props: TEXT, find: (p) => p.getByText("홈 화면에 보일 아이콘을 골라요.", { exact: true }) },
      basic: { id: "291:674", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => iconThumb(p, "기본") },
      basicName: { id: "291:676", kind: "text", props: ["cx", "y", "h", "color", "fontSize", "fontWeight"], note: ICON_NAME_NOTE, find: (p) => iconName(p, "기본") },
      night: { id: "291:686", kind: "box", props: ["x", "y", "w", "h", "fill", "stroke", "strokeWidth"], find: (p) => iconThumb(p, "밤") },
      nightName: { id: "291:688", kind: "text", props: ["cx", "y", "h", "color", "fontSize", "fontWeight"], note: ICON_NAME_NOTE, find: (p) => iconName(p, "밤") },
      current: { id: "291:689", kind: "box", props: ["x", "y", "h", "fill", "stroke"], find: (p) => p.getByText("쓰는 중", { exact: true }) },
      note: { id: "291:695", kind: "text", props: TEXT_NO_W, ...FIXED_WIDTH, find: (p) => p.getByText("고르면 바로 홈 화면 아이콘이 바뀌어요.", { exact: true }) },
    },
  },
  {
    name: "settings-app-icon",
    frame: "291:554",
    path: "/ko/app/me/settings/",
    build: "app",
    sources: ["apps/web/src/features/me/"],
    origin: "group",
    capture: { above: 20, below: 170 },
    prepare: async (page) => {
      await page.getByRole("link", { name: /^앱 아이콘/ }).getByText("기본", { exact: true }).waitFor();
    },
    nodes: {
      group: { id: "291:567", kind: "text", props: ["x", "color", "fontSize", "fontWeight"], find: (p) => p.getByRole("heading", { level: 2, name: "단골" }), note: "Figma 묶음 이름은 글자보다 넓은 고정 폭(343)이라 폭은 뺀다" },
      row: {
        id: "291:579",
        kind: "box",
        props: ["y", "h"],
        find: (p) => p.getByRole("link", { name: /^앱 아이콘/ }),
        note: "Figma 줄 틀은 화면 폭(375)에 글을 16 안쪽에 둔다. 화면 줄은 본문 열 안(16~359)에 있어 가로는 글자로 본다(설정의 다른 줄과 같다)",
      },
      label: { id: "291:580", kind: "text", props: ["x", "y", "color", "fontSize", "fontWeight"], find: (p) => p.getByRole("link", { name: /^앱 아이콘/ }).getByText("앱 아이콘", { exact: true }), note: "Figma 줄 이름은 값 앞까지 넓은 고정 폭이라 폭과 줄 높이는 뺀다" },
      value: {
        id: "291:581",
        kind: "text",
        props: ["y"],
        find: (p) => p.getByRole("link", { name: /^앱 아이콘/ }).getByText("기본", { exact: true }),
        note: "값 글자는 설정의 다른 값(단골 행의 무료로 쓰는 중)과 같은 설정 줄 값 모양(color.ink-3, 14, 꺾쇠 앞 8)을 따른다. Figma 설정 프레임(256:24507)의 값 모양(13, 꺾쇠 앞 8)과의 차이는 이 행만의 것이 아니어서 세로 자리만 본다",
      },
    },
  },
];
