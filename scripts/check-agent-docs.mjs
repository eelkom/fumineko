import { checkIndex } from "./agent-docs.mjs";

const errors = checkIndex();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
