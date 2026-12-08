# Revisão de segurança do painel — 30/11/2026

Revisão do código do painel (painel-urutau), com o pacote Claude-BugHunter (roteiro de Next.js,
IDOR, autenticação, upload, SSRF, XSS, redirecionamento e SQL). Testes só no painel local, com
conta de teste. Nenhum ataque foi feito contra o painel no ar.

## Corrigido

| # | Falha | Risco | Correção |
|---|---|---|---|
| 1 | Sem proteção contra clickjacking: outro site podia carregar o painel num iframe invisível e fazer a pessoa clicar em "Excluir", "Ativar" etc. sem ver | Médio | `next.config.ts`: `X-Frame-Options: DENY` e `frame-ancestors 'none'`, mais `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `base-uri`/`object-src` |
| 2 | Login respondia mais rápido para e-mail sem conta (sem Argon2), o que revelava quem é cliente | Baixo | `src/app/acoes.ts`: sem conta, confere contra um hash falso; o tempo fica igual ao de senha errada |
| 3 | `X-Powered-By: Next.js` anunciava a tecnologia | Informativo | `poweredByHeader: false` |

Conferido no painel local:
- os cabeçalhos aparecem na resposta;
- login com e-mail sem conta e com senha errada: mesma mensagem e tempos da mesma ordem;
- login certo continua entrando;
- a empresa de outra pessoa dá 404 (visão geral, financeiro, relatório).

## Conferido e sem falha

- **Autorização por empresa:** todas as ~90 ações do servidor (Server Actions) começam com
  `exigirPermissao`/`exigirAcesso`, que confere se a pessoa é membro da empresa. As consultas por id
  levam `empresaId` junto ou vêm depois de uma consulta que leva. Empresa alheia responde igual a uma
  inexistente (404).
- **Sem middleware:** a proteção está em cada página e ação, então o desvio de middleware
  (CVE-2025-29927) não se aplica.
- **Sessão:** token aleatório de 32 bytes, só o hash no banco, cookie `httpOnly` + `secure` +
  `SameSite=Lax`, expira em 30 dias; sair apaga a sessão no banco.
- **Senha:** Argon2; senha maior que 200 caracteres recusada antes do hash; freio por IP e por conta.
- **Freios:** no banco, por `x-vercel-forwarded-for`, que não dá para falsificar na Vercel.
- **Upload (Instagram e solicitações):** só membro da empresa, só na pasta dela, tipos e tamanhos
  limitados, teto por dia, bloqueado na demo.
- **Anexos de solicitação:** só para membro da empresa, e nunca os de nota interna.
- **SQL:** tudo parametrizado (Drizzle); o único `sql.raw` usa ids gerados pelo próprio servidor.
- **XSS:** nenhum HTML vindo de usuário é injetado; o único `dangerouslySetInnerHTML` é o script fixo
  do tema.
- **Redirecionamento aberto:** nenhum `redirect` usa endereço vindo da requisição.
- **SSRF:** `/_next/image` não aceita endereços de fora; a IA só recebe arquivos do Vercel Blob.
- **CSV para o contador:** células que começam com `= + - @` são neutralizadas.

## Ainda aberto (não é falha explorável hoje, mas vale fazer)

- **Arquivos do Instagram são públicos** no Vercel Blob. O endereço não dá para adivinhar, mas quem
  tiver o link vê (S05 da auditoria de 11/11).
- **Recuperar senha** não existe (S04). Quando existir, precisa de token de uso único, com prazo e
  sem dizer se o e-mail existe.
- **Permissões finas** (S03): o colaborador pode dar desconto à vontade no caixa.
- **Cadastro** diz "esse e-mail já tem conta". É comum, mas revela quem é cliente. Dá para trocar por
  "se o e-mail for novo, a conta foi criada".
- **Artes do post** (`/arte/<id>.png`) são públicas para o Buffer baixar, protegidas só pelo id
  aleatório.
- O **app-urutau** (Central) não entrou nesta revisão.
