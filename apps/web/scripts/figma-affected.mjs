/**
 * 바뀐 파일로 Figma 대조 검사를 돌릴 대상을 고른다. 검사는 매 PR이 아니라 화면 모양이 바뀌었을 수 있을 때만 돈다.
 * 경로는 저장소 루트 기준이다(`git diff --name-only`의 출력).
 */

/** 화면 모양을 바꿀 수 있는 파일. 로직(.ts)과 테스트, 스토리는 고르지 않는다 */
const isStyleSource = (file) => /\.(css|tsx)$/.test(file) && !/\.(test|stories)\.tsx$/.test(file);

/**
 * 모든 대상의 모양에 퍼지는 변경. 하나라도 있으면 대상 전부를 돌린다.
 * 토큰, 화면 문구(글자 폭과 로케이터가 바뀐다), 앱 레이아웃(글꼴, globals.css 포함)은 어느 파일이든, 공용 화면 부품은 CSS·TSX만,
 * 그리고 검사 자체와 검사가 쓰는 E2E 도우미·설정이다
 */
const isGlobal = (file) =>
  file.startsWith("packages/tokens/") ||
  file.startsWith("packages/i18n/messages/") ||
  (file.startsWith("apps/web/src/app/") && !/\.test\.tsx?$/.test(file)) ||
  (file.startsWith("apps/web/src/shared/ui/") && isStyleSource(file)) ||
  [
    "apps/web/e2e/figma/targets.ts",
    "apps/web/e2e/figma.spec.ts",
    "apps/web/e2e/figma/appBridge.ts",
    "apps/web/e2e/welcome.ts",
    "apps/web/playwright.config.ts",
    "apps/web/playwright.app.config.ts",
  ].includes(file);

/**
 * @param {string[]} changed 바뀐 파일
 * @param {{ name: string, sources: string[] }[]} targets `e2e/figma/targets.ts`의 대상
 * @returns {{ name: string, reason: string }[]} 돌릴 대상과 고른 까닭(처음 걸린 파일)
 */
export function pickFigmaTargets(changed, targets) {
  const global = changed.find(isGlobal);
  if (global) return targets.map((t) => ({ name: t.name, reason: global }));
  const picked = [];
  for (const t of targets) {
    const hit =
      changed.find((f) => f.startsWith(`apps/web/e2e/figma/snapshots/${t.name}.`)) ??
      changed.find((f) => isStyleSource(f) && t.sources.some((s) => f.startsWith(s)));
    if (hit) picked.push({ name: t.name, reason: hit });
  }
  return picked;
}

/**
 * 고른 대상을 돌릴 명령. 웹 대상은 웹 E2E, 앱 대상(build: "app")은 앱용 정적 빌드를 띄우는 `e2e:app`으로 돈다
 * @param {{ name: string }[]} picked pickFigmaTargets가 고른 대상
 * @param {{ name: string, build?: "app" }[]} targets `e2e/figma/targets.ts`의 대상
 * @returns {string[]}
 */
export function figmaCommands(picked, targets) {
  const isApp = (name) => targets.find((t) => t.name === name)?.build === "app";
  const web = picked.filter((p) => !isApp(p.name)).map((p) => p.name);
  const app = picked.filter((p) => isApp(p.name)).map((p) => p.name);
  return [
    ...(web.length ? [`E2E_PORT=3105 pnpm --filter @fumineko/web e2e figma --project=chromium -g "${web.join("|")}"`] : []),
    ...(app.length ? [`E2E_PORT=3105 pnpm --filter @fumineko/web e2e:app -g "${app.join("|")}"`] : []),
  ];
}
