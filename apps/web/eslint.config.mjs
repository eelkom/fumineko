import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";
import { boundaries } from "@nobinobi/config/eslint";

export default defineConfig([...nextVitals, ...nextTs, ...boundaries, globalIgnores([".next/**", "next-env.d.ts"])]);
