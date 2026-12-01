# Revisão a fundo do painel — 01/12/2026

Segunda passada no painel (painel-urutau), agora atrás de acesso entre empresas (IDOR), disputas de
tempo e furos de regra de negócio, com o pacote Claude-BugHunter. Complementa
`docs/seguranca-2026-11-30.md` (que corrigiu os cabeçalhos e o tempo do login).

**Resultado: nada novo para corrigir.** Não achei como uma empresa ver ou mexer nos dados de outra,
nem como burlar as contas do caixa. O que foi conferido, e por que está seguro, está abaixo.

## Acesso entre empresas (IDOR) — conferido, sem furo

Toda ação do painel começa por `exigirPermissao`/`exigirAcesso` (em `src/servidor/acesso.ts`), que só
deixa passar quem é membro da empresa da URL; empresa de outra pessoa responde 404. Mas isso sozinho
não bastaria: a ação ainda recebe o id da linha (venda, despesa, parcela, aluguel, agendamento,
solicitação, cliente). Conferi que **toda** consulta por id leva junto `empresaId`, então não dá para,
estando numa empresa que é sua, apagar ou editar a linha de outra trocando o id:

- Financeiro (`app/[empresaId]/acoes.ts`): `lancamentoAlteravel` filtra por `id` **e** `empresaId`
  antes de editar ou excluir; o `update` repete o filtro.
- Lançamentos, dívidas, funcionários, agenda, imobiliária, pátio, estoque, recuperação, solicitações:
  as funções da biblioteca (as mesmas do app, já endurecidas) filtram por `empresaId` em cada id.
- Rotas: `/exportar` e os anexos conferem a empresa; o anexo ainda recusa id de outra empresa e anexo
  de nota interna da equipe. Uploads (Instagram e solicitações) só geram token para a pasta da empresa.

## Disputas de tempo (race) — conferido, sem furo

- **Caixa:** cada carrinho leva uma `chaveIdempotencia` com índice único; reenviar devolve a mesma
  venda, e dois envios ao mesmo tempo esbarram no índice. O estoque baixa com a linha do produto
  travada (`for update`), na ordem dos ids (não trava cruzado).
- **Conferir venda:** é um `update` condicional (`... and conferidoEm is null`) que devolve a linha; o
  segundo clique não confere de novo.
- **Agenda pública:** trava por empresa e dia (`pg_advisory_xact_lock`) dentro da transação, então duas
  pessoas não marcam o mesmo horário; as mudanças são `update` condicional pelo status.
- **Aluguel:** `receberAluguel` trava a linha (`for update`) e recusa se já recebido.

## Regra de negócio do caixa — conferido, sem furo

- Quantidade tem de ser inteira positiva; desconto do item é limitado ao total do item
  (`Math.min(desconto, total)`); o desconto da venta inteira é rateado e, se o total ficar ≤ 0, a venda
  é recusada. Não dá para zerar nem deixar negativa.
- O preço de produto cadastrado vem do cadastro, não do navegador: não dá para forjar preço.
- Dinheiro: o valor entregue precisa cobrir o total; o troco não entra como receita.

## Agenda pública (sem login) — conferido, sem furo

Confirmar, cancelar e remarcar pelo link usam o `tokenPaciente`, que é um UUID aleatório (122 bits de
sorteio) — não dá para adivinhar nem varrer, ainda mais com o freio de 20 tentativas por 10 min por IP.
Marcar tem freio de 6 por 10 min e campo-isca contra robô. Os dados do paciente (nome, telefone) só
aparecem para quem tem o token.

## Já sabido (não é falha explorável hoje)

- Arquivos do Instagram e artes do post ficam públicos no Vercel Blob para quem tiver o link (endereço
  aleatório). Mesma observação de 30/11 (S05).
- Sem "esqueci minha senha" (S04) e sem permissões finas no caixa (S03): decisões de produto.
