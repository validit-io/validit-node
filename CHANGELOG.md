# Alterações

## 0.1.1

- Tipos em dia com a API: `issuer_signature` nas etapas de documento, `description` nos fluxos e o que o QR assinado da CNH e da CIN informa.
- Documentação: o cadastro é aberto e o sandbox é grátis. Nada muda no código que você chama.

## 0.1.0

- Cliente inicial de verificações, fluxos e sandbox, com verificação de assinatura de webhook.
- Tipos gerados do contrato da API e testes de importação e segurança de transporte.
- Envio de arquivo com limite próprio de 120 s e recusa local acima de 15 MiB, como a API.
- Idempotency-Key sem espaço nas pontas, de 1 a 255 caracteres, como a API exige.
- Webhooks `aml.*` com `data` próprio, sem misturar com o resumo de verificação.
- Tipo do webhook `company.changed` (opt-in), gerado do OpenAPI: empresa acompanhada cujo cadastro público mudou, só com os nomes dos campos.
