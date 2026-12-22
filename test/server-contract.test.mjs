// Comportamentos do servidor que o OpenAPI não descreve e que o SDK precisa acompanhar: limites e tempos do envio de
// arquivo, regras do Idempotency-Key e eventos aml.* nos webhooks.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { DEFAULT_UPLOAD_TIMEOUT_MS, MAX_UPLOAD_BYTES, ValiditError, ValiditTimeoutError, verifyWebhook } from "../dist/esm/index.js";
import { client, fakeFetch, rejection } from "./helpers.mjs";

const created = { status: 201, body: JSON.stringify({ id: "v1", status: "pending" }) };

/** fetch que só responde depois de `ms`, respeitando o abort como o fetch nativo. */
function slowFetch(ms, reply) {
  return (_input, init = {}) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => resolve(new Response(reply.body, { status: reply.status, headers: { "content-type": "application/json" } })), ms);
      init.signal?.addEventListener("abort", () => {
        clearTimeout(t);
        reject(init.signal.reason ?? new Error("aborted"));
      });
    });
}

describe("envio de arquivo", () => {
  it("recusa arquivo acima de 15 MiB antes de enviar", async () => {
    const f = fakeFetch([created]);
    const { c } = client(f.fetch);
    const err = await rejection(c.verifications.uploadMedia("v1", { node_id: "document_1", side: "front", file: new Uint8Array(MAX_UPLOAD_BYTES + 1) }));
    assert.ok(err instanceof ValiditError);
    assert.equal(f.calls.length, 0);
  });

  it("usa o próprio timeout, maior que o das outras chamadas", async () => {
    assert.ok(DEFAULT_UPLOAD_TIMEOUT_MS >= 120_000, "a API responde um envio em até 120 s");
    const reply = { status: 201, body: JSON.stringify({ media_id: "m1", accepted: true, codes: [], submitted: true }) };
    const { c } = client(slowFetch(150, reply), { timeoutMs: 50, uploadTimeoutMs: 2_000, maxRetries: 0 });
    const res = await c.verifications.uploadMedia("v1", { node_id: "document_1", side: "front", file: new Uint8Array([37, 80, 68, 70]) });
    assert.equal(res.submitted, true);
    const err = await rejection(c.verifications.get("v1"));
    assert.ok(err instanceof ValiditTimeoutError, String(err));
  });
});

describe("Idempotency-Key", () => {
  it("segue as regras do servidor antes de qualquer chamada", async () => {
    const f = fakeFetch([created]);
    const { c } = client(f.fetch);
    for (const key of [" pedido-1", "pedido-1 ", "a".repeat(256), "pedido\n1", ""]) {
      const err = await rejection(c.verifications.create({}, { idempotencyKey: key }));
      assert.ok(err instanceof ValiditError, JSON.stringify(key));
    }
    assert.equal(f.calls.length, 0);
    await c.verifications.create({}, { idempotencyKey: "pedido 1001" });
    await c.verifications.create({ flow_id: "f1", steps: [] });
    assert.equal(f.calls.length, 2);
  });
});

describe("webhook-signature com linhas juntadas", () => {
  it("aceita a assinatura válida antes de \", \" como o Node junta cabeçalhos repetidos", () => {
    const secret = `whsec_${Buffer.from("segredo-rotacao").toString("base64")}`;
    const body = JSON.stringify({ type: "verification.created", timestamp: "2026-11-18T12:00:00Z", data: { id: "v1", status: "pending", reasons: [], flow: { id: null, version: 0, path: [] } } });
    const ts = "1795000000";
    const sig = createHmac("sha256", Buffer.from("segredo-rotacao")).update(`msg_r.${ts}.`).update(body).digest("base64");
    const now = new Date(1795000000 * 1000);
    for (const header of [`v1,${sig}, v1,bm90LWVzdGEtYXNzaW5hdHVyYQ==`, [`v1,${sig}`, "v1,bm90LWVzdGEtYXNzaW5hdHVyYQ=="], `v1,bm90LWVzdGEtYXNzaW5hdHVyYQ==, v1,${sig}`]) {
      const ev = verifyWebhook(body, { "webhook-id": "msg_r", "webhook-timestamp": ts, "webhook-signature": header }, secret, { now });
      assert.equal(ev.type, "verification.created");
    }
  });
});

describe("webhooks aml.*", () => {
  it("devolve o data do evento de AML como veio", () => {
    const secret = `whsec_${Buffer.from("segredo-de-teste-aml").toString("base64")}`;
    const body = JSON.stringify({
      type: "aml.case.closed",
      timestamp: "2026-11-18T12:00:00Z",
      data: { id: "c1", account: "conta-9", outcome: "cleared", severity: "high", alerts: 3, closed_at: "2026-11-18T12:00:00Z" },
    });
    const ts = "1795000000";
    const sig = createHmac("sha256", Buffer.from("segredo-de-teste-aml")).update(`msg_aml.${ts}.`).update(body).digest("base64");
    const ev = verifyWebhook(body, { "webhook-id": "msg_aml", "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` }, secret, { now: new Date(1795000000 * 1000) });
    assert.equal(ev.type, "aml.case.closed");
    if (ev.type === "aml.case.closed" || ev.type === "aml.alert.created") {
      assert.equal(ev.data.alerts, 3);
    }
  });
});
