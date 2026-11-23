import { readFileSync } from "node:fs";
import { checkCommit } from "./commit-rules.mjs";

const errors = checkCommit(readFileSync(process.argv[2], "utf8"));
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
