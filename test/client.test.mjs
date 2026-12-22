import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { describe, it } from "node:test";
import { DEFAULT_BASE_URL, VERSION, Validit, ValiditAPIError, ValiditConnectionError, ValiditError, ValiditTimeoutError } from "../dist/esm/index.js";
import { client, fakeFetch, problem, rejection } from "./helpers.mjs";

const created = JSON.stringify({ id: "v1", status: "pending", capture_url: "https://capture.example/c#cap_x" });

describe("Validit", () => {
  it("exige a chave secreta e valida a baseUrl", () => {
    for (const baseUrl of ["http://example.com", "https://user:pass@example.com", "https://example.com?x=1"]) {
      assert.throws(() => new Validit("sk_test_x", { baseUrl }), ValiditError);
    }
    assert.throws(() => new Validit(""), ValiditError);
    assert.throws(() => new Validit("sk_test_x", { baseUrl: "ftp://x" }), ValiditError);
    assert.throws(() => new Validit("sk_test_x", { maxRetries: -1 }), ValiditError);
    assert.throws(() => new Validit("sk_test_x", { timeoutMs: -1 }), ValiditError);
    assert.equal(DEFAULT_BASE_URL, "https://api.validit.io");
  });

  it("recusa limites de tempo que o setTimeout não respeita", () => {
    for (const option of ["timeoutMs", "uploadTimeoutMs"]) {
      for (const value of [Infinity, 2 ** 31, Number.MAX_SAFE_INTEGER, NaN, -1]) {
        assert.throws(() => new Validit("sk_test_x", { [option]: value }), ValiditError, `${option}=${value}`);
      }
      for (const value of [0, 2 ** 31 - 1]) assert.ok(new Validit("sk_test_x", { [option]: value }));
    }
  });

  it("a espera entre tentativas não acumula ouvintes no signal", async () => {
    const c = new Validit("sk_test_x");
    const ac = new AbortController();
    for (let i = 0; i < 3; i++) await c.sleep(1, ac.signal);
    assert.equal(getEventListeners(ac.signal, "abort").length, 0);
    const waiting = c.sleep(60_000, ac.signal);
    ac.abort(new Error("cancelado"));
    assert.equal((await rejection(waiting)).message, "cancelado");
    assert.equal(getEventListeners(ac.signal, "abort").length, 0);
  });

  it("recusa rodar onde existe document (navegador)", () => {
    globalThis.document = {};
    try {
      assert.throws(() => new Validit("sk_test_x"), /navegador/);
    } finally {
      delete globalThis.document;
    }
  });
});

describe("verifications.create", () => {
  it("envia autenticação, User-Agent, Idempotency-Key e o corpo", async () => {
    const { calls, fetch } = fakeFetch([{ status: 201, body: created }]);
    const { c } = client(fetch, { userAgentSuffix: "loja/2.0" });
    const v = await c.verifications.create({ external_user_id: "cliente-42", sandbox_scenario: "approved" });
    assert.match(v.capture_url, /cap_/);
    const [req] = calls;
    assert.equal(req.method, "POST");
    assert.equal(req.url.pathname, "/v1/verifications");
    assert.equal(req.headers.get("authorization"), "Bearer sk_test_unitario");
    assert.match(req.headers.get("user-agent"), new RegExp(`^validit-node/${VERSION.replace(/\./g, "\\.")} \\(node v.+\\) loja/2\\.0$`));
    assert.match(req.headers.get("idempotency-key"), /^validit-node-[0-9a-f]{32}$/);
    assert.equal(req.headers.get("content-type"), "application/json");
    assert.equal(req.redirect, "manual");
    assert.deepEqual(JSON.parse(String(req.body)), { external_user_id: "cliente-42", sandbox_scenario: "approved" });
  });

  it("gera um Idempotency-Key novo por chamada", async () => {
    const { calls, fetch } = fakeFetch([{ status: 201, body: created }]);
    const { c } = client(fetch);
    await c.verifications.create({});
    await c.verifications.create({});
    assert.notEqual(calls[0].headers.get("idempotency-key"), calls[1].headers.get("idempotency-key"));
  });

  it("repete falhas transitórias com o mesmo Idempotency-Key e respeita Retry-After", async () => {
    const { calls, fetch } = fakeFetch([problem(503, "worker_busy", { "retry-after": "2" }), new TypeError("fetch failed"), { status: 201, body: created }]);
    const { c, waits } = client(fetch);
    await c.verifications.create({}, { idempotencyKey: "pedido-1001" });
    assert.deepEqual(
      calls.map((r) => r.headers.get("idempotency-key")),
      ["pedido-1001", "pedido-1001", "pedido-1001"],
    );
    assert.equal(waits[0], 2000);
    assert.ok(waits[1] >= 500 && waits[1] <= 1000, `espera ${waits[1]}`);
  });

  it("recusa Idempotency-Key longo demais", async () => {
    const { fetch } = fakeFetch([]);
    assert.ok((await rejection(client(fetch).c.verifications.create({}, { idempotencyKey: "x".repeat(256) }))) instanceof ValiditError);
  });
});

