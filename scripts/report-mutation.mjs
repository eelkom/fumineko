import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { summarize, toMarkdown } from "./mutation-summary.mjs";

// 사용: node scripts/report-mutation.mjs <Stryker JSON 보고서> [파일 경로 앞에 붙일 폴더]
// 생존 목록을 표준 출력과(CI면) job summary에 적는다. 생존이 있어도 실패하지 않는다
const [file, prefix = ""] = process.argv.slice(2);
let report;
try {
  report = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
} catch {
  report = undefined;
}
const markdown = toMarkdown(summarize(report, prefix));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### 뮤테이션 테스트(packages/domain)\n\n${markdown}`);
process.stdout.write(markdown);
