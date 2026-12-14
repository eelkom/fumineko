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
 */
export type MeasureKind = "box" | "text" | "edgeLeft";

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

export interface FigmaTarget {
  /** 스냅샷 파일 이름(영문 소문자와 -) */
  name: string;
  /** 위치를 대조하는 노드가 들어 있는 프레임 */
  frame: string;
  /** 검사할 화면 경로 */
  path: string;
  /**
   * 이 화면의 모양을 정하는 소스 폴더(저장소 루트 기준). 이 안의 CSS·TSX가 바뀐 PR에서만 이 대상을 돌린다(`scripts/figma-affected.mjs`).
   * 토큰, 공용 화면 부품, 앱 레이아웃은 모든 대상에 걸리므로 적지 않는다
   */
  sources: string[];
  /** y를 잴 때 0으로 삼는 노드(nodes의 열쇠) */
  origin: string;
  /** 붙인 이미지로 남길 세로 범위. 기준 노드 위에서 위아래로 몇 px까지인가 */
  capture: { above: number; below: number };
  nodes: Record<string, FigmaNodeCheck>;
}

const TEXT: FigmaProp[] = ["x", "y", "w", "h", "color", "fontSize", "fontWeight"];
/** 글자가 Figma 예시와 다른 노드(값, 다른 낱말)는 폭을 대조하지 않는다 */
const TEXT_NO_W: FigmaProp[] = ["x", "y", "h", "color", "fontSize", "fontWeight"];
/** 칸 아래 가운데 맞춘 이름 */
const TEXT_CENTER: FigmaProp[] = ["cx", "y", "w", "h", "color", "fontSize", "fontWeight"];
/** 글자색은 디자인 기준 1 시각의 color.ink(#111111)다. Figma 새 후미 페이지는 글자를 #2e2620으로 칠해 두었다 */
const INK = { accept: { color: "#111111" }, note: "글자색은 docs/design/design-system.md 1 시각의 color.ink(#111111)를 따른다" };

const DIVIDER_NOTE = "세로선은 바깥 테두리 안쪽에만 그린다. Figma 세로선은 위아래 1px이 같은 색 테두리와 겹쳐 보이는 모양이 같아 y와 h는 뺀다";
const numbers = (page: Page) => page.locator('dl[aria-label="후미네 숫자"]');
const decorate = (page: Page) => page.getByRole("region", { name: "꾸미기" });
const thumb = (page: Page, name: string) => decorate(page).getByRole("button", { name: `${name} 단골에게 열려요` }).locator("span").first();
const thumbName = (page: Page, name: string) => decorate(page).getByRole("button", { name: `${name} 단골에게 열려요` }).getByText(name, { exact: true });

const THUMBS = [
  ["hat", "방울 모자", "252:2574", "252:2586"],
  ["scarf", "노란 목도리", "252:2587", "252:2598"],
  ["beret", "빨간 베레모", "252:2599", "252:2609"],
  ["nightcap", "잠옷 고깔", "252:2610", "252:2623"],
  ["pin", "벚꽃 핀", "252:2624", "252:2639"],
] as const;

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
      metValue: { ...INK, id: "252:4082", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(0) },
      lengthLabel: { id: "252:4083", kind: "text", props: TEXT, find: (p) => numbers(p).getByText("허리", { exact: true }) },
      lengthValue: { ...INK, id: "252:4084", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(1) },
      friendsLabel: { id: "252:4085", kind: "text", props: TEXT, find: (p) => numbers(p).getByText("만난 친구", { exact: true }) },
      friendsValue: { ...INK, id: "252:4086", kind: "text", props: TEXT_NO_W, find: (p) => numbers(p).locator("dd").nth(2) },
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
      title: { ...INK, id: "252:2572", kind: "text", props: TEXT, find: (p) => decorate(p).getByRole("heading", { name: "꾸미기" }) },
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
];
