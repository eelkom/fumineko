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

describe("AC-1 domain src는 선언한 의존성(zod)과 상대 경로만 가져온다", () => {
  it.each([
    'import { useState } from "react";',
    'import type { FC } from "react";',
    'import { readFileSync } from "node:fs";',
    'import { readFileSync } from "fs";',
    'import x from "@fumineko/web";',
    'import { tokens } from "@fumineko/tokens";',
    'import { m } from "@fumineko/i18n/src/index";',
    'export { z } from "zodiac";',
    'export const load = () => import("./schema");',
    'import { useState } from "zod/../react";',
    'import { z } from "ZOD";',
    '/// <reference types="node" />\nexport const env = 1;',
  ])("AC-1 %s 는 막는다", async (code) => {
    expect(await errors(code)).not.toEqual([]);
  });

  it("AC-1 zod·zod/mini·상대 경로는 통과한다", async () => {
    expect(await errors('import * as z from "zod/mini";\nimport { z as zz } from "zod";\nimport { MOODS } from "./constants";\nexport { z, zz, MOODS };')).toEqual([]);
  });

  it("test는 개발 의존성도 쓸 수 있다", async () => {
    expect(await errors('import fc from "fast-check";\nimport { it } from "vitest";\nimport { entry } from "../src";\nexport { fc, it, entry };', "test/probe.test.ts")).toEqual([]);
    expect(await errors('import { render } from "@testing-library/react";\nexport { render };', "test/probe.test.ts")).not.toEqual([]);
  });
});
