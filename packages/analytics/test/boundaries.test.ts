import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// 이 패키지의 실제 eslint.config.mjs로 검사한다(vitest는 패키지 폴더에서 돈다).
const eslint = new ESLint();
const errors = async (code: string, filePath = "src/probe.ts") => {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((m) => m.message) ?? [];
};

describe("analytics src는 도메인 패키지와 상대 경로만 가져온다", () => {
  it.each([
    'import { z } from "zod";',
    'import type { FC } from "react";',
    'import { join } from "node:path";',
    'import posthog from "posthog-js";',
    'export const load = () => import("./index");',
  ])("%s 는 막는다", async (code) => {
    expect(await errors(code)).not.toEqual([]);
  });

  it("도메인 패키지와 상대 경로는 통과한다", async () => {
    expect(await errors('import { MILESTONES } from "@nobinobi/domain";\nimport "./index";\nexport const m = MILESTONES;\n')).toEqual([]);
  });
});
