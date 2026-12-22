// Roda test/*.test.mjs com o executor de testes do próprio Node (node:test), sem dependência de framework, para a mesma
// suíte rodar em Node 18, 20, 22 e 24. Os testes carregam dist/esm: rode `pnpm run build` antes.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(join(root, "dist/esm/index.js"))) {
  console.error("dist/esm não existe; rode `pnpm run build` antes dos testes");
  process.exit(1);
}
const files = readdirSync(join(root, "test"))
  .filter((f) => f.endsWith(".test.mjs"))
  .sort()
  .map((f) => join("test", f));
const r = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...files], { cwd: root, stdio: "inherit" });
process.exit(r.status ?? 1);
