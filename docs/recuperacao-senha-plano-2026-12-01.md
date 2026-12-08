# Recuperação de senha — Plano de implementação

> **Para quem executa:** implementar tarefa a tarefa. Passos usam checkbox (`- [ ]`).

**Objetivo:** Autoatendimento de "esqueci minha senha" por e-mail, para os clientes do painel.

**Arquitetura:** Tabela de tokens no app (fonte do schema) e sincronizada para o painel. O
núcleo puro de token (gerar/hash) fica em `lib` do app, com teste vitest, e sincroniza. A
lógica de dados + envio + páginas é construída no painel (repo público, sem segredo no
código). Link do e-mail vem de `urlPublica()`, nunca do `Host`.

**Stack:** Next.js 16, Drizzle, Neon Postgres, Resend (REST via fetch), Argon2 (já existe).

**Spec:** `docs/recuperacao-senha-2026-12-01.md`

## Restrições globais

- Contas numa tabela só (`usuarios`). App é a fonte do schema/migrações; painel recebe
  `db/` e `lib/` por `scripts/sincronizar.mjs`.
- Painel é repositório público: nenhum segredo no código. `RESEND_API_KEY`/remetente nas
  variáveis da Vercel.
- Token: 32 bytes aleatórios; guardar só o sha-256; uso único; validade 1h.
- Resposta do pedido **sempre** neutra (sem enumeração). Link base **nunca** do `Host`.
- Ao redefinir: apagar todas as sessões da conta e limpar `senhaProvisoria`.
- Não commitar/deployar sem o Borel pedir. Deploy: migração do app antes do painel.

## Foco de revisão (inputs que a spec implica e que os testes devem cobrir)

- Token expirado ou já usado → página de redefinir mostra mensagem neutra, não troca senha.
  (Task 3)
- E-mail sem conta → mesma resposta e, dentro do possível, mesmo tempo do caso com conta.
  (Task 2)
- `RESEND_API_KEY` ausente → pedido não quebra nem revela nada; em dev, loga o link.
  (Task 2)
- Reuso do mesmo token duas vezes → segunda vez falha (uso único). (Task 2 núcleo / Task 3)
- Token cru nunca é gravado; só o hash. (Task 1, teste)

---

### Task 1: Tabela + núcleo de token (app)

**Arquivos:**
- Modificar: `app-urutau/src/db/schema.ts` (nova tabela `recuperacoesSenha`)
- Criar: `app-urutau/src/lib/servidor/recuperacao-nucleo.ts`
- Criar teste: `app-urutau/src/lib/servidor/recuperacao-nucleo.test.ts`
- Gerar: migração drizzle (`drizzle/…`)

**Interfaces produzidas:**
- `gerarToken(): { cru: string; hash: string }` — `cru` = 64 hex (32 bytes), `hash` = sha-256 hex de `cru`.
- `hashToken(cru: string): string` — sha-256 hex, determinístico.
- `VALIDADE_MS = 60 * 60 * 1000`.
- Tabela `recuperacoes_senha`: `id uuid pk`, `usuarioId uuid → usuarios cascade`, `tokenHash text unique`, `expiraEm timestamptz`, `usadoEm timestamptz null`, `solicitadoIp text null`, `criadoEm`. Índice em `usuarioId`.

- [ ] **Passo 1:** Escrever o teste `recuperacao-nucleo.test.ts`: `gerarToken` devolve `cru` de 64 hex; dois tokens diferem; `hash !== cru`; `hashToken(cru)` é igual ao `hash` e determinístico (sha-256).
- [ ] **Passo 2:** Rodar `npm test -- recuperacao-nucleo` no app → FALHA (módulo não existe).
- [ ] **Passo 3:** Implementar `recuperacao-nucleo.ts` (`node:crypto`: `randomBytes(32).toString("hex")`, `createHash("sha256")`).
- [ ] **Passo 4:** Rodar `npm test -- recuperacao-nucleo` → PASSA.
- [ ] **Passo 5:** Adicionar a tabela em `schema.ts` (seguindo o estilo das tabelas vizinhas).
- [ ] **Passo 6:** `npm run db:generate` (gera a migração) e `npm run db:migrate` no Postgres local (5433); conferir que aplica. `npx tsc --noEmit` sem erro.
- [ ] **Passo 7:** Commit (quando o Borel pedir — segurar por ora).

### Task 2: Núcleo de dados + envio de e-mail (painel)

