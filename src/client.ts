import { randomUUID } from "node:crypto";
import { ValiditAPIError, ValiditConnectionError, ValiditError, ValiditTimeoutError } from "./errors.js";
import type {
  CreateVerificationRequest,
  Flow,
  FlowSimulation,
  FlowVersion,
  ListVerificationsQuery,
  SimulateFlowDraftRequest,
  UploadMediaParams,
  UploadResult,
  Verification,
  VerificationPage,
  VerificationSummary,
  WebhookEvent,
} from "./types.js";
import { VERSION } from "./version.js";
import { type RawBody, type VerifyWebhookOptions, type WebhookHeaders, verifyWebhook } from "./webhooks.js";

/** Endereço da API; sandbox e produção usam o mesmo host, e o prefixo da chave escolhe o ambiente. */
export const DEFAULT_BASE_URL = "https://api.validit.io";
/** Tempo máximo de cada tentativa, em milissegundos. */
export const DEFAULT_TIMEOUT_MS = 60_000;
/**
 * Tempo máximo de cada envio de arquivo em uploadMedia, em milissegundos. A API inspeciona o arquivo antes de responder
 * (até 90 s) e fecha a resposta em 120 s; um limite menor cortaria envios que o servidor ainda está aceitando.
 */
export const DEFAULT_UPLOAD_TIMEOUT_MS = 120_000;
/** Maior arquivo aceito por uploadMedia (15 MiB), o mesmo limite da API. */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
/** Quantas vezes uma requisição idempotente é repetida depois da primeira falha transitória. */
export const DEFAULT_MAX_RETRIES = 2;

const MAX_BACKOFF_MS = 8_000;
const MAX_RETRY_AFTER_MS = 30_000;
// Maior atraso que o setTimeout aceita; acima disso (ou Infinity) o Node dispara em 1 ms.
const MAX_TIMER_MS = 2 ** 31 - 1;
// As operações retornam JSON; não há download de mídia neste SDK.
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;

async function readResponse(resp: Response): Promise<string> {
  if (!resp.body) return "";
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {});
        throw new ValiditError("validit: resposta excede 16 MiB");
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

/** Opções do cliente. */
export interface ValiditOptions {
  /** Troca o endereço da API, por exemplo para um ambiente local. */
  baseUrl?: string;
  /** Tempo máximo de cada tentativa; 0 desliga o limite do SDK. */
  timeoutMs?: number;
  /** Tempo máximo de cada envio de arquivo em uploadMedia (padrão 120 s); 0 desliga o limite do SDK. */
  uploadTimeoutMs?: number;
  /** Repetições de requisições idempotentes; 0 desliga. */
  maxRetries?: number;
  /** Implementação de fetch; o padrão é o fetch nativo do Node 18+. */
  fetch?: typeof fetch;
  /** Identificador da sua aplicação, acrescentado ao User-Agent. */
  userAgentSuffix?: string;
}

/** Opções de uma chamada. */
export interface RequestOptions {
  /** Cancela a chamada e as repetições. */
  signal?: AbortSignal;
}

/** Opções de uma criação. */
export interface CreateOptions extends RequestOptions {
  /**
   * Idempotency-Key da criação; sem ele o SDK gera um aleatório por chamada. Repetir a mesma chave com o mesmo corpo
   * devolve a verificação original com o mesmo capture_url.
   */
  idempotencyKey?: string;
}

interface Call {
  method: "GET" | "POST" | "DELETE";
  path: string;
  query?: Record<string, string | number | undefined>;
  json?: unknown;
  form?: FormData;
  idempotent: boolean;
  idempotencyKey?: string;
  signal?: AbortSignal;
  upload?: boolean;
}

/** Só ASCII visível (e espaço, se permitido): um valor fora disso quebraria ou injetaria cabeçalhos HTTP. */
function headerSafe(value: string, space: boolean): boolean {
  return (space ? /^[\x20-\x7e]*$/ : /^[\x21-\x7e]*$/).test(value);
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "[::1]" || /^127(\.\d{1,3}){3}$/.test(hostname);
}

function encodeId(id: string): string {
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(id)) throw new ValiditError("validit: id inválido");
  return encodeURIComponent(id);
}

function networkCode(err: unknown): string {
  const e = err as { code?: unknown; cause?: { code?: unknown } } | undefined;
  const code = typeof e?.cause?.code === "string" ? e.cause.code : typeof e?.code === "string" ? e.code : "";
  return /^[A-Z0-9_]{2,40}$/.test(code) ? ` (${code})` : "";
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, at - Date.now());
}

