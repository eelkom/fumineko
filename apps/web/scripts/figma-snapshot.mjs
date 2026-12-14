/**
 * Figma 정본의 노드 수치와 그림을 저장소 스냅샷으로 뽑는다. 대조 대상은 `e2e/figma/targets.ts`, 설계는 `docs/specs/007-figma-drift-check/spec.md`.
 *
 *   pnpm --filter @fumineko/web figma:snapshot            # 모든 대상
 *   pnpm --filter @fumineko/web figma:snapshot yard-decorate
 *
 * Figma 데스크톱에서 정본 파일을 열고 Plugins → Development → "syncrun local bridge"를 켠 채 돌린다.
 * 브리지 MCP 서버 대신 이 스크립트가 웹소켓 포트를 잡고 플러그인에 명령을 보낸다. 다른 Claude 세션의 브리지가 포트를 쥐고 있으면
 * 그 세션이 Figma 도구를 한동안 쓰지 않아 포트를 놓을 때까지 기다린다.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { WebSocketServer } from "ws";
import { FIGMA_FILE_KEY, FIGMA_TARGETS, FRAME_WIDTH, POSITION_PROPS } from "../e2e/figma/targets.ts";

const PORT = Number(process.env.FIGMA_BRIDGE_PORT || 3846);
const PORT_WAIT_MS = 120_000;
const PLUGIN_WAIT_MS = 30_000;
const SCALE = 2;
const OUT = fileURLToPath(new URL("../e2e/figma/snapshots/", import.meta.url));
const PLUGIN_HINT = 'Figma 데스크톱에서 정본 파일을 열고 Plugins → Development → "syncrun local bridge"를 켜세요. 켜져 있는데 다른 브리지가 막 포트를 놓은 뒤라면 한 번 더 돌리면 붙습니다.';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 포트를 잡는다. 다른 브리지가 쥐고 있으면 놓을 때까지 다시 시도한다 */
async function listen() {
  const until = Date.now() + PORT_WAIT_MS;
  let told = false;
  for (;;) {
    try {
      return await new Promise((resolve, reject) => {
        const s = new WebSocketServer({ host: "127.0.0.1", port: PORT, maxPayload: 200 * 1024 * 1024 });
        s.once("listening", () => resolve(s));
        s.once("error", (e) => {
          s.close();
          reject(e);
        });
      });
    } catch (e) {
      if (e.code !== "EADDRINUSE") throw e;
      if (Date.now() > until) throw new Error(`포트 ${PORT}을 ${PORT_WAIT_MS / 1000}초 동안 다른 브리지가 쥐고 있었습니다. 그 Claude 세션이 Figma 도구를 쓰지 않으면 풀립니다.`);
      if (!told) console.error(`포트 ${PORT}을 다른 브리지가 쥐고 있어 풀리기를 기다립니다(최대 ${PORT_WAIT_MS / 1000}초).`);
      told = true;
      await sleep(3000);
    }
  }
}

function waitForPlugin(server) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`플러그인이 ${PLUGIN_WAIT_MS / 1000}초 안에 붙지 않았습니다. ${PLUGIN_HINT}`)), PLUGIN_WAIT_MS);
    server.once("connection", (ws) => {
      clearTimeout(timer);
      resolve(ws);
    });
  });
}

/** 플러그인에 명령 하나를 보내고 답을 받는다(브리지 플러그인의 `{ id, cmd, args }` 약속) */
function caller(ws) {
  let seq = 0;
  const pending = new Map();
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.ok) p.resolve(msg.result);
    else p.reject(new Error(msg.error || "plugin error"));
  });
  ws.on("close", () => {
    for (const p of pending.values()) p.reject(new Error("플러그인 연결이 끊겼습니다"));
    pending.clear();
  });
  return (cmd, args) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, cmd, args }));
    });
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

  const server = await listen();
  const browser = await chromium.launch();
  try {
    console.error(`ws://127.0.0.1:${PORT}에서 플러그인을 기다립니다.`);
    const call = caller(await waitForPlugin(server));
    await mkdir(OUT, { recursive: true });
    for (const target of targets) {
      const ids = Object.values(target.nodes).map((n) => n.id);
      const data = await call("run", { code: EXTRACT(ids) });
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
      const exported = await call("export", { nodeId: target.frame, format: "PNG", scale: SCALE });
      const png = await crop(browser, exported.base64, top, height);
      const snapshot = { fileKey: FIGMA_FILE_KEY, file: data.file, frame: { id: target.frame, ...frame }, capture: { top, height, scale: SCALE }, frames: data.frames, nodes: data.nodes };
      await writeFile(`${OUT}${target.name}.json`, `${JSON.stringify(snapshot, null, 2)}\n`);
      await writeFile(`${OUT}${target.name}.png`, png);
      console.log(`${target.name}: 노드 ${ids.length}개, 그림 ${FRAME_WIDTH}x${height} (2배)`);
    }
  } finally {
    await browser.close();
    for (const c of server.clients) c.terminate();
    server.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
