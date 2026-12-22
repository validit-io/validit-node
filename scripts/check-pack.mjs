// Confere o pacote como ele seria publicado, sem publicar: gera o .tgz com `pnpm pack`, confere a lista de arquivos e
// carrega o pacote extraído num projeto vazio por import (ESM) e por require (CommonJS). Precisa de dist/ (pnpm run build).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const work = mkdtempSync(join(tmpdir(), "validit-node-pack-"));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

try {
  execFileSync("pnpm", ["pack", "--pack-destination", work], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
  const [tgz] = readdirSync(work).filter((f) => f.endsWith(".tgz"));
  if (!tgz) throw new Error("pnpm pack não gerou o .tgz");
  const pkgDir = join(work, "projeto", "node_modules", "@validit", "node");
  mkdirSync(pkgDir, { recursive: true });
  execFileSync("tar", ["-xzf", join(work, tgz), "-C", pkgDir, "--strip-components=1"]);

  const files = walk(pkgDir).map((f) => relative(pkgDir, f).split("\\").join("/")).sort();
  const allowed = /^(package\.json|README\.md|CHANGELOG\.md|LICENSE|dist\/(esm|cjs)\/(package\.json|([a-z]+\/)?[a-z]+\.(js|d\.ts)))$/;
  const unexpected = files.filter((f) => !allowed.test(f));
  if (unexpected.length > 0) throw new Error(`arquivos fora do esperado no pacote: ${unexpected.join(", ")}`);
  for (const required of ["package.json", "README.md", "CHANGELOG.md", "LICENSE", "dist/esm/index.js", "dist/esm/index.d.ts", "dist/cjs/index.js", "dist/cjs/index.d.ts"]) {
    if (!files.includes(required)) throw new Error(`falta ${required} no pacote`);
  }

  const project = join(work, "projeto");
  writeFileSync(join(project, "package.json"), JSON.stringify({ name: "projeto-de-teste", private: true }) + "\n");
  writeFileSync(
    join(project, "esm.mjs"),
    'import { Validit, verifyWebhook, VERSION } from "@validit/node";\nif (typeof Validit !== "function" || typeof verifyWebhook !== "function" || !VERSION) process.exit(1);\n',
  );
  writeFileSync(
    join(project, "cjs.cjs"),
    'const { Validit, verifyWebhook, VERSION } = require("@validit/node");\nif (typeof Validit !== "function" || typeof verifyWebhook !== "function" || !VERSION) process.exit(1);\n',
  );
  execFileSync(process.execPath, ["esm.mjs"], { cwd: project, stdio: "inherit" });
  execFileSync(process.execPath, ["cjs.cjs"], { cwd: project, stdio: "inherit" });
  console.log(`pacote ${tgz}: ${files.length} arquivos, import e require ok em Node ${process.version}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
