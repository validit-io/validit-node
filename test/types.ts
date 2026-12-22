// Só para o typecheck (tsc -p tsconfig.json): o uso comum compila e o uso errado não. Não é executado.
import { Validit, type CreateVerificationRequest, type Verification, type WebhookEvent, verifyWebhook } from "../src/index.js";

const validit = new Validit("sk_test_tipos", { timeoutMs: 10_000, maxRetries: 1, userAgentSuffix: "loja/2.0" });

export async function uso(): Promise<string> {
  const body: CreateVerificationRequest = { external_user_id: "cliente-42", sandbox_scenario: "approved", metadata: { pedido: "1001" } };
  const v: Verification = await validit.verifications.create(body, { idempotencyKey: "pedido-1001" });
  for await (const s of validit.verifications.listAll({ status: "review", limit: 50 })) void s.id;
  const flows = await validit.flows.list();
  void flows[0]?.id;
  const ev: WebhookEvent = verifyWebhook(Buffer.from("{}"), { "webhook-id": "x" }, "whsec_x");
  void ev.data.status;
  // @ts-expect-error sandbox_scenario só aceita os cenários do contrato
  await validit.verifications.create({ sandbox_scenario: "aprovado" });
  // @ts-expect-error status de listagem só aceita os estados do contrato
  await validit.verifications.list({ status: "aprovada" });
  // @ts-expect-error side é front ou back
  await validit.verifications.uploadMedia(v.id, { node_id: "document_1", side: "frente", file: new Uint8Array() });
  return v.capture_url ?? "";
}

export function eventos(ev: WebhookEvent): string {
  if (ev.type === "aml.alert.created" || ev.type === "aml.case.closed" || ev.type === "aml.screening.match") return String(ev.data.id);
  // Fora de aml.*, data é o resumo da verificação.
  return ev.data.flow.path.join(",") + ev.data.status;
}
