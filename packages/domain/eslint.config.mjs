import { packageBoundaries } from "@fumineko/config/eslint";
import pkg from "./package.json" with { type: "json" };

// Stryker가 실행 중에 만드는 사본과 보고서는 검사하지 않는다
export default [{ ignores: [".stryker-tmp/", "reports/"] }, ...packageBoundaries(pkg)];