it("rejeita IDs que podem alterar o caminho da chamada", async () => {
  const { calls, fetch } = fakeFetch([]);
  const { c } = client(fetch);
  for (const id of [".", "..", "%2e%2e", "a/b", "a\\b", "", "a?b", "a#b"]) {
    assert.ok((await rejection(c.verifications.erase(id))) instanceof ValiditError, id);
    assert.ok((await rejection(c.verifications.get(id))) instanceof ValiditError, id);
    assert.ok((await rejection(c.flows.get(id))) instanceof ValiditError, id);
  }
  assert.equal(calls.length, 0);
});

it("limita respostas em bytes sem truncar JSON dentro do limite", async () => {
  const limit = 16 * 1024 * 1024;
  for (const [size, reject] of [
    [limit, false],
    [limit + 1, true],
  ]) {
    const body = JSON.stringify({ padding: "a".repeat(size - 14) });
    assert.equal(Buffer.byteLength(body), size);
    const { c } = client(fakeFetch([{ body }]).fetch);
    if (reject) assert.match((await rejection(c.verifications.get("v1"))).message, /16 MiB/);
    else assert.ok(await c.verifications.get("v1"));
  }
});

describe("repetições", () => {
  it("GET repete até o limite e devolve o último erro", async () => {
    const { calls, fetch } = fakeFetch(() => ({ status: 502, body: "<html>" }));
    const { c } = client(fetch, { maxRetries: 3 });
    const err = await rejection(c.verifications.get("v1"));
    assert.ok(err instanceof ValiditAPIError);
    assert.equal(err.status, 502);
    assert.equal(calls.length, 4);
  });

  it("DELETE é repetido: apagar de novo dá o mesmo resultado", async () => {
    const { calls, fetch } = fakeFetch([{ status: 504 }, { status: 204 }]);
    await client(fetch).c.verifications.erase("v1");
    assert.equal(calls.length, 2);
  });

  it("não repete chamadas sem idempotência", async () => {
    const { calls, fetch } = fakeFetch(() => ({ status: 503 }));
    const { c } = client(fetch);
    assert.ok((await rejection(c.sandbox.simulateFlowDraft("f1", { sandbox_scenario: "declined" }))) instanceof ValiditAPIError);
    assert.ok((await rejection(c.verifications.uploadMedia("v1", { node_id: "document_1", side: "front", file: new Uint8Array([1]) }))) instanceof ValiditAPIError);
    assert.equal(calls.length, 2);
  });

  it("não repete falha de rede em chamadas sem idempotência", async () => {
    const { calls, fetch } = fakeFetch(() => new TypeError("fetch failed"));
    const { c } = client(fetch);
    assert.ok((await rejection(c.verifications.uploadMedia("v1", { node_id: "document_1", side: "front", file: new Uint8Array([1]) }))) instanceof ValiditConnectionError);
    assert.equal(calls.length, 1);
  });

  it("não repete erros permanentes, nem 429 sem Retry-After", async () => {
    for (const [status, code] of [
      [404, "not_found"],
      [429, "capture.attempts_exceeded"],
      [422, "IDEMPOTENCY_CONFLICT"],
      [500, "internal"],
    ]) {
      const { calls, fetch } = fakeFetch(() => problem(status, code));
      const err = await rejection(client(fetch).c.verifications.get("v1"));
      assert.equal(err.code, code);
      assert.equal(err.requestId, "req_123");
      assert.equal(calls.length, 1);
    }
  });

  it("429 com Retry-After é repetido", async () => {
    const { calls, fetch } = fakeFetch([problem(429, "rate_limited", { "retry-after": "7" }), { body: '{"data":[]}' }]);
    const { c, waits } = client(fetch);
    assert.deepEqual(await c.flows.list(), []);
    assert.equal(calls.length, 2);
    assert.deepEqual(waits, [7000]);
  });

  it("Retry-After acima de 30 s é limitado", async () => {
    const { fetch } = fakeFetch([problem(503, "worker_busy", { "retry-after": "3600" }), { body: '{"data":[]}' }]);
    const { c, waits } = client(fetch);
    await c.flows.list();
    assert.deepEqual(waits, [30000]);
  });

  it("timeout por tentativa vira ValiditTimeoutError", async () => {
    const slow = (_, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const c = new Validit("sk_test_x", { baseUrl: "https://api.teste", fetch: slow, timeoutMs: 20, maxRetries: 0 });
    assert.ok((await rejection(c.verifications.get("v1"))) instanceof ValiditTimeoutError);
  });

  it("signal cancelado interrompe e não repete", async () => {
    const ac = new AbortController();
    const { calls, fetch } = fakeFetch(() => {
      ac.abort(new Error("cancelado"));
      return { status: 503 };
    });
    const { c } = client(fetch);
    await rejection(c.verifications.get("v1", { signal: ac.signal }));
    assert.equal(calls.length, 1);
  });

  it("falha de rede vira ValiditConnectionError", async () => {
    const { fetch } = fakeFetch(() => new TypeError("fetch failed"));
    const { c } = client(fetch, { maxRetries: 0 });
    assert.ok((await rejection(c.flows.get("f1"))) instanceof ValiditConnectionError);
  });
});

describe("erros da API", () => {
  it("traz os campos do problem document", async () => {
    const { fetch } = fakeFetch([
      { status: 422, body: JSON.stringify({ type: "about:blank", title: "Unprocessable", status: 422, code: "flow_invalid", request_id: "req_9", errors: [{ pointer: "/nodes/0", code: "x", detail: "y" }] }) },
    ]);
    const err = await rejection(client(fetch).c.verifications.create({ flow_id: "3f6c1a52-8d0e-4b7a-9f21-6c3d2e1b0a99" }));
    assert.ok(err instanceof ValiditAPIError);
    assert.equal(err.code, "flow_invalid");
    assert.equal(err.requestId, "req_9");
    assert.equal(err.errors?.[0]?.pointer, "/nodes/0");
    assert.match(err.message, /422 flow_invalid/);
  });

  it("request_id vem do cabeçalho quando o corpo não traz", async () => {
    const { fetch } = fakeFetch([{ status: 401, headers: { "request-id": "req_cabecalho" }, body: '{"type":"about:blank","title":"Unauthorized","status":401,"code":"unauthenticated"}' }]);
    const err = await rejection(client(fetch).c.flows.get("f1"));
    assert.equal(err.requestId, "req_cabecalho");
    assert.equal(err.code, "unauthenticated");
  });
});

describe("listagem, apagamento e envio", () => {
  it("list envia os filtros e listAll segue o cursor", async () => {
    const { calls, fetch } = fakeFetch((req) =>
      req.url.searchParams.get("cursor")
        ? { body: JSON.stringify({ data: [{ id: "b", status: "approved", reason_codes: [], created_at: "2026-11-18T11:00:00Z" }] }) }
        : { body: JSON.stringify({ data: [{ id: "a", status: "approved", reason_codes: [], created_at: "2026-11-18T12:00:00Z" }], next_cursor: "c2" }) },
    );
    const { c } = client(fetch);
    const ids = [];
    for await (const v of c.verifications.listAll({ status: "approved", from: "2026-11-01T00:00:00Z", limit: 50 })) ids.push(v.id);
    assert.deepEqual(ids, ["a", "b"]);
    assert.equal(calls[0].url.search, "?status=approved&from=2026-11-01T00%3A00%3A00Z&limit=50");
    assert.equal(calls[1].url.searchParams.get("cursor"), "c2");
    for (const limit of [0, 101, 1.5]) assert.ok((await rejection(c.verifications.list({ limit }))) instanceof ValiditError);
  });

  it("erase usa DELETE e recusa id com barra", async () => {
    const { calls, fetch } = fakeFetch([{ status: 204 }]);
    const { c } = client(fetch);
    assert.equal(await c.verifications.erase("3f6c1a52-8d0e-4b7a-9f21-6c3d2e1b0a99"), undefined);
    assert.equal(`${calls[0].method} ${calls[0].url.pathname}`, "DELETE /v1/verifications/3f6c1a52-8d0e-4b7a-9f21-6c3d2e1b0a99");
    assert.ok((await rejection(c.verifications.erase("../api-keys"))) instanceof ValiditError);
  });

  it("uploadMedia envia multipart com node_id, side e file", async () => {
    const { calls, fetch } = fakeFetch([{ status: 201, body: JSON.stringify({ media_id: "m1", accepted: true, codes: [], submitted: false }) }]);
    const { c } = client(fetch);
    const res = await c.verifications.uploadMedia("v1", { node_id: "document_1", side: "front", file: new Uint8Array([0x89, 0x50]), filename: "frente.png", content_type: "image/png" });
    assert.equal(res.media_id, "m1");
    const form = calls[0].body;
    assert.equal(form.get("node_id"), "document_1");
    assert.equal(form.get("side"), "front");
    const file = form.get("file");
    assert.equal(file.name, "frente.png");
    assert.equal(file.type, "image/png");
    assert.equal(calls[0].headers.get("idempotency-key"), null);
    assert.ok((await rejection(c.verifications.uploadMedia("v1", { node_id: "document_1", side: "lado", file: new Uint8Array([1]) }))) instanceof ValiditError);
  });
});