/** Cliente da API da validit. A chave secreta só pode ficar no servidor; nunca no navegador ou em app móvel. */
export class Validit {
  /** Cria, consulta, lista e apaga verificações. */
  readonly verifications: Verifications;
  /** Lê os fluxos do ambiente da chave. */
  readonly flows: Flows;
  /** Chamadas que só existem no sandbox. */
  readonly sandbox: Sandbox;
  /** Verificação de webhooks; não usa a chave de API. */
  readonly webhooks: Webhooks;

  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #timeoutMs: number;
  readonly #uploadTimeoutMs: number;
  readonly #maxRetries: number;
  readonly #fetch: typeof fetch;
  readonly #userAgent: string;
  /** @internal */
  sleep: (ms: number, signal?: AbortSignal) => Promise<void> = (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        reject(signal?.reason);
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    });

  constructor(apiKey: string, options: ValiditOptions = {}) {
    if (typeof apiKey !== "string" || apiKey === "" || !headerSafe(apiKey, false)) {
      throw new ValiditError("validit: informe a chave secreta (sk_test_ ou sk_live_)");
    }
    if (typeof (globalThis as { document?: unknown }).document !== "undefined") {
      throw new ValiditError("validit: este SDK é de servidor; nunca use a chave secreta no navegador");
    }
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    let parsed: URL;
    try {
      parsed = new URL(base);
    } catch {
      throw new ValiditError("validit: baseUrl inválida");
    }
    // HTTP sem TLS só em loopback, para desenvolvimento: em qualquer outro host a chave iria às claras.
    const local = isLoopback(parsed.hostname);
    if ((parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) || parsed.username || parsed.password || parsed.search || parsed.hash) throw new ValiditError("validit: baseUrl inválida");
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const uploadTimeoutMs = options.uploadTimeoutMs ?? DEFAULT_UPLOAD_TIMEOUT_MS;
    const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    const validTimeout = (ms: number) => ms >= 0 && ms <= MAX_TIMER_MS;
    if (!validTimeout(timeoutMs) || !validTimeout(uploadTimeoutMs) || !Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new ValiditError("validit: timeoutMs, uploadTimeoutMs ou maxRetries inválido");
    }
    const f = options.fetch ?? globalThis.fetch;
    if (typeof f !== "function") throw new ValiditError("validit: fetch indisponível; use Node 18 ou mais novo");
    this.#apiKey = apiKey;
    this.#baseUrl = base.replace(/\/+$/, "");
    this.#timeoutMs = timeoutMs;
    this.#uploadTimeoutMs = uploadTimeoutMs;
    this.#maxRetries = maxRetries;
    this.#fetch = f;
    let ua = `validit-node/${VERSION} (node ${process.version}; ${process.platform}/${process.arch})`;
    const suffix = options.userAgentSuffix?.trim();
    if (suffix) {
      if (!headerSafe(suffix, true)) throw new ValiditError("validit: userAgentSuffix com caractere inválido");
      ua += ` ${suffix}`;
    }
    this.#userAgent = ua;
    this.verifications = new Verifications(this);
    this.flows = new Flows(this);
    this.sandbox = new Sandbox(this);
    this.webhooks = new Webhooks();
  }

  /** @internal */
  async request<T>(call: Call): Promise<T> {
    const url = new URL(this.#baseUrl + call.path);
    for (const [k, v] of Object.entries(call.query ?? {})) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }
    const attempts = 1 + (call.idempotent ? this.#maxRetries : 0);
    let lastError: unknown;
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt > 0) await this.sleep(this.#wait(attempt, lastError), call.signal);
      try {
        return await this.#attempt<T>(url, call);
      } catch (err) {
        lastError = err;
        if (call.signal?.aborted || !this.#retryable(err)) throw err;
      }
    }
    throw lastError;
  }

  #retryable(err: unknown): boolean {
    if (err instanceof ValiditAPIError) {
      if (err.status === 502 || err.status === 503 || err.status === 504) return true;
      return err.status === 429 && err.retryAfterMs !== undefined;
    }
    return err instanceof ValiditConnectionError;
  }

  #wait(attempt: number, lastError: unknown): number {
    if (lastError instanceof ValiditAPIError && lastError.retryAfterMs !== undefined) {
      return Math.min(lastError.retryAfterMs, MAX_RETRY_AFTER_MS);
    }
    const d = Math.min(500 * 2 ** (attempt - 1), MAX_BACKOFF_MS);
    return d / 2 + Math.random() * (d / 2);
  }

  async #attempt<T>(url: URL, call: Call): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const timeoutMs = call.upload ? this.#uploadTimeoutMs : this.#timeoutMs;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : undefined;
    const onAbort = () => controller.abort(call.signal?.reason);
    if (call.signal?.aborted) onAbort();
    call.signal?.addEventListener("abort", onAbort, { once: true });
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.#apiKey}`,
      Accept: "application/json",
      "User-Agent": this.#userAgent,
    };
    let body: string | FormData | undefined;
    if (call.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(call.json);
    } else if (call.form) {
      body = call.form;
    }
    if (call.idempotencyKey) headers["Idempotency-Key"] = call.idempotencyKey;
    try {
      let resp: Response;
      let text: string;
      try {
        // "manual": um 3xx volta como resposta e vira ValiditAPIError sem repetição; a chave nunca segue para outro endereço.
        resp = await this.#fetch(url, { method: call.method, headers, body, signal: controller.signal, redirect: "manual" });
        text = await readResponse(resp);
      } catch (err) {
        if (timedOut) throw new ValiditTimeoutError(`validit: ${call.method} ${call.path}: passou de ${timeoutMs} ms`);
        if (call.signal?.aborted) throw call.signal.reason ?? err;
        if (err instanceof ValiditError) throw err;
        // A mensagem leva só método, caminho e o código do erro de rede: a URL completa teria a query (o filtro q pode ter o
        // identificador do seu usuário) e algumas implementações de fetch a colocam na mensagem.
        throw new ValiditConnectionError(`validit: ${call.method} ${call.path}: falha de conexão${networkCode(err)}`, { cause: err });
      }
      if (resp.status < 200 || resp.status > 299) {
        let problem: Record<string, unknown> = {};
        try {
          const parsed: unknown = JSON.parse(text);
          if (parsed && typeof parsed === "object") problem = parsed as Record<string, unknown>;
        } catch {
          problem = {};
        }
        if (typeof problem.title !== "string" || problem.title === "") problem.title = resp.statusText;
        throw new ValiditAPIError(resp.status, problem, resp.headers.get("request-id") ?? undefined, parseRetryAfter(resp.headers.get("retry-after")));
      }
      if (text === "") return undefined as T;
      try {
        return JSON.parse(text) as T;
      } catch (err) {
        throw new ValiditError(`validit: resposta inesperada de ${call.method} ${call.path}`, { cause: err });
      }
    } finally {
      if (timer) clearTimeout(timer);
      call.signal?.removeEventListener("abort", onAbort);
    }
  }
}

