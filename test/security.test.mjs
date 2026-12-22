// Segurança do transporte e das credenciais, com servidores HTTP reais em loopback e o fetch nativo do Node.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { afterEach, describe, it } from "node:test";
import { inspect } from "node:util";
import { Validit, ValiditAPIError, ValiditConnectionError, ValiditError } from "../dist/esm/index.js";
import { client, fakeFetch, rejection } from "./helpers.mjs";

const servers = [];
afterEach(async () => {
  // O Node 18 não fecha sozinho as conexões keep-alive ociosas no close().
  await Promise.all(
    servers.splice(0).map(
      (s) =>
        new Promise((resolve) => {
          s.close(resolve);
          s.closeAllConnections();
        }),
    ),
  );
});

async function serve(handler) {
  const s = createServer(handler);
  servers.push(s);
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  return `http://127.0.0.1:${s.address().port}`;
}

describe("flow_id e steps", () => {
  it("são recusados juntos antes de qualquer chamada HTTP", async () => {
    const { calls, fetch } = fakeFetch([{ status: 201, body: "{}" }]);
    const { c } = client(fetch);
    const err = await rejection(c.verifications.create({ flow_id: "3f6c1a52-8d0e-4b7a-9f21-6c3d2e1b0a99", steps: [{ type: "document" }] }));
    assert.ok(err instanceof ValiditError);
    assert.match(err.message, /flow_id e steps/);
    assert.equal(calls.length, 0);
  });

  it("steps vazio com flow_id segue para a API, como ela trata", async () => {
    const { calls, fetch } = fakeFetch([{ status: 201, body: "{}" }]);
    await client(fetch).c.verifications.create({ flow_id: "3f6c1a52-8d0e-4b7a-9f21-6c3d2e1b0a99", steps: [] });
    assert.equal(calls.length, 1);
  });
});

describe("valores que iriam para cabeçalhos", () => {
  it("recusa chave, User-Agent e Idempotency-Key com caracteres de controle ou fora do ASCII", async () => {
    for (const key of ["sk_test_x\n", "sk_test_ç", "sk test"]) assert.throws(() => new Validit(key), ValiditError);
    assert.throws(() => new Validit("sk_test_x", { userAgentSuffix: "loja\r\nX-Injetado: 1" }), ValiditError);
    const { calls, fetch } = fakeFetch([]);
    const { c } = client(fetch);
    for (const idempotencyKey of ["pedido\n1", "pedido-ç", "", "x".repeat(256)]) {
      assert.ok((await rejection(c.verifications.create({}, { idempotencyKey }))) instanceof ValiditError, idempotencyKey);
    }
    assert.equal(calls.length, 0);
  });
});

describe("transporte", () => {
  it("aceita HTTP só em loopback", () => {
    for (const baseUrl of ["http://127.0.0.1:8080", "http://127.1.2.3", "http://localhost:3000", "http://[::1]:9000", "https://api.exemplo.test/base"]) {
      assert.doesNotThrow(() => new Validit("sk_test_x", { baseUrl }), baseUrl);
    }
    for (const baseUrl of ["http://10.0.0.1", "http://192.168.0.10:8080", "http://localhost.exemplo.test", "http://api.validit.io", "https://api.validit.io#x", "api.validit.io"]) {
      assert.throws(() => new Validit("sk_test_x", { baseUrl }), ValiditError, baseUrl);
    }
  });

  it("não segue redirecionamento para outro host nem repete (fetch nativo)", async () => {
    let reached = 0;
    let attempts = 0;
    const other = await serve((req, res) => {
      reached++;
      res.end("{}");
    });
    const base = await serve((req, res) => {
      attempts++;
      res.writeHead(307, { location: `${other.replace("127.0.0.1", "localhost")}${req.url}` }).end();
    });
    const c = new Validit("sk_test_unitario", { baseUrl: base, maxRetries: 2 });
    const err = await rejection(c.verifications.get("v1"));
    assert.ok(err instanceof ValiditAPIError);
    assert.equal(err.status, 307);
    assert.equal(attempts, 1);
    assert.equal(reached, 0);
  });

  it("corta uma resposta real acima de 16 MiB sem esperar o fim (fetch nativo)", async () => {
    const chunk = Buffer.alloc(1024 * 1024, 0x61);
    const base = await serve((req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      let sent = 0;
      const pump = () => {
        while (sent < 64) {
          sent++;
          if (!res.write(chunk)) return void res.once("drain", pump);
        }
        res.end();
      };
      res.on("close", () => (sent = 64));
      pump();
    });
    const c = new Validit("sk_test_unitario", { baseUrl: base, maxRetries: 0 });
    assert.match((await rejection(c.verifications.get("v1"))).message, /16 MiB/);
  });

  it("erro de conexão não traz a query nem a chave", async () => {
    const base = await serve(() => {});
    await new Promise((resolve) => servers.pop()?.close(resolve));
    const c = new Validit("sk_test_unitario", { baseUrl: base, maxRetries: 0 });
    const err = await rejection(c.verifications.list({ q: "usuario-sintetico-77" }));
    assert.ok(err instanceof ValiditConnectionError);
    assert.match(err.message, /^validit: GET \/v1\/verifications: falha de conexão/);
    assert.ok(!err.message.includes("usuario-sintetico-77"), err.message);
    assert.ok(!err.message.includes("sk_test_unitario"), err.message);
  });

  it("não copia para a mensagem o texto de um fetch próprio que inclui a URL", async () => {
    const leaky = async (input) => {
      throw new Error(`request to ${String(input)} failed`);
    };
    const c = new Validit("sk_test_unitario", { baseUrl: "https://api.teste", fetch: leaky, maxRetries: 0 });
    const err = await rejection(c.verifications.list({ q: "usuario-sintetico-77" }));
    assert.ok(err instanceof ValiditConnectionError);
    assert.ok(!err.message.includes("usuario-sintetico-77"), err.message);
  });

  it("inspect e JSON do cliente não mostram a chave", () => {
    const c = new Validit("sk_test_segredo_unitario");
    assert.ok(!inspect(c, { depth: 5, showHidden: true }).includes("segredo_unitario"));
    assert.ok(!JSON.stringify(c).includes("segredo_unitario"));
  });
});
