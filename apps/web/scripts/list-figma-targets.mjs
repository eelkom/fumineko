/**
 * 이 브랜치에서 Figma 대조 검사를 돌릴 대상과 명령을 알린다. 고르는 규칙은 `figma-affected.mjs`.
 *
 *   pnpm --filter @fumineko/web figma:affected            # origin/main과 비교(커밋 안 한 변경과 새 파일 포함)
 *   pnpm --filter @fumineko/web figma:affected <base>
 */
import { execFileSync } from "node:child_process";
import { FIGMA_TARGETS } from "../e2e/figma/targets.ts";
import { pickFigmaTargets } from "./figma-affected.mjs";

const base = process.argv[2] || "origin/main";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);
const root = git("rev-parse", "--show-toplevel")[0];
// 커밋한 변경, 커밋 안 한 변경, 아직 추적하지 않는 새 파일
const changed = [
  ...new Set([
    ...git("-C", root, "diff", "--name-only", `${base}...HEAD`),
    ...git("-C", root, "diff", "--name-only", "HEAD"),
    ...git("-C", root, "ls-files", "--others", "--exclude-standard"),
  ]),
];
const picked = pickFigmaTargets(changed, FIGMA_TARGETS);

if (picked.length === 0) {
  console.log("Figma 대조 대상 없음: 이 변경은 대조 대상 화면의 모양을 바꾸지 않는다. 검사를 돌리지 않는다.");
} else {
  for (const p of picked) console.log(`Figma 대조 대상: ${p.name} (${p.reason})`);
  console.log(`\nE2E_PORT=3105 pnpm --filter @fumineko/web e2e figma --project=chromium -g "${picked.map((p) => p.name).join("|")}"`);
}
