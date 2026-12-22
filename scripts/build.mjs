// Compila src/ duas vezes com o tsc: ESM em dist/esm e CommonJS em dist/cjs, cada um com o seu package.json de tipo.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });
const builds = [
  { dir: "esm", type: "module", args: ["--module", "NodeNext", "--moduleResolution", "NodeNext"] },
  { dir: "cjs", type: "commonjs", args: ["--module", "CommonJS", "--moduleResolution", "Node10", "--verbatimModuleSyntax", "false"] },
];
for (const b of builds) {
  const out = join(dist, b.dir);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "package.json"), JSON.stringify({ type: b.type }) + "\n");
  execFileSync(process.execPath, [tsc, "-p", join(root, "tsconfig.build.json"), "--outDir", out, ...b.args], { stdio: "inherit" });
}
console.log("dist/esm e dist/cjs prontos");
