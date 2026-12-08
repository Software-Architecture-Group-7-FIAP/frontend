# frontend

Painel da oficina e acompanhamento do cliente (Tech Challenge SOAT, Fase 4). Angular 21, publicado em S3 com CloudFront. Visão geral do sistema: [arquitetura da Fase 4](https://github.com/Software-Architecture-Group-7-FIAP/.github/blob/main/docs/arquitetura.md).

| Ambiente | Endereço                                |
| -------- | --------------------------------------- |
| hml      | https://app-hml.oficina-workshop.com.br |
| prod     | https://app.oficina-workshop.com.br     |

As APIs rodam numa plataforma que fica desligada por padrão. Com ela desligada, o site abre e avisa.

## Como fala com os microsserviços

```mermaid
flowchart LR
    nav([Navegador]) --> cf[CloudFront]
    cf -- "/" --> s3[(S3: Angular)]
    cf -- "/os-service, /billing-service,<br/>/execution-service, /auth" --> gw[API Gateway<br/>hml ou prod]
    gw --> svc[Microsserviços e lambda-auth]
```

Site e API ficam no mesmo endereço: não há CORS, e o mesmo build serve hml e prod.

| Tela                                                                         | Serviço                      |
| ---------------------------------------------------------------------------- | ---------------------------- |
| Ordens de serviço: abertura, mecânico, orçamento, andamento da saga, entrega | `os-service`                 |
| Clientes e veículos                                                          | `os-service`                 |
| Fila da oficina: diagnóstico, reparo, finalização                            | `execution-service`          |
| Serviços, produtos e estoque                                                 | `execution-service`          |
| Orçamentos (consulta)                                                        | `billing-service`            |
| Acompanhamento do cliente, por CPF                                           | `lambda-auth` e `os-service` |

O cliente aprova e paga o orçamento na página do `billing-service`, pelo link que aparece na OS. A saga anda por mensagens; a tela da OS consulta o estado a cada 4 segundos, só enquanto a saga está ativa e a aba está visível.

## Estrutura

```
src/app/
  core/       chamadas HTTP, sessão, avisos
  shared/     formulário, lista e página reaproveitados
  features/   uma pasta por tela, com API, validação e componente
infra/terraform/   S3, CloudFront e roles de deploy
```

Formulários e respostas da API são validados com Zod.

## Segurança

- O token do funcionário fica no `sessionStorage` (some ao fechar a aba) e vale 60 minutos. Um cookie HttpOnly protegeria mais contra XSS, mas exigiria mudar os 3 serviços: risco aceito, reduzido pela CSP, que só permite scripts do próprio site.
- O token do cliente não é guardado.
- O bucket é privado; só o CloudFront lê.

## Desenvolvimento

Pré-requisitos: Node 24 e pnpm.

```bash
pnpm install
pnpm start   # http://localhost:4200, com as APIs de hml
pnpm check   # lint, formatação, tipos, testes (mínimo de 80% de cobertura) e build
```

## CI/CD

Todo PR roda o `pnpm check`, o `pnpm audit` das dependências que vão para o navegador e a validação do Terraform. Push em `develop` publica em hml e em `main` publica em prod, por OIDC, sem chave no GitHub.

A infraestrutura é aplicada à mão, depois do `k8s-infra` (que publica a URL da API e o certificado no SSM):

```bash
terraform -chdir=infra/terraform init
terraform -chdir=infra/terraform apply
```

Os CNAMEs de `app` e `app-hml` ficam no Registro.br. O destino aparece no output `cname_targets`.
