import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { Validit, WEBHOOK_TOLERANCE_SECONDS, WebhookVerificationError, verifyWebhook } from "../dist/esm/index.js";

/** Webhooks assinados pela API da validit com segredos de teste. */
const file = JSON.parse(readFileSync(new URL("./testdata/webhook-vectors.json", import.meta.url), "utf8"));

const secret = `whsec_${Buffer.from("segredo-de-teste-do-sdk-node").toString("base64")}`;

function sign(id, ts, body, key = secret) {
  const mac = createHmac("sha256", Buffer.from(key.replace(/^whsec_/, ""), "base64"));
  return `v1,${mac.update(`${id}.${ts}.`).update(body).digest("base64")}`;
}

describe("vetores gerados pelo código de webhook da plataforma", () => {
  it("usa a mesma tolerância", () => {
    assert.equal(file.tolerance_seconds, WEBHOOK_TOLERANCE_SECONDS);
    assert.ok(file.cases.length > 10);
    assert.ok(file.cases.some((v) => v.valid) && file.cases.some((v) => !v.valid));
  });

  for (const v of file.cases) {
    it(v.name, () => {
      const run = () => verifyWebhook(Buffer.from(v.body, "utf8"), v.headers, v.secret, { now: new Date(v.now * 1000) });
      if (v.valid) assert.equal(typeof run(), "object");
      else assert.throws(run, WebhookVerificationError);
    });
  }
});

describe("verifyWebhook", () => {
  const body = JSON.stringify({ type: "verification.decided", timestamp: "2026-11-18T12:00:00Z", data: { id: "v1", status: "approved", reasons: [], flow: { id: null, version: 0, path: [] } } });

  it("recusa relógio inválido mesmo com assinatura correta", () => {
    const ts = 1795000000;
    const headers = { "webhook-id": "evt", "webhook-timestamp": String(ts), "webhook-signature": sign("evt", ts, body) };
    assert.throws(() => verifyWebhook(body, headers, secret, { now: new Date(NaN) }), WebhookVerificationError);
  });

  it("aceita até 5 minutos de diferença e recusa 1 segundo a mais, nos dois sentidos", () => {
    const ts = 1795000000;
    const headers = { "webhook-id": "evt", "webhook-timestamp": String(ts), "webhook-signature": sign("evt", ts, body) };
    for (const delta of [-300, 300]) verifyWebhook(body, headers, secret, { now: new Date((ts + delta) * 1000) });
    for (const delta of [-301, 301]) assert.throws(() => verifyWebhook(body, headers, secret, { now: new Date((ts + delta) * 1000) }), /tolerância/);
  });

  it("aceita Headers do fetch, string e o relógio atual", () => {
    const ts = Math.floor(Date.now() / 1000);
    const headers = new Headers({ "webhook-id": "evt_1", "webhook-timestamp": String(ts), "webhook-signature": sign("evt_1", ts, body) });
    const ev = new Validit("sk_test_x").webhooks.verify(body, headers, secret);
    assert.equal(ev.type, "verification.decided");
    assert.equal(ev.data.status, "approved");
  });

  it("aceita req.headers do Node com nomes em qualquer caixa e ArrayBuffer", () => {
    const ts = 1795000000;
    const headers = { "Webhook-Id": "evt_2", "webhook-timestamp": String(ts), "WEBHOOK-SIGNATURE": [sign("evt_2", ts, body)] };
    const raw = new TextEncoder().encode(body);
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    assert.equal(verifyWebhook(ab, headers, secret, { now: new Date(ts * 1000) }).data.id, "v1");
  });

  it("recusa o JSON já interpretado e explica o corpo bruto", () => {
    assert.throws(() => verifyWebhook(JSON.parse(body), {}, secret), /corpo bruto/);
  });

  it("corpo reserializado não confere", () => {
    const ts = 1795000000;
    const headers = { "webhook-id": "evt", "webhook-timestamp": String(ts), "webhook-signature": sign("evt", ts, body) };
    const reformatted = JSON.stringify(JSON.parse(body), null, 2);
    assert.throws(() => verifyWebhook(reformatted, headers, secret, { now: new Date(ts * 1000) }), WebhookVerificationError);
  });

  it("assinatura válida com corpo que não é JSON vira SyntaxError", () => {
    const ts = 1795000000;
    const headers = { "webhook-id": "evt_3", "webhook-timestamp": String(ts), "webhook-signature": sign("evt_3", ts, "nao json") };
    assert.throws(() => verifyWebhook("nao json", headers, secret, { now: new Date(ts * 1000) }), SyntaxError);
  });

  it("segredo malformado não confere e a mensagem não traz o segredo", () => {
    const headers = { "webhook-id": "evt_4", "webhook-timestamp": "1795000000", "webhook-signature": "v1,AAAA" };
    for (const s of ["", "whsec_", "whsec_%%%"]) {
      assert.throws(() => verifyWebhook("{}", headers, s, { now: new Date(1795000000 * 1000) }), WebhookVerificationError);
    }
    const err = (() => {
      try {
        verifyWebhook("{}", headers, secret, { now: new Date(1795000000 * 1000) });
      } catch (e) {
        return e;
      }
    })();
    assert.ok(err instanceof WebhookVerificationError);
    assert.ok(!err.message.includes(secret.slice(6)));
  });
});
