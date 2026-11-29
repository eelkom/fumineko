import { packageBoundaries } from "@fumineko/config/eslint";
import pkg from "./package.json" with { type: "json" };

export default packageBoundaries(pkg);
