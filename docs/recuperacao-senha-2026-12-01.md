# Recuperação de senha ("Esqueci minha senha") — 01/12/2026

Design curto, aprovado pelo Borel. Autoatendimento de recuperação de senha por e-mail,
para os clientes do painel. Hoje a única forma de reset é a equipe gerar uma senha
provisória; o cliente que esquece precisa falar com a Urutau.

## Intenção

O cliente clica "Esqueci minha senha" na tela de login, recebe um link por e-mail e define
uma nova senha sozinho, sem depender da equipe.

## Objetivos

- Fluxo self-service de reset por e-mail no painel (clientes).
- Seguro por padrão: sem revelar quem é cliente, link de uso único e curto, sem brechas
  conhecidas do recurso (envenenamento de link).

## Não-objetivos (por agora)

- Tela de reset da equipe no app (Central). Fica como passo seguinte, se o Borel quiser.
- Recuperação por outro canal (WhatsApp, SMS).
- Segundo fator / mudança de política de senha.

## Anti-objetivos (falha mesmo "funcionando")

- Deixar o link do e-mail apontar para um endereço vindo do cabeçalho `Host` (envenenamento
  de reset — leva o token para um site do atacante).
- Responder de forma diferente para e-mail com conta e sem conta (enumeração de clientes).
- Token reutilizável, sem validade, ou guardado em texto puro.

## Restrições

- As contas são uma tabela só (`usuarios`), compartilhada entre app e painel.
- O app-urutau é a fonte do schema e das migrações; o painel recebe `db/` e `lib/` por
  `scripts/sincronizar.mjs`. A nova tabela entra no app e sincroniza.
- O painel é repositório público: nada de segredo no código. A `RESEND_API_KEY` e o
  remetente ficam nas variáveis da Vercel.
- Nunca escrever/commitar segredos nem string de conexão.
- Deploy: migração do app primeiro, depois painel (nota de memória
  "painel-deploy-depende-do-app").

## Abordagens consideradas

1. **Link mágico por e-mail (ESCOLHIDA).** O e-mail traz um link com o token; clicar abre a
   página de nova senha. UX de um clique, padrão de mercado.
2. **Código de 6 dígitos por e-mail (descartada).** UX pior (digitar código) e superfície de
   chute maior (precisa de freio apertado). Sem ganho real para um painel.
3. **Pedido encaminhado à equipe (descartada na escolha de canal).** Não é self-service de
   verdade; depende de alguém agir.

## O "como" decidido

**Tabela** `recuperacoes_senha` (no schema do app, sincroniza):
`id`, `usuarioId` (FK → usuarios, cascade), `tokenHash` (sha-256 do token cru, nunca o cru),
`expiraEm` (+1h), `usadoEm` (null até consumir), `criadoEm`, `solicitadoIp`. Índice por
`tokenHash` e por `usuarioId`.

**Pedir o reset** (`/recuperar` no painel):
- Pede só o e-mail. Freio por IP e por e-mail (ex.: 5/h por e-mail, ~20/h por IP), igual ao
  login.
- Resposta **sempre** igual: "Se existir uma conta com esse e-mail, enviamos um link."
- Se a conta existir: invalida tokens pendentes dela, gera token aleatório (32 bytes),
  guarda o hash, e manda o e-mail com o link `${urlPublica()}/redefinir?token=CRU`.
- O endereço vem de `urlPublica()` (`URL_PUBLICA` / `VERCEL_PROJECT_PRODUCTION_URL`), **nunca**
  do `Host`.

**Redefinir** (`/redefinir?token=…` no painel):
- Hash do token da URL → procura token não usado e não expirado. Inválido → mensagem neutra.
- Válido → formulário de nova senha (mesma política do cadastro).
- Ao salvar: grava `senhaHash` (Argon2), marca `usadoEm`, apaga todas as sessões da conta
  (`sessoes` por `usuarioId`), limpa `senhaProvisoria`. Freio por token/IP nas tentativas.

**Envio de e-mail:** Resend via REST (`fetch`), remetente `Urutau <nao-responda@urutau.io>`
(env). `RESEND_API_KEY` por projeto. Sem a chave, o envio falha de forma controlada e o
pedido responde a mesma mensagem neutra (não revela nada).

**Onde mora o código:**
- App: só a tabela no schema + a migração gerada.
- Painel: páginas (`/recuperar`, `/redefinir`), ações e o núcleo (helpers de token + envio)
  em código próprio do painel (`src/servidor/…`), mais o link "Esqueci minha senha" em
  `FormEntrar`.

## Variáveis de ambiente (o Borel configura na Vercel; nunca no chat)

- `RESEND_API_KEY` — no painel e no demo (e no app quando a tela da equipe existir).
- `EMAIL_REMETENTE` (ex.: `Urutau <nao-responda@urutau.io>`) — opcional, com padrão no código.
- `URL_PUBLICA` já resolve o endereço do link; conferir que está certo em cada projeto.
- Lição de casa fora do código: criar conta no Resend (plano grátis) e verificar `urutau.io`
  no DNS (SPF/DKIM) para o e-mail chegar na caixa de entrada.

## Deixado ao builder

- Nomes exatos de env e textos do e-mail/telas.
- Valores finais dos freios.
- Se o núcleo (token/envio) vira `lib` compartilhada quando a tela da equipe for feita.