/** Chamadas de /v1/verifications. */
export class Verifications {
  readonly #c: Validit;

  /** @internal */
  constructor(client: Validit) {
    this.#c = client;
  }

  /**
   * Cria uma verificação (POST /v1/verifications) e devolve o capture_url para abrir a captura. Sempre envia
   * Idempotency-Key, por isso a chamada é repetida com segurança em falhas transitórias.
   */
  create(body: CreateVerificationRequest = {}, options: CreateOptions = {}): Promise<Verification> {
    // Recusa antes de qualquer chamada, como a API faria (422 flow_and_steps); steps vazio equivale a não enviar.
    if (body?.flow_id && Array.isArray(body.steps) && body.steps.length > 0) {
      return Promise.reject(new ValiditError("validit: flow_id e steps não podem ser usados juntos"));
    }
    const key = options.idempotencyKey ?? `validit-node-${randomUUID().replace(/-/g, "")}`;
    // O servidor exige de 1 a 255 bytes; espaço nas pontas seria removido no caminho e mudaria a chave.
    if (typeof key !== "string" || key === "" || key.length > 255 || !headerSafe(key, true) || key.trim() !== key) {
      return Promise.reject(new ValiditError("validit: Idempotency-Key deve ter de 1 a 255 caracteres ASCII visíveis, sem espaço nas pontas"));
    }
    return this.#c.request({ method: "POST", path: "/v1/verifications", json: body, idempotent: true, idempotencyKey: key, signal: options.signal });
  }

  /** Lê uma verificação (GET /v1/verifications/{id}), com estado, motivos, checks e a decisão quando houver. */
  async get(id: string, options: RequestOptions = {}): Promise<Verification> {
    return this.#c.request({ method: "GET", path: `/v1/verifications/${encodeId(id)}`, idempotent: true, signal: options.signal });
  }

  /** Lista verificações da mais nova para a mais antiga (GET /v1/verifications). */
  async list(query: ListVerificationsQuery = {}, options: RequestOptions = {}): Promise<VerificationPage> {
    if (query.limit !== undefined && (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100)) {
      throw new ValiditError("validit: limit deve ficar entre 1 e 100");
    }
    return this.#c.request({ method: "GET", path: "/v1/verifications", query: { ...query }, idempotent: true, signal: options.signal });
  }

  /** Percorre todas as páginas de list. */
  async *listAll(query: ListVerificationsQuery = {}, options: RequestOptions = {}): AsyncGenerator<VerificationSummary, void, undefined> {
    let cursor = query.cursor;
    for (;;) {
      const page = await this.list({ ...query, cursor }, options);
      yield* page.data;
      if (!page.next_cursor) return;
      cursor = page.next_cursor;
    }
  }

