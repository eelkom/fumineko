import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { FIGMA_TARGETS, FRAME_WIDTH, POSITION_PROPS, type FigmaProp, type FigmaTarget, type MeasureKind } from "./figma/targets";
import { ready, settle } from "./welcome";

/**
 * 웹 화면을 Figma 정본 스냅샷과 수치로 대조하고, Figma 그림과 화면 캡처를 붙인 이미지를 남긴다.
 * Figma에 접근하지 않고 `e2e/figma/snapshots/`만 읽는다. 대상은 `e2e/figma/targets.ts`, 설계는 `docs/specs/007-figma-drift-check/spec.md`
 */

/** 위치·크기는 Figma 소수 좌표와 브라우저 반올림 차이만큼 1px까지(0.1px 단위로 반올림해) 본다. 글자 크기·굵기는 정확히 같아야 한다 */
const TOLERANCE_PX = 1;
/**
 * 색은 채널마다 4/255까지 같은 색으로 본다. Figma의 색은 토큰을 눈으로 옮겨 칠해 한두 단계 어긋나 있고(#d9d2c8과 fold #d9d3c8),
 * 그 차이는 눈에 보이지 않는다. 토큰이 다른 색(#2e2620과 ink #111111)은 크게 어긋나 잡힌다
 */
const COLOR_TOLERANCE = 4;
/** 기준 노드를 화면 위에서 이만큼 내려 두고 잰다(머리와 아래 탭에 가리지 않게) */
const ORIGIN_TOP = 240;

interface SnapshotNode {
  name: string;
  frame: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number | null;
  text?: { characters: string; color: string | null; fontSize: number | null; fontWeight: number | null; lineHeight: number | null };
}
interface Snapshot {
  frame: { id: string; name: string };
  capture: { top: number; height: number; scale: number };
  nodes: Record<string, SnapshotNode>;
}
type Measured = Partial<Record<FigmaProp, number | string | null>>;
interface Row {
  node: string;
  prop: FigmaProp;
  figma: number | string | null;
  web: number | string | null;
  ok: boolean;
  /** accept로 받아들인 Figma와 다른 값 */
  accepted?: boolean;
}

const snapshotDir = path.join(import.meta.dirname, "figma", "snapshots");
const readSnapshot = (name: string): Snapshot => JSON.parse(readFileSync(path.join(snapshotDir, `${name}.json`), "utf8"));

/** Figma 노드에서 속성의 기대값. 글자 상자 높이는 줄 높이가 정해져 있으면 그 값, 자동이면 노드 높이다 */
function expected(node: SnapshotNode, prop: FigmaProp, origin: SnapshotNode): number | string | null {
  switch (prop) {
    case "y":
      return node.y - origin.y;
    case "right":
      return node.x + node.w;
    case "cx":
      return node.x + node.w / 2;
    case "h":
      return node.text?.lineHeight ?? node.h;
    case "color":
      return node.text?.color ?? null;
    case "fontSize":
      return node.text?.fontSize ?? null;
    case "fontWeight":
      return node.text?.fontWeight ?? null;
    default:
      return node[prop];
  }
}

/** 화면 요소를 Figma 노드와 같은 뜻으로 잰다. 색은 #rrggbb(반투명이면 #rrggbbaa), 투명이면 null */
const measure = (loc: Locator, kind: MeasureKind) =>
  loc.evaluate((el, kind): Measured => {
    const hex = (css: string) => {
      const m = css.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
      if (!m) return css;
      const a = m[4] === undefined ? 1 : Number(m[4]);
      if (a === 0) return null;
      const h = [m[1], m[2], m[3]].map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("");
      return `#${h}${a < 1 ? Math.round(a * 255).toString(16).padStart(2, "0") : ""}`;
    };
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const place = (x: number, w: number) => ({ x, w, right: x + w, cx: x + w / 2 });
    if (kind === "edgeLeft") return { ...place(r.left, parseFloat(cs.borderLeftWidth)), y: r.top, h: r.height, fill: hex(cs.borderLeftColor) };
    if (kind === "box") {
      const bw = cs.borderTopStyle === "none" ? 0 : parseFloat(cs.borderTopWidth);
      return { ...place(r.left, r.width), y: r.top, h: r.height, fill: hex(cs.backgroundColor), stroke: bw ? hex(cs.borderTopColor) : null, strokeWidth: bw || null };
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    const t = range.getBoundingClientRect();
    const lh = cs.lineHeight === "normal" ? t.height : parseFloat(cs.lineHeight);
    return { ...place(t.left, t.width), y: t.top + t.height / 2 - lh / 2, h: lh, color: hex(cs.color), fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight) };
  }, kind);

