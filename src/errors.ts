import type { FlowProblem, Problem } from "./types.js";

/** Base de todos os erros do SDK. */
export class ValiditError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ValiditError";
  }
}

/** Resposta de erro da API, um documento RFC 9457; `code` é estável e pode trazer valores novos. */
export class ValiditAPIError extends ValiditError {
  readonly status: number;
  readonly code: string;
  readonly type: string;
  readonly title: string;
  readonly detail?: string;
  readonly requestId?: string;
  readonly errors?: FlowProblem[];
  readonly retryAfterMs?: number;

  constructor(status: number, problem: Partial<Problem>, requestId: string | undefined, retryAfterMs: number | undefined) {
    const code = typeof problem.code === "string" ? problem.code : "";
    const rid = typeof problem.request_id === "string" && problem.request_id !== "" ? problem.request_id : requestId;
    let message = `validit: HTTP ${status}`;
    if (code) message += ` ${code}`;
    if (typeof problem.detail === "string" && problem.detail) message += `: ${problem.detail}`;
    if (rid) message += ` (request_id ${rid})`;
    super(message);
    this.name = "ValiditAPIError";
    this.status = status;
    this.code = code;
    this.type = typeof problem.type === "string" ? problem.type : "about:blank";
    this.title = typeof problem.title === "string" ? problem.title : "";
    this.detail = typeof problem.detail === "string" ? problem.detail : undefined;
    this.requestId = rid;
    this.errors = Array.isArray(problem.errors) ? problem.errors : undefined;
    this.retryAfterMs = retryAfterMs;
  }
}

/** A requisição não chegou à API ou a resposta não chegou inteira (rede, DNS, TLS). */
export class ValiditConnectionError extends ValiditError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ValiditConnectionError";
  }
}

/** A tentativa passou do tempo máximo configurado em `timeoutMs`. */
export class ValiditTimeoutError extends ValiditConnectionError {
  constructor(message: string) {
    super(message);
    this.name = "ValiditTimeoutError";
  }
}

/** O webhook não confere: assinatura, horário ou cabeçalhos. Responda 4xx e não processe o evento. */
export class WebhookVerificationError extends ValiditError {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}
