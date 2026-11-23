// 커밋 메시지 규칙. 기준은 AGENTS.md의 Git 규칙이다.
const TYPES = ["feat", "fix", "docs", "refactor", "style", "test", "chore", "perf", "build", "ci"];
const TITLE = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9-]+\\))?!?: \\S.*$`);
const MAX_TITLE = 72;
const ID = "N?FR-[A-Z][A-Z0-9]*-\\d{2,}";
const ID_IN_TITLE = new RegExp(`\\b${ID}\\b`);
const FR_TRAILER = new RegExp(`^FR: ${ID}(, ${ID})*$`);
const REFS_TRAILER = /^Refs: #\d+(, #\d+)*$/;

export function checkCommit(message) {
  const lines = message.split(/\r?\n/).filter((line) => !line.startsWith("#"));
  const title = lines.find((line) => line.trim()) ?? "";
  const errors = [];

  // git이 만드는 병합·되돌리기 커밋과, autosquash로 대상 커밋에 합쳐질 fixup 커밋은 검사하지 않는다.
  if (/^(Merge|Revert|fixup!) /.test(title)) return errors;
  // amend! 커밋은 합쳐진 뒤 본문이 대상 커밋의 새 메시지가 되므로 그 본문을 검사한다(rebase 중에는 훅이 돌지 않는다).
  if (/^amend! /.test(title)) {
    const rest = lines.slice(lines.indexOf(title) + 1).join("\n").trim();
    return rest ? checkCommit(rest) : ["amend! 커밋에는 빈 줄 뒤에 대상 커밋의 새 메시지를 적어 주세요."];
  }

  if (!TITLE.test(title)) {
    errors.push(`제목 형식이 맞지 않습니다: "${title}"\n형식: type(scope): 한국어 요약 (type: ${TYPES.join(", ")})`);
  }
  if (/[.。]$/.test(title.trim())) {
    errors.push("제목 끝의 마침표를 지워 주세요.");
  }
  if (Array.from(title).length > MAX_TITLE) {
    errors.push(`제목이 ${MAX_TITLE}자를 넘습니다. 요약을 줄이고 부연은 본문에 적어 주세요.`);
  }
  if (ID_IN_TITLE.test(title)) {
    errors.push("FR·NFR-ID는 제목이 아니라 본문 마지막 문단의 트레일러에 적어 주세요. 예: FR: FR-TIMER-02, NFR-TIME-01");
  }
  if (/(^|\s)#\d+\b/.test(title)) {
    errors.push("이슈 번호는 제목이 아니라 본문 마지막 문단의 트레일러에 적어 주세요. 예: Refs: #12");
  }
  for (const line of lines) {
    if (/^Refs\b/.test(line) && !REFS_TRAILER.test(line)) {
      errors.push(`Refs 트레일러 형식이 맞지 않습니다: "${line}"\n형식: Refs: #12, #15`);
    }
    if (/^FR:/.test(line) && !FR_TRAILER.test(line)) {
      errors.push(`FR 트레일러 형식이 맞지 않습니다: "${line}"\n형식: FR: FR-TIMER-02, NFR-TIME-01`);
    }
  }
  if (lines.some((line) => /[\u2013\u2014]/u.test(line))) {
    errors.push("em dash 또는 en dash가 있습니다. 가운데점(·), 쉼표, 물결표(~)로 바꿔 주세요.");
  }
  if (lines.some((line) => /^co-authored-by:.*(claude|anthropic|copilot|openai|cursor|gemini)/i.test(line))) {
    errors.push("AI 도구 Co-Authored-By 줄을 지워 주세요.");
  }
  return errors;
}
