import type { components, operations } from "./generated/openapi.js";

type Schemas = components["schemas"];

/** Corpo de POST /v1/verifications; `flow_id` e `steps` não podem ir juntos. */
export type CreateVerificationRequest = Schemas["CreateVerificationRequest"];
/** Verificação de identidade; `capture_url` só vem na criação e nas repetições dela. */
export type Verification = Schemas["Verification"];
/** Estado de uma verificação; aceite valores novos. */
export type VerificationStatus = Schemas["VerificationStatusValue"];
/** Linha da listagem de verificações. */
export type VerificationSummary = Schemas["VerificationSummary"];
/** Página da listagem; `next_cursor` ausente indica a última página. */
export type VerificationPage = Schemas["VerificationPage"];
/** Filtros de GET /v1/verifications. */
export type ListVerificationsQuery = NonNullable<operations["listVerifications"]["parameters"]["query"]>;
/** Etapa de um fluxo enviado na criação. */
export type Step = Schemas["Step"];
/** Dados declarados pelo seu sistema e comparados com o documento; nunca vão nos webhooks. */
export type ExpectedDetails = Schemas["ExpectedDetails"];
/** Cenário que escolhe o resultado no sandbox. */
export type SandboxScenario = Schemas["SandboxScenario"];
/** Código de motivo do catálogo; aceite códigos novos. */
export type Reason = Schemas["Reason"];
/** Resultado de uma verificação técnica. */
export type Check = Schemas["Check"];
/** Tentativa de captura ou envio. */
export type Media = Schemas["Media"];
/** Fluxo e versão seguidos por uma verificação. */
export type FlowRef = Schemas["FlowRef"];
/** Resposta de um envio de arquivo aceito. */
export type UploadResult = Schemas["UploadResult"];
/** Próxima captura que o fluxo pede. */
export type Requirement = Schemas["Requirement"];
/** Fluxo do ambiente da chave. */
export type Flow = Schemas["Flow"];
/** Documento kyc.flow/v1. */
export type FlowDocument = Schemas["FlowDocument"];
/** Nó de um documento kyc.flow/v1. */
export type FlowNode = Schemas["FlowNode"];
/** Versão publicada e imutável de um fluxo. */
export type FlowVersion = Schemas["FlowVersion"];
/** Corpo de POST /v1/sandbox/flows/{id}/draft:simulate. */
export type SimulateFlowDraftRequest = NonNullable<operations["simulateFlowDraft"]["requestBody"]>["content"]["application/json"];
/** Resultado simulado do rascunho. */
export type FlowSimulation = Schemas["FlowSimulation"];
/** Problema de validação de fluxo apontado por JSON Pointer. */
export type FlowProblem = Schemas["FlowProblem"];
/** Documento de erro RFC 9457 da API. */
export type Problem = Schemas["Problem"];
/** Tipo de evento de webhook. */
export type EventType = Schemas["EventType"];
/** Webhook de verificação ou consentimento (verification.* e consent.*), com o resumo da verificação em `data`. */
export interface VerificationWebhookEvent {
  type: Exclude<EventType, `aml.${string}`>;
  timestamp: Schemas["WebhookEvent"]["timestamp"];
  data: Schemas["WebhookEvent"]["data"];
}
/**
 * Webhook de AML (aml.*), enviado só a endpoints que o assinaram. O `data` traz ids e referências, sem nomes nem
 * documentos, num formato diferente do resumo de verificação. Um membro por tipo, para que `ev.type`
 * estreite o evento.
 */
export type AMLWebhookEvent = {
  [T in Extract<EventType, `aml.${string}`>]: { type: T; timestamp: string; data: Record<string, unknown> };
}[Extract<EventType, `aml.${string}`>];
/** Corpo de um webhook no formato nativo da validit; confira `type` antes de ler `data`. */
export type WebhookEvent = VerificationWebhookEvent | AMLWebhookEvent;

/** Campos de texto de POST /v1/verifications/{id}/media. */
type UploadFields = Omit<operations["uploadVerificationMedia"]["requestBody"]["content"]["multipart/form-data"], "file">;

/** Arquivo de um lado do documento enviado pelo seu servidor (JPEG, PNG, PDF ou HEIC estático, até 15 MB). */
export type UploadMediaParams = UploadFields & {
  file: Blob | Uint8Array | ArrayBuffer;
  filename?: string;
  content_type?: string;
};
