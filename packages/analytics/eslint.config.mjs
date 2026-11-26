import { packageBoundaries } from "@nobinobi/config/eslint";
import pkg from "./package.json" with { type: "json" };

export default packageBoundaries(pkg);
