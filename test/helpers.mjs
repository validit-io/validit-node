// Utilidades dos testes. Os testes usam só node:test e node:assert e carregam o pacote compilado (dist/esm), o mesmo
// código que seria publicado, para rodar igual em Node 18, 20, 22 e 24.
import { Validit } from "../dist/esm/index.js";

/**
 * fetch falso que grava cada chamada e responde da lista (a última se repete) ou da função.
 * Uma resposta é { status, body, headers } ou um Error, que é lançado como falha de rede.
 */
export function fakeFetch(replies) {
  const calls = [];
  const impl = async (input, init = {}) => {
    const req = { method: init.method ?? "GET", url: new URL(String(input)), headers: new Headers(init.headers), body: init.body, redirect: init.redirect };
    calls.push(req);
    const reply = typeof replies === "function" ? replies(req, calls.length) : (replies[Math.min(calls.length, replies.length) - 1] ?? { status: 200, body: "{}" });
    if (reply instanceof Error) throw reply;
    const status = reply.status ?? 200;
    return new Response(status === 204 ? null : (reply.body ?? "{}"), { status, headers: { "content-type": "application/json", ...reply.headers } });
  };
  return { calls, fetch: impl };
}

/** Cliente com chave sintética, fetch falso e espera entre tentativas gravada em vez de dormida. */
export function client(f, options = {}) {
  const c = new Validit("sk_test_unitario", { baseUrl: "https://api.teste", fetch: f, ...options });
  const waits = [];
  c.sleep = async (ms) => {
    waits.push(ms);
  };
  return { c, waits };
}

export function problem(status, code, headers = {}) {
  return {
    status,
    headers: { "content-type": "application/problem+json", "request-id": "req_123", ...headers },
    body: JSON.stringify({ type: "about:blank", title: "Erro", status, code, detail: "detalhe" }),
  };
}

/** Resolve com o erro lançado pela promessa; falha se ela resolver. */
export async function rejection(promise) {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error("esperado erro, a chamada resolveu");
}
