/**
 * Figma 정본의 노드 수치와 그림을 저장소 스냅샷으로 뽑는다. 대조 대상은 `e2e/figma/targets.ts`, 설계는 `docs/specs/007-figma-drift-check/spec.md`.
 *
 *   pnpm --filter @fumineko/web figma:snapshot            # 모든 대상
 *   pnpm --filter @fumineko/web figma:snapshot yard-decorate
 *
 * Figma 데스크톱에서 정본 파일을 열고 Plugins → Development → "Figma Local Bridge"를 이름 `fumineko`로 켠 채 돌린다.
 * 로컬 브리지(figma-local-bridge)의 클라이언트를 이 컴퓨터의 폴더에서 불러온다. 스냅샷은 Figma가 켜진 컴퓨터에서만 뽑으므로
 * 패키지 의존성으로 두지 않는다. 폴더가 `~/dev/figma-local-bridge`가 아니면 `FIGMA_BRIDGE_DIR`로 알린다. Claude 세션과 함께 써도 된다.
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { FIGMA_FILE_KEY, FIGMA_TARGETS, FRAME_WIDTH, POSITION_PROPS } from "../e2e/figma/targets.ts";

const BRIDGE_DIR = process.env.FIGMA_BRIDGE_DIR || join(homedir(), "dev/figma-local-bridge");
const BRIDGE_PROJECT = "fumineko";
const SCALE = 2;
const OUT = fileURLToPath(new URL("../e2e/figma/snapshots/", import.meta.url));
const PLUGIN_HINT = `Figma 데스크톱에서 정본 파일을 열고 Plugins → Development → "Figma Local Bridge"를 켜세요. 플러그인 창의 프로젝트 이름은 ${BRIDGE_PROJECT}입니다.`;

async function openBridge() {
  const client = join(BRIDGE_DIR, "src/client.js");
  if (!existsSync(client)) throw new Error(`로컬 브리지가 ${BRIDGE_DIR}에 없습니다. figma-local-bridge를 받은 폴더를 FIGMA_BRIDGE_DIR로 알려 주세요.`);
  const { FigmaBridge } = await import(pathToFileURL(client).href);
  return new FigmaBridge({ project: BRIDGE_PROJECT });
}

/**
 * 플러그인 안에서 도는 코드. 노드마다 자기 프레임(섹션·페이지 바로 아래 조상) 기준 좌표와 모양을 읽는다.
 * 색은 첫 보이는 단색만 읽는다. 그라데이션이나 이미지 채우기는 null이다
 */
const EXTRACT = (ids) => `
const ids = ${JSON.stringify(ids)};
const r2 = (v) => Math.round(v * 100) / 100;
const hex = (c) => "#" + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
const solid = (ps) => {
  if (!Array.isArray(ps)) return null;
  const p = ps.find((p) => p.visible !== false && p.type === "SOLID");
  return p ? (p.opacity ?? 1) < 1 ? hex(p.color) + Math.round(p.opacity * 255).toString(16).padStart(2, "0") : hex(p.color) : null;
};
const frameOf = (n) => { let f = n; while (f.parent && f.parent.type !== "PAGE" && f.parent.type !== "SECTION") f = f.parent; return f; };
const out = { file: figma.root.name, nodes: {} };
for (const id of ids) {
  const n = await figma.getNodeByIdAsync(id);
  if (!n) throw new Error("노드를 찾을 수 없습니다: " + id + " (정본 파일을 열었는지 보세요)");
  const f = frameOf(n);
  const b = n.absoluteBoundingBox, fb = f.absoluteBoundingBox;
  const o = {
    name: n.name, type: n.type, frame: f.id,
    x: r2(b.x - fb.x), y: r2(b.y - fb.y), w: r2(b.width), h: r2(b.height),
    fill: n.type === "TEXT" ? null : solid(n.fills),
    stroke: solid(n.strokes),
    strokeWidth: solid(n.strokes) && typeof n.strokeWeight === "number" ? n.strokeWeight : null,
  };
  if (n.type === "TEXT") {
    o.text = {
      characters: n.characters,
      color: solid(n.fills),
      fontSize: typeof n.fontSize === "number" ? n.fontSize : null,
      fontWeight: typeof n.fontWeight === "number" ? n.fontWeight : null,
      lineHeight: n.lineHeight && n.lineHeight.unit === "PIXELS" ? n.lineHeight.value : null,
    };
  }
  out.nodes[id] = o;
}
const frames = {};
for (const o of Object.values(out.nodes)) {
  if (frames[o.frame]) continue;
  const f = await figma.getNodeByIdAsync(o.frame);
  frames[o.frame] = { name: f.name, w: r2(f.width), h: r2(f.height) };
}
out.frames = frames;
return out;
`;

