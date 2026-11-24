import { execFileSync } from "node:child_process";
import { checkCommit } from "./commit-rules.mjs";

// PR의 병합 아닌 커밋을 모두 커밋 규칙으로 검사한다. 사용: node check-pr-commits.mjs <base> <head>
const [base, head] = process.argv.slice(2);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const shas = git("rev-list", "--no-merges", "--reverse", `${base}..${head}`).split("\n").filter(Boolean);

let failed = 0;
for (const sha of shas) {
  const message = git("log", "-1", "--format=%B", sha);
  const subject = message.split("\n")[0];
  const label = `${sha.slice(0, 7)} ${subject}`;
  if (subject.startsWith("fixup! ")) console.log(`::warning title=커밋::${label}: fixup 커밋은 PR을 열기 전에 합친다`);
  const errors = checkCommit(message);
  if (errors.length === 0) continue;
  failed += 1;
  console.log(`::error title=커밋::${label}`);
  for (const error of errors) console.log(`  ${error}`);
}
console.log(`커밋 ${shas.length}개 중 ${failed}개가 규칙을 어긴다`);
if (failed) process.exitCode = 1;
