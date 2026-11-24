import { execFileSync } from "node:child_process";
import { posix } from "node:path";

// 스킬 폴더의 AGENTS.md는 규칙 파일이 아니라 스킬 본문이다.
const SKILLS = /^\.claude\/skills\//;
const RULE_FILE = /(^|\/)(AGENTS|CLAUDE)\.md$/;
const IMPORT = /^@AGENTS\.md\s*$/m;
// 하위 규칙은 그 폴더 파일을 처음 읽을 때에야 불러오므로, 세션 시작 때 읽히는 루트 표가 길을 알려 준다.
const ROUTING_HEADING = "## 작업별 문서 라우팅";
const ROUTING_START = /^## 작업별 문서 라우팅(:|[ \t]*\r?$)/m;
// Claude Code는 코드 블록 안의 @ 줄을 불러오지 않는다.
const CODE_FENCE = /^```[^\n]*\n[\s\S]*?^```/gm;

const plain = (text) => text.replace(/^\uFEFF/, "").replace(CODE_FENCE, "");
const importsAgents = (text) => IMPORT.test(plain(text));

/** 루트 AGENTS.md 라우팅 절의 표 줄만 모은다. 절이 없으면 null. */
function routingTable(text) {
  const body = plain(text);
  const start = body.search(ROUTING_START);
  if (start < 0) return null;
  const rest = body.slice(start).replace(/^.*\n?/, "");
  const end = rest.search(/^## /m);
  return (end < 0 ? rest : rest.slice(0, end))
    .split(/\r?\n/)
    .filter((line) => line.trimStart().startsWith("|"))
    .join("\n");
}

/**
 * 규칙 파일 짝을 검사한다. Claude Code는 AGENTS.md를 직접 읽지 않고
 * 같은 폴더 CLAUDE.md의 `@AGENTS.md` 줄로만 읽는다.
 * files는 저장소 루트 기준 경로 목록, read는 경로를 받아 내용을 돌려준다.
 */
export function checkAgentDocs(files, read) {
  const docs = files.filter((f) => RULE_FILE.test(f) && !SKILLS.test(f));
  const present = new Set(docs);
  const errors = [];
  for (const file of docs) {
    const dir = posix.dirname(file);
    const sibling = (name) => (dir === "." ? name : `${dir}/${name}`);
    if (posix.basename(file) === "AGENTS.md") {
      const claude = sibling("CLAUDE.md");
      if (!present.has(claude)) {
        errors.push(`${file}: Claude Code는 AGENTS.md를 직접 읽지 않는다. 같은 폴더에 "@AGENTS.md" 줄이 든 ${claude}를 만든다`);
      } else if (!importsAgents(read(claude))) {
        errors.push(`${claude}: 같은 폴더의 AGENTS.md를 "@AGENTS.md" 줄로 불러온다`);
      }
      if (dir !== ".") {
        const routing = present.has("AGENTS.md") ? routingTable(read("AGENTS.md")) : null;
        if (!present.has("AGENTS.md")) {
          errors.push(`${file}: 루트 AGENTS.md가 없어 이 파일로 가는 길이 없다`);
        } else if (routing === null) {
          errors.push(`${file}: 루트 AGENTS.md에 "${ROUTING_HEADING}" 절이 없어 이 파일로 가는 길이 없다`);
        } else if (!routing.includes(`\`${file}\``)) {
          errors.push(`${file}: 루트 AGENTS.md "${ROUTING_HEADING}" 표에 \`${file}\` 줄을 더한다`);
        }
      }
    } else if (!present.has(sibling("AGENTS.md"))) {
      errors.push(`${file}: CLAUDE.md만 있으면 다른 도구가 규칙을 읽지 못한다. 규칙은 ${sibling("AGENTS.md")}에 쓰고 CLAUDE.md는 "@AGENTS.md"로 불러온다`);
    }
  }
  return errors;
}

/** 어느 폴더에서 돌려도 저장소 루트의 인덱스(커밋될 내용)를 검사한다. */
export function checkIndex() {
  const git = (args, cwd) => execFileSync("git", args, { encoding: "utf8", cwd });
  const root = git(["rev-parse", "--show-toplevel"]).trim();
  const files = git(["ls-files", "-z"], root).split("\0").filter(Boolean);
  return checkAgentDocs(files, (file) => git(["show", `:${file}`], root));
}