**Arquivos:**
- Rodar: `node scripts/sincronizar.mjs` (puxa a tabela e o núcleo do app)
- Criar: `painel-urutau/src/servidor/recuperacao.ts`
- Criar: `painel-urutau/src/servidor/email.ts` (Resend via fetch)

**Interfaces consumidas:** `gerarToken`, `hashToken`, `VALIDADE_MS` (Task 1); `urlPublica()` (`src/servidor/instagram.ts`); `hashSenha`/`conferirSenha` (`src/lib/servidor/auth.ts`); `freio`/`freioPorIp` (`src/servidor/freio.ts`).

**Interfaces produzidas:**
- `criarPedidoRecuperacao(email: string): Promise<void>` — sempre retorna sem erro: normaliza e-mail, freio por e-mail (5/h) e IP (20/h); se a conta existe, invalida tokens pendentes dela, cria token, envia e-mail com `${urlPublica()}/redefinir?token=CRU`.
- `tokenValido(cru: string): Promise<{ usuarioId: string } | null>` — token não usado e não expirado.
- `redefinirSenha(cru: string, novaSenha: string): Promise<boolean>` — valida token, grava `senhaHash`, marca `usadoEm`, apaga `sessoes` da conta, zera `senhaProvisoria`; `false` se token inválido.
- `enviarEmail(para, assunto, html): Promise<void>` — POST para `https://api.resend.com/emails`; remetente `process.env.EMAIL_REMETENTE || "Urutau <nao-responda@urutau.io>"`. Sem `RESEND_API_KEY`: em dev loga o link no console; em prod registra erro e não lança.

- [ ] **Passo 1:** Rodar o sync; conferir que a tabela e `recuperacao-nucleo.ts` chegaram ao painel e `tsc` passa.
- [ ] **Passo 2:** Implementar `email.ts` (`enviarEmail`) com o fallback de dev (log do link).
- [ ] **Passo 3:** Implementar `recuperacao.ts` (as três funções), usando transação onde troca senha + apaga sessões.
- [ ] **Passo 4:** `npx tsc --noEmit` no painel sem erro.
- [ ] **Passo 5:** Commit (quando o Borel pedir).

### Task 3: Páginas + link no login (painel)

**Arquivos:**
- Criar: `painel-urutau/src/app/recuperar/page.tsx` + `FormRecuperar.tsx` + ação
- Criar: `painel-urutau/src/app/redefinir/page.tsx` + `FormRedefinir.tsx` + ação
- Modificar: `painel-urutau/src/app/entrar/FormEntrar.tsx` (link "Esqueci minha senha")
- Ações em `painel-urutau/src/app/acoes.ts` (ou arquivo próprio de cada rota)

**Interfaces consumidas:** `criarPedidoRecuperacao`, `tokenValido`, `redefinirSenha` (Task 2).

- [ ] **Passo 1:** `/recuperar`: form de e-mail → ação chama `criarPedidoRecuperacao` → mostra sempre "Se existir uma conta com esse e-mail, enviamos um link." (mesma política do login).
- [ ] **Passo 2:** `/redefinir`: lê `?token`, chama `tokenValido`; inválido/expirado → mensagem neutra, sem form. Válido → form de nova senha (mesma validação do cadastro) → `redefinirSenha` → sucesso redireciona para `/entrar`.
- [ ] **Passo 3:** Link "Esqueci minha senha" em `FormEntrar.tsx` apontando para `/recuperar`.
- [ ] **Passo 4:** `npx tsc --noEmit` sem erro.
- [ ] **Passo 5 (verificação local):** Rodar o painel (launch `painel-dev`, Postgres local) e, com a conta de teste, fazer o fluxo completo: pedir reset (ver o link no log do servidor), abrir `/redefinir`, definir nova senha, confirmar login com a nova senha e que a sessão antiga caiu. Testar token expirado/reusado → mensagem neutra.
- [ ] **Passo 6:** Commit (quando o Borel pedir).

### Task 4: Fechamento

- [ ] **Passo 1:** `npx tsc --noEmit` nos dois repos; `npm test` no app (421+ passam).
- [ ] **Passo 2:** Atualizar a spec/doc com a lista final de variáveis de ambiente para a Vercel.
- [ ] **Passo 3:** Resumir para o Borel: o que ficou pronto, a lição de casa (Resend + DNS + envs) e a ordem de deploy (migração do app primeiro). Deploy só com o "pode publicar".
