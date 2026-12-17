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

| Tela                                                         | O que faz                                                                      | Serviço                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------ | --------------------------------------- |
| Pátio (`/patio`)                                             | Carros na oficina: quem espera a recepção e a próxima ação, cliente, fila, box | `os-service`, `execution-service`       |
| Fila da oficina (`/fila`)                                    | Tablet do mecânico: diagnóstico, reparo, finalização                           | `execution-service`                     |
| Ordens de serviço (`/ordens`, `/ordens/nova`, `/ordens/:id`) | Abertura pela placa, andamento da saga, o que foi desfeito, entrega            | `os-service`                            |
| Novo orçamento (`/ordens/:id/orcamento`)                     | Serviços e peças, com total na hora                                            | `execution-service` e `os-service`      |
| Orçamentos (`/orcamentos`)                                   | Consulta                                                                       | `billing-service`                       |
| Clientes (`/clientes`)                                       | Contato, documentos e carros                                                   | `os-service`                            |
| Serviços e estoque (`/servicos`, `/estoque`)                 | Catálogo, entrada de peças e aviso de carro parado por falta de peça           | `execution-service` (aviso usa os três) |
| Acompanhar (`/acompanhar`)                                   | O cliente vê a etapa do carro pelo CPF                                         | `lambda-auth` e `os-service`            |

O pátio e a fila mostram até 100 OS abertas e 100 prontas, as mais recentes, e se atualizam quando a aba volta a aparecer.

O cliente aprova e paga o orçamento na página do `billing-service`, pelo link que recebe por e-mail e que também aparece na OS. A saga anda por mensagens; a tela da OS consulta o estado a cada 4 segundos, só enquanto a saga está ativa e a aba está visível. Quando a saga muda, a tela baixa a lista de orçamentos e procura o da OS, porque o admin do `billing-service` ainda não tem consulta por OS. Serve no volume do desafio; a consulta por OS está no backlog.

## Estrutura

```
src/app/
  core/       chamadas HTTP, sessão, avisos
  shared/     placa, faixa de etapas, formulário e estados de carregamento
  features/   uma pasta por tela, com API, validação e componente
infra/terraform/   S3, CloudFront e roles de deploy
```

Formulários e respostas da API são validados com Zod. As cores e medidas ficam em variáveis no `src/styles.css`; a fonte Barlow vai no build, porque a CSP bloqueia fontes de fora.

## Segurança

- O token do funcionário fica no `sessionStorage` (some ao fechar a aba) e vale 60 minutos (definido no `os-service`). Um cookie HttpOnly protegeria mais contra XSS, mas exigiria mudar os 3 serviços: risco aceito, reduzido pela CSP, que só permite scripts do próprio site.
- O token do cliente não é guardado.
- O bucket é privado; só o CloudFront lê.
- A consulta por CPF em prod só funciona depois que o login do cliente é ligado no `k8s-infra` (`customer_auth_environments`). Até lá a tela mostra um erro, sem culpar o CPF.

## Desenvolvimento

Pré-requisitos: Node 24 e pnpm.

```bash
pnpm install
pnpm start   # http://localhost:4200, com as APIs de hml
pnpm check   # lint, formatação, tipos, testes (mínimo de 80% de cobertura) e build
```

## CI/CD

Todo PR roda o `pnpm check`, o `pnpm audit` das dependências que vão para o navegador e a validação do Terraform. Push em `develop` publica em hml e em `main` publica em prod, por OIDC, sem chave no GitHub. A role de cada ambiente só aceita o environment dele, e o environment `prod` só aceita a branch `main`. A `main` só aceita PR vindo da `develop` (check `from develop`), com 1 aprovação.

Arquivos fora do `index.html` vão com cache de 1 ano. Os do build têm hash no nome; se o `favicon.svg` mudar, troque o nome dele.

A infraestrutura depende do `k8s-infra`, que publica a URL da API e o certificado no SSM. Aplicação pela pipeline: o merge em `develop` que muda o Terraform roda o `plan`, espera aprovação no environment `infra` e aplica exatamente aquele plano.

Os CNAMEs de `app` e `app-hml` ficam no Registro.br. O destino aparece no output `cname_targets`.