const fmt = (v: number | string | null) => (typeof v === "number" ? String(Math.round(v * 100) / 100) : (v ?? "없음"));
const channels = (hex: string) => (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex) ? (hex.slice(1).match(/../g) ?? []).map((c) => parseInt(c, 16)) : null);
const same = (prop: FigmaProp, a: number | string | null, b: number | string | null) => {
  if (typeof a === "number" && typeof b === "number") return POSITION_PROPS.includes(prop) ? Math.round(Math.abs(a - b) * 10) / 10 <= TOLERANCE_PX : Math.abs(a - b) < 0.01;
  if (typeof a === "string" && typeof b === "string") {
    const [ca, cb] = [channels(a), channels(b)];
    if (ca && cb && ca.length === cb.length) return ca.every((v, i) => Math.abs(v - (cb[i] ?? 0)) <= COLOR_TOLERANCE);
    return a.toLowerCase() === b.toLowerCase();
  }
  return a === b;
};
const table = (rows: Row[]) =>
  ["| 노드 | 속성 | Figma | 화면 | 차이 |", "| --- | --- | --- | --- | --- |"]
    .concat(
      rows.map((r) => {
        const diff = typeof r.figma === "number" && typeof r.web === "number" ? `${r.web - r.figma >= 0 ? "+" : ""}${fmt(r.web - r.figma)}` : "";
        const verdict = !r.ok ? `다름 ${r.accepted ? "(예외 값과도)" : diff}`.trim() : r.accepted ? "예외(targets.ts note)" : "맞음";
        return `| ${r.node} | ${r.prop} | ${fmt(r.figma)} | ${fmt(r.web)} | ${verdict} |`;
      }),
    )
    .join("\n");

/** Figma 그림(위)과 같은 범위의 화면 캡처(아래)를 같은 폭으로 붙인다. 판정에는 쓰지 않고 눈으로 본다 */
async function sideBySide(page: Page, figmaPng: Buffer, webPng: Buffer, target: FigmaTarget, frame: Snapshot["frame"]) {
  const comp = await page.context().browser()!.newPage({ viewport: { width: FRAME_WIDTH, height: 200 }, deviceScaleFactor: 2 });
  const img = (png: Buffer) => `<img style="display:block;width:${FRAME_WIDTH}px" src="data:image/png;base64,${png.toString("base64")}">`;
  const label = (text: string) => `<p style="margin:0;padding:4px 8px;font:12px sans-serif;background:#222;color:#fff">${text}</p>`;
  await comp.setContent(`<body style="margin:0">${label(`Figma ${frame.id} ${target.name}`)}${img(figmaPng)}${label("화면 375")}${img(webPng)}</body>`);
  await comp.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  const png = await comp.screenshot({ fullPage: true });
  await comp.close();
  return png;
}

test.use({ viewport: { width: FRAME_WIDTH, height: 812 }, deviceScaleFactor: 2 });

