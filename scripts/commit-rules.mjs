// 커밋 메시지 규칙. 기준은 AGENTS.md의 Git 규칙이다.
const TYPES = ["feat", "fix", "docs", "refactor", "style", "test", "chore", "perf", "build", "ci"];
const TITLE = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9-]+\\))?!?: \\S.*$`);

export function checkCommit(message) {
  const lines = message.split(/\r?\n/).filter((line) => !line.startsWith("#"));
  const title = lines.find((line) => line.trim()) ?? "";
  const errors = [];

  // git이 만드는 병합·되돌리기 커밋은 검사하지 않는다.
  if (/^(Merge|Revert) /.test(title)) return errors;

  if (!TITLE.test(title)) {
    errors.push(`제목 형식이 맞지 않습니다: "${title}"\n형식: type(scope): 한국어 요약 (type: ${TYPES.join(", ")})`);
  }
  if (/[.。]$/.test(title.trim())) {
    errors.push("제목 끝의 마침표를 지워 주세요.");
  }
  if (lines.some((line) => /[\u2013\u2014]/u.test(line))) {
    errors.push("em dash 또는 en dash가 있습니다. 가운데점(·), 쉼표, 물결표(~)로 바꿔 주세요.");
  }
  if (lines.some((line) => /^co-authored-by:.*(claude|anthropic|copilot|openai|cursor|gemini)/i.test(line))) {
    errors.push("AI 도구 Co-Authored-By 줄을 지워 주세요.");
  }
  return errors;
}
