import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { checkCore } from "./e2e-core.mjs";

// 사용: node scripts/check-e2e-core.mjs <Playwright JSON 보고서>
const file = process.argv[2];
let report;
try {
  report = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
} catch {
  report = undefined;
}
const { errors, flaky, passed, stats } = checkCore(report);

for (const error of errors) console.log(`::error title=핵심 E2E::${error}`);
for (const name of flaky) console.log(`::warning title=핵심 E2E 흔들림::${name}가 재시도로 통과했다. 기록 보존 검사라 흔들림도 이슈로 남긴다`);

// 워크플로 초록과 E2E 결과를 섞어 보고하지 않게 요약에 따로 적는다
const lines = [
  "### 웹 E2E 결과",
  "",
  `- 핵심(@core, 필수): ${errors.length ? `실패 ${errors.length}건` : "통과"}, 통과 ${passed}개, 재시도로 통과 ${flaky.length}개`,
  stats
    ? `- 전체(비필수): 통과 ${stats.expected}, 실패 ${stats.unexpected}, 재시도로 통과 ${stats.flaky}, 건너뜀 ${stats.skipped}`
    : "- 전체(비필수): 보고서 없음",
];
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
console.log(lines.slice(2).join("\n"));
if (errors.length) process.exitCode = 1;
