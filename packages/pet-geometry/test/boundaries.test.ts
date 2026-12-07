import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

// 이 패키지의 실제 eslint.config.mjs로 검사한다(vitest는 패키지 폴더에서 돈다).
const eslint = new ESLint();
const errors = async (code: string, filePath = "src/probe.ts") => {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((m) => m.message) ?? [];
};

// ESLint 설정과 플러그인을 처음 불러오는 데 몇 초 걸린다. 그 시간은 준비 단계가 맡고, 각 검사는 기본 제한 시간 안에 끝난다
beforeAll(async () => {
  await errors("export {};\n");
}, 60_000);

describe("AC-2 pet-geometry src는 상대 경로만 가져온다", () => {
  it.each([
    'import { z } from "zod";',
    'import type { FC } from "react";',
    'import { join } from "node:path";',
    'import { FRAME } from "@fumineko/domain";',
    'export const load = () => import("./index");',
  ])("AC-2 %s 는 막는다", async (code) => {
    expect(await errors(code)).not.toEqual([]);
  });

  it("AC-2 상대 경로는 통과한다", async () => {
    expect(await errors('import * as a from "./index";\nimport b from "../package.json";\nexport { a, b };')).toEqual([]);
  });
});
