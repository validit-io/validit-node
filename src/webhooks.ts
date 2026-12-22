import { createHmac, timingSafeEqual } from "node:crypto";
import { WebhookVerificationError } from "./errors.js";
import type { WebhookEvent } from "./types.js";

/** Maior diferença aceita, em segundos, entre o webhook-timestamp e o relógio de quem recebe (5 minutos). */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/** Cabeçalhos recebidos: um `Headers` do fetch ou o objeto `req.headers` do Node, Express, Fastify e afins. */
export type WebhookHeaders = Headers | Record<string, string | string[] | undefined>;

/** Corpo bruto exatamente como chegou: Buffer, Uint8Array, ArrayBuffer ou string sem reformatação. */
export type RawBody = string | Uint8Array | ArrayBuffer;

/** Opções de verifyWebhook; `now` serve para testes. */
export interface VerifyWebhookOptions {
  now?: Date;
}

function header(headers: WebhookHeaders, name: string): string {
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name) ?? "";
  }
  for (const [key, value] of Object.entries(headers as Record<string, string | string[] | undefined>)) {
    if (key.toLowerCase() === name) return Array.isArray(value) ? value.join(" ") : (value ?? "");
  }
  return "";
}

function bytes(body: RawBody): Uint8Array {
  if (typeof body === "string") return new TextEncoder().encode(body);
  if (body instanceof Uint8Array) return body;
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  throw new TypeError(
    "validit: passe o corpo bruto do webhook (Buffer, Uint8Array, ArrayBuffer ou string), não o JSON já interpretado; no Express use express.raw({ type: \"application/json\" })",
  );
}

function decodeBase64(value: string): Buffer | null {
  if (value === "" || !/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) return null;
  return Buffer.from(value, "base64");
}

/**
 * Confere os cabeçalhos Standard Webhooks 1.0.0 contra o corpo bruto, com o segredo `whsec_` do endpoint, e devolve o
 * evento. Lança WebhookVerificationError se não conferir. Use os bytes exatos recebidos, antes de qualquer parse do JSON.
 */
export function verifyWebhook(rawBody: RawBody, headers: WebhookHeaders, secret: string, options: VerifyWebhookOptions = {}): WebhookEvent {
  const body = bytes(rawBody);
  const id = header(headers, "webhook-id");
  const ts = header(headers, "webhook-timestamp");
  const signatures = header(headers, "webhook-signature");
  if (!id || !ts || !signatures) throw new WebhookVerificationError("validit: assinatura do webhook não confere: cabeçalho ausente");
  if (!/^-?\d+$/.test(ts)) throw new WebhookVerificationError("validit: assinatura do webhook não confere: webhook-timestamp inválido");
  const now = Math.floor((options.now ?? new Date()).getTime() / 1000);
  const delta = now - Number(ts);
  if (!Number.isFinite(now) || !Number.isSafeInteger(Number(ts)) || delta > WEBHOOK_TOLERANCE_SECONDS || delta < -WEBHOOK_TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("validit: assinatura do webhook não confere: webhook-timestamp fora da tolerância de 5 minutos");
  }
  const key = decodeBase64(typeof secret === "string" ? secret.replace(/^whsec_/, "") : "");
  if (!key || key.length === 0) throw new WebhookVerificationError("validit: assinatura do webhook não confere: segredo whsec_ inválido");
  const want = createHmac("sha256", key).update(`${id}.${ts}.`).update(body).digest();
  let ok = false;
  // Headers.get e o req.headers do Node juntam linhas repetidas com ", ": a vírgula final de cada assinatura é descartada.
  for (const raw of signatures.split(/\s+/)) {
    const entry = raw.endsWith(",") ? raw.slice(0, -1) : raw;
    const comma = entry.indexOf(",");
    if (comma < 0 || entry.slice(0, comma) !== "v1") continue;
    const got = decodeBase64(entry.slice(comma + 1));
    if (got && got.length === want.length && timingSafeEqual(got, want)) ok = true;
  }
  if (!ok) throw new WebhookVerificationError("validit: assinatura do webhook não confere: nenhuma assinatura v1 confere");
  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new SyntaxError("validit: corpo do webhook não é um evento JSON");
  }
  return event as WebhookEvent;
}
