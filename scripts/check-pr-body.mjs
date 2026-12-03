import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { checkReviewColumn, isDocsOnly } from "./pr-body.mjs";

// GitHub Actions의 pull_request 이벤트 파일에서 본문과 비교 기준을 읽는다.
const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
const files = execFileSync("git", ["diff", "--name-only", "--no-renames", `${pr.base.sha}...${pr.head.sha}`], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

if (isDocsOnly(files)) {
  console.log("문서만 바뀐 PR이라 독립 리뷰 칸을 검사하지 않는다");
} else {
  const errors = checkReviewColumn(pr.body);
  for (const error of errors) console.log(`::error title=PR 본문::${error}`);
  if (errors.length) process.exitCode = 1;
  else console.log("수용 기준 표의 독립 리뷰 칸이 모두 채워졌고 미해결 최종 판정이 없다");
}
