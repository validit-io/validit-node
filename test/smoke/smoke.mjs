import { createRequire } from "node:module";
import * as sdk from "@validit/node";

await createRequire(import.meta.url)("./run.cjs")(sdk, "ESM (import)");