  /**
   * Apaga agora a mídia e os dados pessoais de uma verificação (DELETE /v1/verifications/{id}), por exemplo num pedido do
   * titular; o registro da decisão sem dados pessoais continua. A chave precisa do escopo data:delete.
   */
  async erase(id: string, options: RequestOptions = {}): Promise<void> {
    await this.#c.request({ method: "DELETE", path: `/v1/verifications/${encodeId(id)}`, idempotent: true, signal: options.signal });
  }

  /**
   * Envia do seu servidor o arquivo de um lado do documento (POST /v1/verifications/{id}/media). Um arquivo recusado
   * volta como ValiditAPIError 422 com código file.* (413 file.too_large se o corpo passar do limite da API); arquivos
   * acima de MAX_UPLOAD_BYTES são recusados antes do envio. Cada envio tem o limite de uploadTimeoutMs e não é repetido
   * automaticamente.
   */
  async uploadMedia(id: string, params: UploadMediaParams, options: RequestOptions = {}): Promise<UploadResult> {
    const path = `/v1/verifications/${encodeId(id)}/media`;
    if (!params?.node_id || (params.side !== "front" && params.side !== "back") || !params.file) {
      throw new ValiditError("validit: uploadMedia precisa de node_id, side (front ou back) e file");
    }
    const size = params.file instanceof Blob ? params.file.size : params.file.byteLength;
    if (size > MAX_UPLOAD_BYTES) throw new ValiditError("validit: o arquivo passa de 15 MiB, o limite da API");
    const file =
      params.file instanceof Blob
        ? params.file
        : new Blob([params.file instanceof ArrayBuffer ? new Uint8Array(params.file) : params.file], { type: params.content_type ?? "application/octet-stream" });
    const form = new FormData();
    form.set("node_id", params.node_id);
    form.set("side", params.side);
    form.set("file", file, params.filename ?? "documento");
    return this.#c.request({ method: "POST", path, form, idempotent: false, upload: true, signal: options.signal });
  }
}

/** Leitura dos fluxos do ambiente da chave; editar e publicar fica no console ou na CLI validit. */
export class Flows {
  readonly #c: Validit;

  /** @internal */
  constructor(client: Validit) {
    this.#c = client;
  }

  /** Lista os fluxos (GET /v1/flows); a chave precisa do escopo flows:read. */
  async list(options: RequestOptions = {}): Promise<Flow[]> {
    const out = await this.#c.request<{ data: Flow[] }>({ method: "GET", path: "/v1/flows", idempotent: true, signal: options.signal });
    return out.data;
  }

  /** Lê um fluxo com o rascunho e o ETag (GET /v1/flows/{id}). */
  async get(id: string, options: RequestOptions = {}): Promise<Flow> {
    return this.#c.request({ method: "GET", path: `/v1/flows/${encodeId(id)}`, idempotent: true, signal: options.signal });
  }

  /** Lista as versões publicadas, da mais nova para a mais antiga (GET /v1/flows/{id}/versions). */
  async listVersions(id: string, options: RequestOptions = {}): Promise<FlowVersion[]> {
    const out = await this.#c.request<{ data: FlowVersion[] }>({ method: "GET", path: `/v1/flows/${encodeId(id)}/versions`, idempotent: true, signal: options.signal });
    return out.data;
  }
}

/** Chamadas que só existem no sandbox. */
export class Sandbox {
  readonly #c: Validit;

  /** @internal */
  constructor(client: Validit) {
    this.#c = client;
  }

  /**
   * Percorre o rascunho de um fluxo com um cenário de sandbox, sem detector, sem gravar e sem cobrança
   * (POST /v1/sandbox/flows/{id}/draft:simulate). Não é repetida automaticamente.
   */
  async simulateFlowDraft(flowId: string, body: SimulateFlowDraftRequest = {}, options: RequestOptions = {}): Promise<FlowSimulation> {
    return this.#c.request({ method: "POST", path: `/v1/sandbox/flows/${encodeId(flowId)}/draft:simulate`, json: body, idempotent: false, signal: options.signal });
  }
}

/** Verificação de webhooks, a mesma de verifyWebhook. */
export class Webhooks {
  /** Confere a assinatura Standard Webhooks do corpo bruto e devolve o evento; lança WebhookVerificationError se não conferir. */
  verify(rawBody: RawBody, headers: WebhookHeaders, secret: string, options?: VerifyWebhookOptions): WebhookEvent {
    return verifyWebhook(rawBody, headers, secret, options);
  }
}
