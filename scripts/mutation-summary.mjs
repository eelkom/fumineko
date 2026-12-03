// Stryker JSON 보고서(mutation-testing-report-schema)를 사람이 읽는 생존 목록으로 바꾼다.
// CI job summary와 독립 리뷰어 입력이 같은 모양을 쓴다.

const ALIVE = new Set(["Survived", "NoCoverage"]);
const DETECTED = new Set(["Killed", "Timeout"]);

/**
 * @param {{ files?: Record<string, { mutants: Array<{ id: string, mutatorName: string, replacement?: string, status: string, location: { start: { line: number, column: number } } }> }> } | undefined} report
 * @param {string} [prefix] 파일 경로 앞에 붙일 폴더(저장소 루트 기준으로 보이게)
 */
export function summarize(report, prefix = "") {
  if (!report?.files) return { error: "보고서가 없다", survivors: [], detected: 0, total: 0, score: undefined };
  const survivors = [];
  let detected = 0;
  let total = 0;
  for (const [file, { mutants }] of Object.entries(report.files)) {
    for (const m of mutants) {
      if (DETECTED.has(m.status)) detected += 1;
      else if (!ALIVE.has(m.status)) continue;
      total += 1;
      if (ALIVE.has(m.status)) {
        survivors.push({
          file: `${prefix}${file}`,
          line: m.location.start.line,
          column: m.location.start.column,
          mutator: m.mutatorName,
          replacement: m.replacement ?? "",
          status: m.status,
        });
      }
    }
  }
  survivors.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);
  const score = total ? Math.round((detected / total) * 1000) / 10 : undefined;
  return { survivors, detected, total, score };
}

const cell = (text) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 80);

/** 첫 줄은 생존 수다. 점수는 참고로만 적고 기준선은 두지 않는다 */
export function toMarkdown({ error, survivors, detected, total, score }) {
  if (error) return `뮤테이션 테스트: ${error}\n`;
  const lines = [
    `뮤테이션 테스트: 살아남은 뮤턴트 ${survivors.length}개 (잡힘 ${detected}/${total}, 점수 ${score ?? "없음"}%)`,
  ];
  if (survivors.length) {
    lines.push("", "| 파일:줄 | 바꾼 것 | 바뀐 코드 | 상태 |", "| --- | --- | --- | --- |");
    for (const s of survivors) {
      lines.push(`| ${s.file}:${s.line}:${s.column} | ${s.mutator} | \`${cell(s.replacement)}\` | ${s.status === "NoCoverage" ? "테스트가 닿지 않음" : "살아남음"} |`);
    }
  }
  return `${lines.join("\n")}\n`;
}
