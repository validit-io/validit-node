// Teste de fumaça do pacote compilado, sem framework de teste, para rodar em qualquer Node 18+.
// Recebe o módulo carregado por import (smoke.mjs) ou por require (smoke.cjs).
const assert = require("node:assert/strict");
const http = require("node:http");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { version } = require("../../package.json");

module.exports = async function run(sdk, label) {
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      assert.equal(req.headers.authorization, "Bearer sk_test_fumaca");
      assert.match(req.headers["user-agent"], new RegExp(`^validit-node/${version.replaceAll(".", "\\.")} `));
      if (req.method === "POST" && req.url === "/v1/verifications") {
        assert.ok(req.headers["idempotency-key"]);
        assert.deepEqual(JSON.parse(body), { external_user_id: "cliente-42" });
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify({ id: "v1", status: "pending", capture_url: "https://capture.example/c#cap_x" }));
        return;
      }
      if (req.method === "GET" && req.url === "/v1/verifications/v1") {
        res.writeHead(404, { "content-type": "application/problem+json", "request-id": "req_1" });
        res.end(JSON.stringify({ type: "about:blank", title: "Not Found", status: 404, code: "not_found" }));
        return;
      }
      res.writeHead(500);
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address();
    const client = new sdk.Validit("sk_test_fumaca", { baseUrl: `http://127.0.0.1:${port}` });
    const v = await client.verifications.create({ external_user_id: "cliente-42" });
    assert.equal(v.capture_url, "https://capture.example/c#cap_x");
    await assert.rejects(client.verifications.get("v1"), (err) => err instanceof sdk.ValiditAPIError && err.code === "not_found" && err.requestId === "req_1");
    const vectors = JSON.parse(readFileSync(join(__dirname, "../testdata/webhook-vectors.json"), "utf8"));
    for (const c of vectors.cases) {
      const verify = () => sdk.verifyWebhook(Buffer.from(c.body, "utf8"), c.headers, c.secret, { now: new Date(c.now * 1000) });
      if (c.valid) verify();
      else assert.throws(verify, sdk.WebhookVerificationError, c.name);
    }
    console.log(`${label}: ok em Node ${process.version} (${vectors.cases.length} vetores de webhook)`);
  } finally {
    server.close();
  }
};
