import { describe, expect, it } from "vitest";
import { pickFigmaTargets } from "./figma-affected.mjs";

const targets = [
  { name: "yard-numbers", sources: ["apps/web/src/features/yard/"] },
  { name: "yard-decorate", sources: ["apps/web/src/features/yard/", "apps/web/src/entities/pet/"] },
  { name: "today-note", sources: ["apps/web/src/features/today/"] },
];
const names = (changed) => pickFigmaTargets(changed, targets).map((p) => p.name);

describe("Figma 대조 검사를 돌릴 대상 고르기", () => {
  it("대상 화면의 CSS나 TSX가 바뀌면 그 화면을 쓰는 대상만 고른다", () => {
    expect(names(["apps/web/src/features/yard/Yard.module.css"])).toEqual(["yard-numbers", "yard-decorate"]);
    expect(names(["apps/web/src/entities/pet/Pet.tsx"])).toEqual(["yard-decorate"]);
  });

  it("로직, 테스트, 스토리, 문서만 바뀌면 고르지 않는다", () => {
    expect(names(["apps/web/src/features/yard/useYard.ts", "apps/web/src/features/yard/Yard.test.tsx", "apps/web/src/features/yard/Yard.stories.tsx", "docs/design/design-system.md"])).toEqual([]);
  });

  it("토큰, 화면 문구, 공용 화면 부품, 앱 레이아웃이나 검사 자체가 바뀌면 대상 전부를 고른다", () => {
    for (const f of [
      "packages/tokens/src/tokens.json",
      "packages/i18n/messages/ko.json",
      "apps/web/src/shared/ui/Sheet.module.css",
      "apps/web/src/app/fonts.ts",
      "apps/web/e2e/figma/targets.ts",
      "apps/web/e2e/welcome.ts",
      "apps/web/playwright.config.ts",
    ]) {
      expect(names([f])).toEqual(["yard-numbers", "yard-decorate", "today-note"]);
    }
  });

  it("공용 화면 부품의 로직만 바뀌면 고르지 않는다", () => {
    expect(names(["apps/web/src/shared/ui/useSheet.ts"])).toEqual([]);
  });

  it("Figma 스냅샷을 다시 뽑으면 그 대상을 고른다", () => {
    expect(names(["apps/web/e2e/figma/snapshots/today-note.json"])).toEqual(["today-note"]);
  });
});
