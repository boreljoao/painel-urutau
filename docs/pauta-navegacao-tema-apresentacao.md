# Pauta: trocar de empresa, modo escuro e apresentação antes de criar o painel

Pedido de 30/11/2026. O que já existe, o que falta e a ordem de fazer.

## 0. Antes de tudo: o que está segurando a publicação

A troca de empresa e o modo escuro **já foram feitos** (commit `4250b25`, 24/11), mas saíram do ar
em 30/11. A publicação desse commit quebrou as telas da Urutau · Agência, porque ele lê colunas novas
de contratos que só existem depois da migração `0033_contratos_completos` do app.

Nada desta pauta chega ao painel de verdade enquanto o **app** não for publicado com essa migração.
A 0033 também muda a comissão de quem executa para 15% em todas as regras. Isso é decisão do
Gabriel e do Borel, não do código.

Ordem de publicação: app (com a 0033) → demo-painel-urutau → painel-urutau.

## 1. Trocar de empresa pela lateral

| | Situação |
|---|---|
| Lista das empresas da pessoa no topo da lateral, com o ramo embaixo do nome | feito (`TrocaEmpresa`), fora do ar |
| Fecha sozinho ao trocar de tela, com Esc ou clicando fora | feito |
| Celular: mesma lista na barra de cima | feito |
| Mais fácil: as outras empresas visíveis direto na lateral, sem abrir menu (até 4) | feito 30/11 |
| "Criar outra empresa" dentro da troca | feito 30/11 (lateral e celular) |
| Ramo sempre visível, mesmo com uma empresa só (Urutau · Agência × Urutau · Só finanças) | feito 30/11 |

## 2. Modo escuro

| | Situação |
|---|---|
| Botão na lateral ("Modo escuro"/"Modo claro") e ícone na barra do celular | feito, fora do ar; os dois botões agora andam juntos |
| Escolha guardada no aparelho, sem piscar claro ao abrir | feito |
| Contraste: links, preços e textos na cor da empresa ficam azul-escuro sobre fundo escuro | feito 30/11 (`--cor-texto`) |
| Faixas e selos claros (faixa de demonstração, "Dono", "Já entrou no caixa") ficam brancos com letra branca | feito 30/11 (63 cores fixas ganharam versão escura) |
| Telas conferidas no escuro com medidor de contraste: visão geral, caixa, estoque, vendas, financeiro, relatório, Instagram, agenda, criar painel | feito 30/11 (simulador de financiamento e imobiliária não conferidos) |
| Seguir o modo do celular/computador quando a pessoa nunca escolheu | **não fazer agora** (muda a primeira impressão de todo mundo; decidir depois) |

## 3. Apresentação e perguntas antes de criar o painel (estilo HubSpot)

Feito em 30/11 (`src/pacotes/BoasVindas.tsx`), testado criando duas empresas do começo ao fim no painel local.

Fluxo, uma pergunta por tela, com barra de progresso e "Voltar":

1. **Boas-vindas**: o que o painel faz, em 6 cartões (financeiro e impostos, agenda e confirmações,
   clientes e WhatsApp, vendas e estoque, Instagram, relatório do mês) e link para ver um exemplo.
2. **Nome da empresa**.
3. **Ramo**, em cartões com ícone (os mesmos ramos de hoje; "Outro" pede uma descrição).
4. **O que resolver primeiro**: pode marcar mais de um. Decide a tela inicial (agenda ou visão geral)
   e aparece no resumo. Não pergunta nada que não mude o painel.
5. **Cidade e imposto**: pode pular.
6. **Prévia**: a mesma de hoje (tela inicial, módulos para ligar e desligar, miniatura) e "Ativar".

Nada novo no banco: as respostas viram os mesmos campos que o formulário de hoje já grava.

## 4. Como conferir

- `npx tsc --noEmit` sem erro.
- No painel local: trocar entre duas empresas pela lateral e pelo celular; modo escuro em Visão geral,
  caixa, financeiro, relatório e criar painel, com contraste medido (texto ≥ 4,5:1); criar uma empresa
  pelo fluxo novo do começo ao fim.
- Publicar só depois do app (item 0) e com OK.