for (const target of FIGMA_TARGETS) {
  test(`@figma ${target.name} 화면이 Figma 정본 수치와 허용 오차 안에서 맞다`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Figma 프레임 폭 375 한 가지로 본다");
    // CI(리눅스 글꼴)에서는 글자 상자가 맥과 달라 상관없는 PR에도 경고가 뜬다. 이 검사는 figma:affected가 고른 때 로컬에서만 돈다
    test.skip(!!process.env.CI, "Figma 대조는 로컬에서 figma:affected가 고른 때만 돈다");

    const snapshot = readSnapshot(target.name);
    const ids = Object.values(target.nodes).map((n) => n.id);
    const stale = [...ids.filter((id) => !snapshot.nodes[id]), ...Object.keys(snapshot.nodes).filter((id) => !ids.includes(id))];
    const unexplained = Object.entries(target.nodes)
      .filter(([, n]) => n.accept && !n.note)
      .map(([k]) => k);
    expect(unexplained, "accept를 쓴 노드는 note에 근거를 적는다").toEqual([]);
    const originId = target.nodes[target.origin]?.id;
    const expectedTop = originId && snapshot.nodes[originId] ? Math.max(0, Math.floor(snapshot.nodes[originId].y - target.capture.above)) : NaN;
    expect(
      stale.length === 0 && snapshot.frame.id === target.frame && snapshot.capture.top === expectedTop,       `스냅샷이 targets.ts와 다르다(한쪽에만 있는 노드: ${stale.join(", ") || "없음"}, 프레임이나 기준 노드·찍는 범위가 바뀌었을 수 있다). 다시 뽑는다: pnpm --filter @fumineko/web figma:snapshot ${target.name}`,
    ).toBe(true);

    await page.goto(target.path);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const originCheck = target.nodes[target.origin];
    const originNode = originCheck && snapshot.nodes[originCheck.id];
    if (!originCheck || !originNode) throw new Error(`${target.name}: 기준 노드 ${target.origin}이 nodes나 스냅샷에 없다`);
    const originLoc = originCheck.find(page);
    await expect(originLoc).toBeVisible();
    await page.evaluate(
      ([top, el]) => window.scrollBy(0, (el as Element).getBoundingClientRect().top - top),
      [ORIGIN_TOP, await originLoc.elementHandle()] as const,
    );
    await settle(page);

    const webOrigin = await measure(originLoc, originCheck.kind);
    const rows: Row[] = [];
    for (const [key, check] of Object.entries(target.nodes)) {
      const loc = check.find(page);
      await expect(loc, `${key}(${check.id})를 화면에서 찾지 못했다`).toBeVisible();
      const web = await measure(loc, check.kind);
      const node = snapshot.nodes[check.id];
      if (!node) continue;
      for (const prop of check.props) {
        if (key === target.origin && prop === "y") continue;
        const figma = expected(node, prop, originNode);
        const actual = prop === "y" ? (web.y as number) - (webOrigin.y as number) : (web[prop] ?? null);
        const accepted = check.accept?.[prop];
        if (accepted !== undefined) rows.push({ node: `${key} ${check.id}`, prop, figma, web: actual, ok: same(prop, accepted, actual), accepted: true });
        else rows.push({ node: `${key} ${check.id}`, prop, figma, web: actual, ok: same(prop, figma, actual) });
      }
    }

    // 붙인 이미지: 기준 노드에서 스냅샷과 같은 범위를 화면에서 찍는다
    const top = (webOrigin.y as number) - (originNode.y - snapshot.capture.top);
    const viewportHeight = page.viewportSize()?.height ?? 0;
    expect(top >= 0 && top + snapshot.capture.height <= viewportHeight, `붙인 이미지 범위(${Math.round(top)}~${Math.round(top + snapshot.capture.height)})가 화면(${viewportHeight}) 밖이다. capture를 줄이거나 ORIGIN_TOP을 고친다`).toBe(true);
    const webPng = await page.screenshot({ clip: { x: 0, y: top, width: FRAME_WIDTH, height: snapshot.capture.height } });
    const figmaPng = readFileSync(path.join(snapshotDir, `${target.name}.png`));
    const composite = await sideBySide(page, figmaPng, webPng, target, snapshot.frame);
    const outDir = path.join(testInfo.project.outputDir, "figma");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, `${target.name}.png`), composite);
    writeFileSync(path.join(outDir, `${target.name}.md`), `${table(rows)}\n`);
    await testInfo.attach(`${target.name} Figma와 화면`, { body: composite, contentType: "image/png" });
    await testInfo.attach(`${target.name} 수치 대조`, { body: table(rows), contentType: "text/markdown" });

    const bad = rows.filter((r) => !r.ok);
    expect(bad, `Figma ${snapshot.frame.id}와 다른 값 ${bad.length}개\n${table(bad)}\n붙인 이미지: ${path.join(outDir, `${target.name}.png`)}`).toEqual([]);
  });
}