/** 프레임 PNG에서 대상 범위를 잘라낸다. 이미지 라이브러리 대신 E2E가 쓰는 Chromium으로 자른다 */
async function crop(browser, base64, top, height) {
  const page = await browser.newPage({ viewport: { width: FRAME_WIDTH * SCALE, height: 800 } });
  await page.setContent(`<body style="margin:0"><img id="i" style="display:block" src="data:image/png;base64,${base64}"></body>`);
  await page.locator("#i").evaluate((img) => img.decode());
  const png = await page.screenshot({ fullPage: true, clip: { x: 0, y: top * SCALE, width: FRAME_WIDTH * SCALE, height: height * SCALE } });
  await page.close();
  return png;
}

async function main() {
  const names = process.argv.slice(2);
  const targets = names.length ? FIGMA_TARGETS.filter((t) => names.includes(t.name)) : FIGMA_TARGETS;
  const unknown = names.filter((n) => !FIGMA_TARGETS.some((t) => t.name === n));
  if (unknown.length) throw new Error(`없는 대상: ${unknown.join(", ")}. 대상: ${FIGMA_TARGETS.map((t) => t.name).join(", ")}`);

  const figma = await openBridge();
  let browser;
  try {
    await figma.status();
    browser = await chromium.launch();
    await mkdir(OUT, { recursive: true });
    for (const target of targets) {
      const ids = Object.values(target.nodes).map((n) => n.id);
      const data = await figma.run(EXTRACT(ids));
      const frame = data.frames[target.frame];
      if (!frame) throw new Error(`${target.name}: 위치를 대조하는 노드가 프레임 ${target.frame} 안에 하나도 없습니다`);
      if (frame.w !== FRAME_WIDTH) throw new Error(`${target.name}: 프레임 폭이 ${frame.w}입니다. 검사 화면 폭은 ${FRAME_WIDTH}입니다`);
      for (const [key, check] of Object.entries(target.nodes)) {
        const node = data.nodes[check.id];
        const positional = check.props.some((p) => POSITION_PROPS.includes(p));
        if (positional && node.frame !== target.frame) throw new Error(`${target.name}.${key}: ${check.id}는 프레임 ${node.frame}에 있어 위치를 대조할 수 없습니다`);
      }
      const origin = data.nodes[target.nodes[target.origin].id];
      const top = Math.max(0, Math.floor(origin.y - target.capture.above));
      const height = Math.min(frame.h - top, Math.ceil(origin.y + target.capture.below) - top);
      const exported = await figma.export({ nodeId: target.frame, format: "PNG", scale: SCALE });
      // 다른 세션의 요청이 두 명령 사이에 끼어들 수 있다. 수치와 그림이 같은 순간의 것인지 다시 재서 본다
      if (JSON.stringify(await figma.run(EXTRACT(ids))) !== JSON.stringify(data)) throw new Error(`${target.name}: 뽑는 동안 Figma에서 이 화면이 바뀌었습니다. 고치는 작업이 끝난 뒤 다시 돌리세요`);
      const png = await crop(browser, exported.base64, top, height);
      const snapshot = { fileKey: FIGMA_FILE_KEY, file: data.file, frame: { id: target.frame, ...frame }, capture: { top, height, scale: SCALE }, frames: data.frames, nodes: data.nodes };
      await writeFile(`${OUT}${target.name}.json`, `${JSON.stringify(snapshot, null, 2)}\n`);
      await writeFile(`${OUT}${target.name}.png`, png);
      console.log(`${target.name}: 노드 ${ids.length}개, 그림 ${FRAME_WIDTH}x${height} (2배)`);
    }
  } finally {
    await browser?.close();
    figma.close();
  }
}

main().catch((e) => {
  console.error(e.code === "PROJECT_NOT_FOUND" ? `${e.message}\n${PLUGIN_HINT}` : e.message);
  process.exit(1);
});
