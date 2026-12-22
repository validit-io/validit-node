<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
    <img alt="validit: verificação de identidade, com decisão e motivo." src=".github/assets/banner-light.svg" width="100%">
  </picture>
</p>

<h1 align="center">SDK Node da validit</h1>

<p align="center">
  Cliente de servidor da API da <a href="https://validit.io">validit</a> para Node.js. Verificações, fluxos, simulação no sandbox e conferência de webhooks. Sem dependências.
</p>

<p align="center">
  <a href="https://validit.io/docs/">Documentação</a>
  &nbsp;·&nbsp; <a href="https://validit.io/status/">Status</a>
  &nbsp;·&nbsp; <a href="SECURITY.md">Segurança</a>
  &nbsp;·&nbsp; <a href="LICENSE">Licença</a>
</p>

> [!NOTE]
> A API v1 está em **prévia fechada**. O acesso ao sandbox é liberado pelo time em [fale conosco](https://validit.io/contato/). O pacote ainda não está no npm: a primeira versão sai em seguida.

**A chave secreta fica só no servidor.** Nunca a coloque no navegador nem em aplicativo móvel.

## Instalar

```sh
npm install @validit/node
```

Precisa de Node 18 ou mais novo. Funciona com `import` e com `require`, e traz os tipos do TypeScript.

## Criar uma verificação

```js
import { Validit } from "@validit/node";

const validit = new Validit(process.env.VALIDIT_API_KEY);

const verificacao = await validit.verifications.create(
  { external_user_id: "cliente-42", sandbox_scenario: "approved" },
  { idempotencyKey: "pedido-1001" },
);

console.log(verificacao.id, verificacao.capture_url);
```

Abra `capture_url` para a pessoa fotografar o documento e fazer a selfie. `sandbox_scenario` só vale com chave de teste (`sk_test_`).

## Receber o resultado

```js
import express from "express";
import { WebhookVerificationError, verifyWebhook } from "@validit/node";

const app = express();

app.post("/webhooks/validit", express.raw({ type: "application/json" }), (req, res) => {
  try {
    const evento = verifyWebhook(req.body, req.headers, process.env.VALIDIT_WEBHOOK_SECRET);
    console.log(evento.type, evento.data.id);
    res.sendStatus(204);
  } catch (erro) {
    if (!(erro instanceof WebhookVerificationError)) throw erro;
    res.sendStatus(401);
  }
});
```

Passe o corpo exatamente como chegou, antes de interpretar o JSON. Nos eventos `aml.*`, `data` tem outro formato: confira `type` antes de ler.

## Limites

- Cada tentativa espera até 60 s (`timeoutMs`); `uploadMedia`, até 120 s (`uploadTimeoutMs`).
- Requisições idempotentes são repetidas até 2 vezes depois de uma falha passageira (`maxRetries`).
- Arquivos acima de 15 MiB e respostas acima de 16 MiB são recusados.
- Endereço próprio (`baseUrl`) exige HTTPS, menos em `localhost`. Redirecionamentos não são seguidos.

A versão é 0.x: a interface ainda pode mudar. As mudanças ficam em [CHANGELOG.md](CHANGELOG.md).

## Licença

Este SDK é aberto, sob a licença [MIT](LICENSE). A plataforma validit é proprietária, e o nome e a marca validit pertencem ao titular e não são licenciados. Veja também [NOTICE](NOTICE).

<sub>© 2026 Cadu Bezerra ([@ocadubezerra](https://github.com/ocadubezerra)). validit é marca de seu titular.</sub>
