import axe from "axe-core";

/**
 * jsdom에 그린 화면의 axe 위반 규칙 id. 색 대비는 jsdom이 그림을 그리지 않아 검사하지 못하므로 빼고, 그 몫은 E2E의 axe가 맡는다.
 * 화면 일부만 그리므로 랜드마크와 페이지 제목 규칙도 뺀다
 */
export async function axeViolations(root: Element): Promise<string[]> {
  const result = await axe.run(root, { rules: { "color-contrast": { enabled: false }, region: { enabled: false }, "page-has-heading-one": { enabled: false }, "landmark-one-main": { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}
