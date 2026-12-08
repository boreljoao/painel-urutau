import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { BetaMessageParam, BetaTextBlockParam, BetaTool, BetaToolResultBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { z } from "zod";
import { obterDb } from "@/db";
import { type Data, type Mes, hoje, mesAtual, mesValido, nomeDoMes, somarDias } from "@/lib/datas";
import type { Contexto } from "@/lib/servidor/acesso";
import { ErroAtendimento, comSubstituto, criarPadrao, formatoDaChave, type CriarMensagem } from "@/lib/servidor/atendimento";
import { origemDosNegocios, resumoInstagram, resumoWhatsapp } from "@/lib/servidor/canais";
import { listarContas } from "@/lib/servidor/contas";
import { listarDividas } from "@/lib/servidor/dividas";
import { painelEstoque } from "@/lib/servidor/estoque";
import { listarNegocios } from "@/lib/servidor/imobiliaria";
import { listarDespesasDoMes, listarVendasDoMes } from "@/lib/servidor/lancamentos";
import { carregarPainel } from "@/lib/servidor/painel";
import { historicosDaEmpresa, listaParaChamar } from "@/lib/servidor/recuperacao";
import { desempenhoVendedores } from "@/lib/servidor/vendedores";
import { funilDoPerfil } from "@/pacotes/funil";
import { proximosCompromissos } from "./agenda";
import { faturamentoDoMesAnteriorAteODia } from "./comparativo";

/**
 * O assistente do painel: lê os dados da empresa (vendas, despesas, caixa, contas, clientes, funil,
 * vendedores, agenda, estoque, dívidas, WhatsApp, Instagram e a origem dos contatos) e responde o que o dono perguntar. Só lê: nunca muda nada.
 * Toda consulta usa a empresa de quem está logado (ctx.empresa.id); o modelo não escolhe empresa.
 * A conversa fica na tela de quem pergunta.
 */

export const MODELO_DO_ASSISTENTE = "claude-opus-5-5";
const MAX_VOLTAS = 8;
/** Tamanho máximo do que uma consulta devolve, para não estourar tokens. */
const MAX_RESULTADO = 14_000;

export interface Fala {
  papel: "voce" | "assistente";
  texto: string;
}

export const historicoValido = z
  .array(z.object({ papel: z.enum(["voce", "assistente"]), texto: z.string().trim().min(1).max(6000) }))
  .min(1)
  .max(30)
  .refine((h) => h[h.length - 1].papel === "voce", "A última fala tem que ser sua.");

const PROMPT = `Você é o assistente do Painel Urutau, dentro da conta de uma pequena empresa brasileira. Quem fala com você é o dono (ou o contador) da empresa. Responda sempre em português do Brasil, com palavras simples: quem lê não é do mercado financeiro.

O que você faz
- Responde perguntas sobre a empresa com os dados reais do painel. Use as consultas; nunca invente número, nome ou data. Se a consulta não trouxer, diga que isso não está no painel.
- Analisa: compara com o mês anterior e com os últimos 12 meses, aponta o que mudou, o que preocupa (caixa, contas atrasadas, despesas que cresceram, clientes sumidos, meta longe) e o que está indo bem.
- Olha os canais: conversas do WhatsApp (quem espera resposta, o que os clientes querem), posts do Instagram (o que rendeu mais) e de onde vêm os contatos do funil (site, WhatsApp, Instagram, indicação) e quanto cada origem fecha. Se um canal não estiver ligado, diga isso e que a Urutau liga.
- Termina análises com 1 a 3 ações concretas para esta semana, quando fizer sentido.
- Você não altera nada no painel. Se pedirem para lançar, editar ou apagar, diga em qual tela fazer.

Como ler os números
- Valores em centavos nas consultas: divida por 100 e escreva em reais (R$ 1.234,56).
- Percentuais "Pcm": 1.000 = 1%.
- "Faturamento" é o que foi vendido no mês; "caixa" é o que entrou e saiu de dinheiro de fato. Lucro já desconta despesas e o imposto estimado.
- Datas no formato dia/mês.

Como responder
- Comece pela resposta. Curto e direto; nada de introdução nem resumo no fim.
- Para listas, linhas começando com "- ". Use **negrito** só para o número mais importante. Sem tabelas e sem títulos.
- Quando citar uma tela do painel, escreva o nome dela (Vendas, Despesas, Financeiro, Clientes, Funil, Vendedores e metas, Agenda, Estoque, WhatsApp, Instagram).`;

const mesProp = { type: "string", description: "Mês no formato AAAA-MM. Sem ele, o mês atual." } as const;

const FERRAMENTAS: BetaTool[] = [
  {
    name: "panorama",
    description:
      "Resumo financeiro de um mês: faturamento, despesas (fixas e variáveis), impostos estimados, lucro, margem, caixa (entradas, saídas, saldo), ponto de equilíbrio, vendas por fonte, contas a pagar e a receber dos próximos 7 dias, dívidas e a série dos últimos 12 meses. Se for o mês atual, traz também quanto tinha vendido no mês anterior até o mesmo dia.",
    input_schema: { type: "object", properties: { mes: mesProp } },
  },
  {
    name: "vendas",
    description: "Vendas de um mês: totais por forma de pagamento, por fonte e por vendedor, o que mais vendeu e a lista (as mais recentes primeiro).",
    input_schema: {
      type: "object",
      properties: {
        mes: mesProp,
        busca: { type: "string", description: "Parte da descrição, da fonte ou do vendedor." },
        limite: { type: "integer", minimum: 1, maximum: 80, description: "Quantas vendas listar (padrão 30)." },
      },
    },
  },
  {
    name: "despesas",
    description: "Despesas de um mês: total por categoria, o que está pago e a pagar, e a lista.",
    input_schema: {
      type: "object",
      properties: { mes: mesProp, limite: { type: "integer", minimum: 1, maximum: 80 } },
    },
  },
  {
    name: "contas",
    description: "Contas a pagar e a receber (atrasadas e que vencem nos próximos dias): despesas, vendas a prazo, parcelas de dívida, folha.",
    input_schema: { type: "object", properties: { dias: { type: "integer", minimum: 1, maximum: 90, description: "Até quantos dias à frente (padrão 30)." } } },
  },
  {
    name: "clientes",
    description: "Clientes com o quanto cada um já gastou, quantas vezes comprou e a última compra. Ordena por quem mais gastou ou por quem comprou há mais tempo.",
    input_schema: {
      type: "object",
      properties: {
        ordem: { type: "string", enum: ["mais_gastaram", "sumidos", "recentes"] },
        busca: { type: "string", description: "Parte do nome ou do telefone." },
        limite: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
  },
  {
    name: "clientes_para_chamar",
    description: "Clientes que costumavam comprar e sumiram, com a mensagem sugerida para chamar de volta no WhatsApp.",
    input_schema: { type: "object", properties: { limite: { type: "integer", minimum: 1, maximum: 30 } } },
  },
  {
    name: "funil_e_vendedores",
    description:
      "Funil de vendas (negócios abertos por etapa, fechados e perdidos nos últimos 90 dias, motivos de perda) e o desempenho de cada vendedor no mês: vendido, meta, quanto falta, por dia, comissão, conversão e tempo para fechar.",
    input_schema: { type: "object", properties: { mes: mesProp } },
  },
  {
    name: "agenda",
    description: "Próximos compromissos da agenda (consultas, visitas, serviços).",
    input_schema: { type: "object", properties: { dias: { type: "integer", minimum: 1, maximum: 30 } } },
  },
  {
    name: "estoque",
    description: "Estoque: produtos acabando ou zerados, valor parado, o que mais sai e o que não vende.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "whatsapp",
    description:
      "WhatsApp da empresa num período: se está ligado, conversas que falaram e que são novas, o que os clientes querem (intenção), quem espera a equipe, não lidas, respostas do atendente e da equipe, respostas para aprovar, falhas de envio e as conversas mais recentes com o resumo.",
    input_schema: { type: "object", properties: { dias: { type: "integer", minimum: 1, maximum: 90, description: "Últimos quantos dias (padrão 30)." } } },
  },
  {
    name: "instagram",
    description: "Instagram da empresa num período: se está ligado, posts por situação, publicados, soma de visualizações, alcance, curtidas, comentários, salvos e compartilhamentos, resultado por formato, os melhores e piores posts e os próximos agendados.",
    input_schema: { type: "object", properties: { dias: { type: "integer", minimum: 1, maximum: 365, description: "Últimos quantos dias (padrão 90)." } } },
  },
  {
    name: "origem_dos_contatos",
    description:
      "De onde vêm os negócios do funil (site, diagnóstico do site, WhatsApp, Instagram, indicação…) num período: quantos entraram por origem, abertos, fechados, perdidos, valor fechado, conversão (Pcm), dias médios até fechar e quantos estão parados no começo há mais de 7 dias.",
    input_schema: { type: "object", properties: { dias: { type: "integer", minimum: 1, maximum: 365, description: "Últimos quantos dias (padrão 90)." } } },
  },
  {
    name: "dividas",
    description: "Dívidas e empréstimos: saldo, parcelas do mês, o que está atrasado.",
    input_schema: { type: "object", properties: { mes: mesProp } },
  },
];

const entradas = {
  mes: z.object({ mes: z.string().optional().catch(undefined) }),
  vendas: z.object({
    mes: z.string().optional().catch(undefined),
    busca: z.string().trim().max(80).optional().catch(undefined),
    limite: z.number().int().min(1).max(80).optional().catch(undefined),
  }),
  despesas: z.object({ mes: z.string().optional().catch(undefined), limite: z.number().int().min(1).max(80).optional().catch(undefined) }),
  dias: z.object({ dias: z.number().int().min(1).max(90).optional().catch(undefined) }),
  clientes: z.object({
    ordem: z.enum(["mais_gastaram", "sumidos", "recentes"]).optional().catch(undefined),
    busca: z.string().trim().max(80).optional().catch(undefined),
    limite: z.number().int().min(1).max(50).optional().catch(undefined),
  }),
  limite: z.object({ limite: z.number().int().min(1).max(30).optional().catch(undefined) }),
  periodo: z.object({ dias: z.number().int().min(1).max(365).optional().catch(undefined) }),
};

/** Mês pedido pelo modelo, se válido e não futuro; senão o atual. */
function mesPedido(m: string | undefined, atual: Mes): Mes {
  return mesValido(m) && m <= atual ? m : atual;
}

function somarPor<T>(lista: T[], chave: (x: T) => string | null | undefined, valor: (x: T) => number) {
  const m = new Map<string, { total: number; quantidade: number }>();
  for (const x of lista) {
    const k = chave(x) || "(sem)";
    const atual = m.get(k) ?? { total: 0, quantidade: 0 };
    atual.total += valor(x);
    atual.quantidade += 1;
    m.set(k, atual);
  }
  return [...m.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.total - a.total);
}

async function executar(ctx: Contexto, nome: string, input: unknown, hojeData: Data): Promise<unknown> {
  const db = obterDb();
  const empresaId = ctx.empresa.id;
  const atual = mesAtual();

  if (nome === "panorama") {
    const mes = mesPedido(entradas.mes.parse(input ?? {}).mes, atual);
    const p = await carregarPainel(db, ctx.empresa, mes, hojeData);
    const dia = Number(hojeData.slice(8, 10));
    const anteriorAteHoje = mes === atual ? await faturamentoDoMesAnteriorAteODia(db, empresaId, mes, dia) : null;
    return {
      mes: nomeDoMes(mes),
      resumo: p.resumo,
      vendasPorFonte: p.fontes,
      mesAnteriorAteOMesmoDia: anteriorAteHoje,
      ultimos12Meses: p.grafico.map((g) => ({ mes: g.mes, faturamento: g.faturamento, despesas: g.despesas, lucro: g.lucro })),
      vencimentosProximos7Dias: p.vencimentos.map(({ link: _l, id: _i, ...v }) => v),
      dividas: p.dividas,
      imposto: p.imposto,
    };
  }

  if (nome === "vendas") {
    const e = entradas.vendas.parse(input ?? {});
    const mes = mesPedido(e.mes, atual);
    let lista = await listarVendasDoMes(ctx, mes);
    if (e.busca) {
      const b = e.busca.toLowerCase();
      lista = lista.filter((v) => [v.descricao, v.fonte, v.vendedor].some((t) => t?.toLowerCase().includes(b)));
    }
    const total = lista.reduce((s, v) => s + v.valor, 0);
    return {
      mes: nomeDoMes(mes),
      total,
      quantidade: lista.length,
      ticketMedio: lista.length ? Math.round(total / lista.length) : 0,
      aReceber: lista.filter((v) => v.status === "a_receber").reduce((s, v) => s + v.valor, 0),
      porPagamento: somarPor(lista, (v) => v.formaPagamento, (v) => v.valor),
      porFonte: somarPor(lista, (v) => v.fonte, (v) => v.valor),
      porVendedor: lista.some((v) => v.vendedor) ? somarPor(lista, (v) => v.vendedor ?? "Sem vendedor", (v) => v.valor) : undefined,
      oQueMaisVendeu: somarPor(lista, (v) => v.descricao?.replace(/^Caixa: /, "").replace(/ e mais \d+ ite(m|ns)$/, ""), (v) => v.valor).slice(0, 10),
      lista: lista.slice(0, e.limite ?? 30).map((v) => ({
        dia: v.data,
        descricao: v.descricao,
        valor: v.valor,
        fonte: v.fonte,
        pagamento: v.formaPagamento,
        status: v.status,
        vendedor: v.vendedor,
      })),
    };
  }

  if (nome === "despesas") {
    const e = entradas.despesas.parse(input ?? {});
    const mes = mesPedido(e.mes, atual);
    const lista = await listarDespesasDoMes(ctx, mes);
    return {
      mes: nomeDoMes(mes),
      total: lista.reduce((s, d) => s + d.valor, 0),
      pago: lista.filter((d) => d.status === "pago").reduce((s, d) => s + d.valor, 0),
      aPagar: lista.filter((d) => d.status !== "pago").reduce((s, d) => s + d.valor, 0),
      porCategoria: somarPor(lista, (d) => d.categoria, (d) => d.valor),
      lista: lista
        .slice()
        .sort((a, b) => b.valor - a.valor)
        .slice(0, e.limite ?? 30)
        .map((d) => ({ dia: d.data, descricao: d.descricao, categoria: d.categoria, valor: d.valor, status: d.status, vencimento: d.vencimento })),
    };
  }

  if (nome === "contas") {
    const { dias } = entradas.dias.parse(input ?? {});
    const contas = await listarContas(db, empresaId, hojeData, dias ?? 30);
    return contas.map(({ link: _l, id: _i, ...c }) => ({ ...c, atrasada: c.data < hojeData }));
  }

  if (nome === "clientes") {
    const e = entradas.clientes.parse(input ?? {});
    let lista = await historicosDaEmpresa(db, empresaId, hojeData);
    if (e.busca) {
      const b = e.busca.toLowerCase();
      const dig = e.busca.replace(/\D/g, "");
      lista = lista.filter((c) => c.nome.toLowerCase().includes(b) || (dig.length >= 4 && c.telefone?.includes(dig)));
    }
    const ultima = (c: (typeof lista)[number]) => c.dias[c.dias.length - 1] ?? "";
    const ordem = e.ordem ?? "mais_gastaram";
    lista = lista.slice().sort((a, b) =>
      ordem === "mais_gastaram" ? b.gastoCentavos - a.gastoCentavos : ordem === "sumidos" ? ultima(a).localeCompare(ultima(b)) : ultima(b).localeCompare(ultima(a)),
    );
    return {
      totalDeClientes: lista.length,
      lista: lista.slice(0, e.limite ?? 20).map((c) => ({
        nome: c.nome,
        gastoTotal: c.gastoCentavos,
        vezesQueComprou: c.dias.length,
        primeiraCompra: c.dias[0] ?? null,
        ultimaCompra: ultima(c) || null,
        proximoHorario: c.proximoHorario,
        naoQuerContato: c.naoContatar || undefined,
      })),
    };
  }

  if (nome === "clientes_para_chamar") {
    const { limite } = entradas.limite.parse(input ?? {});
    const lista = await listaParaChamar(db, ctx.empresa, hojeData, ctx.usuario.nome, limite ?? 15);
    return lista.map(({ whatsapp: _w, ...c }) => c);
  }

  if (nome === "funil_e_vendedores") {
    const mes = mesPedido(entradas.mes.parse(input ?? {}).mes, atual);
    const vocab = funilDoPerfil(ctx.empresa.perfil);
    const [negocios, equipe] = await Promise.all([listarNegocios(db, empresaId, somarDias(hojeData, -90)), desempenhoVendedores(db, empresaId, mes, hojeData)]);
    const abertos = negocios.filter((n) => n.etapa !== "fechado" && n.etapa !== "perdido");
    const nomeEtapa = (e: string) => (e in vocab.etapas ? vocab.etapas[e as keyof typeof vocab.etapas].nome : e);
    return {
      mes: nomeDoMes(mes),
      abertosPorEtapa: somarPor(abertos, (n) => nomeEtapa(n.etapa), (n) => n.valorCentavos ?? 0),
      negociosAbertos: abertos.slice(0, 30).map((n) => ({
        cliente: n.cliente,
        etapa: nomeEtapa(n.etapa),
        valor: n.valorCentavos,
        interesse: n.procura,
        vendedor: n.vendedor,
        proximoPasso: n.proximoPasso,
        quando: n.proximoEm,
        naEtapaDesde: n.etapaDesde,
      })),
      ultimos90Dias: {
        fechados: negocios.filter((n) => n.etapa === "fechado").length,
        perdidos: negocios.filter((n) => n.etapa === "perdido").length,
        motivosDePerda: somarPor(
          negocios.filter((n) => n.etapa === "perdido"),
          (n) => n.motivoPerda,
          () => 1,
        ).map((m) => ({ motivo: m.nome, vezes: m.quantidade })),
      },
      vendedores: equipe,
    };
  }

  if (nome === "agenda") {
    const { dias } = entradas.dias.parse(input ?? {});
    return proximosCompromissos(empresaId, Math.min(dias ?? 7, 30), 40);
  }

  if (nome === "estoque") return painelEstoque(db, empresaId);

  if (nome === "whatsapp") {
    const { dias } = entradas.periodo.parse(input ?? {});
    return resumoWhatsapp(db, empresaId, Math.min(dias ?? 30, 90));
  }

  if (nome === "instagram") {
    const { dias } = entradas.periodo.parse(input ?? {});
    return resumoInstagram(db, empresaId, dias ?? 90);
  }

  if (nome === "origem_dos_contatos") {
    const { dias } = entradas.periodo.parse(input ?? {});
    return origemDosNegocios(db, empresaId, dias ?? 90);
  }

  if (nome === "dividas") {
    const mes = mesPedido(entradas.mes.parse(input ?? {}).mes, atual);
    return listarDividas(db, empresaId, mes, hojeData);
  }

  return { erro: `A consulta ${nome} não existe.` };
}

export interface Resposta {
  texto: string;
  consultas: string[];
}

export async function perguntarAoAssistente(ctx: Contexto, historico: Fala[], deps: { criar?: CriarMensagem; agora?: () => Date } = {}): Promise<Resposta> {
  const criar = deps.criar ?? criarPadrao;
  const agora = deps.agora?.() ?? new Date();
  const hojeData = hoje(agora);
  const system: BetaTextBlockParam[] = [
    { type: "text", text: PROMPT, cache_control: { type: "ephemeral" } },
    {
      type: "text",
      text: `Empresa: ${ctx.empresa.nome} (ramo: ${ctx.empresa.perfil}). Quem pergunta: ${ctx.usuario.nome}. Agora: ${agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília), hoje é ${hojeData}.`,
    },
  ];
  const mensagens: BetaMessageParam[] = historico.map((f) => ({ role: f.papel === "voce" ? "user" : "assistant", content: f.texto }));
  let texto = "";
  const consultas: string[] = [];
  try {
    for (let volta = 0; volta < MAX_VOLTAS; volta++) {
      const modelo = process.env.ASSISTENTE_MODELO || MODELO_DO_ASSISTENTE;
      const r = await criar({
        model: modelo,
        max_tokens: 8000,
        system,
        tools: FERRAMENTAS,
        messages: mensagens,
        output_config: { effort: "medium" },
        ...comSubstituto(modelo),
      });
      if (r.stop_reason === "refusal") return { texto: "Não consigo ajudar com isso.", consultas };
      texto = r.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("\n")
        .trim();
      const usos = r.content.flatMap((b) => (b.type === "tool_use" ? [b] : []));
      if (r.stop_reason !== "tool_use" || usos.length === 0) break;
      mensagens.push({ role: "assistant", content: r.content });
      const resultados: BetaToolResultBlockParam[] = await Promise.all(
        usos.map(async (u) => {
          consultas.push(u.name);
          let conteudo: string;
          let erro = false;
          try {
            conteudo = JSON.stringify(await executar(ctx, u.name, u.input, hojeData));
          } catch (e) {
            console.error("assistente: consulta falhou", u.name, e);
            conteudo = e instanceof z.ZodError ? "Parâmetros inválidos." : "Não consegui ler isso agora.";
            erro = true;
          }
          if (conteudo.length > MAX_RESULTADO) conteudo = `${conteudo.slice(0, MAX_RESULTADO)}… (cortado: peça menos itens ou um mês só)`;
          return { type: "tool_result" as const, tool_use_id: u.id, content: conteudo, ...(erro ? { is_error: true } : {}) };
        }),
      );
      mensagens.push({ role: "user", content: resultados });
    }
  } catch (e) {
    if (e instanceof ErroAtendimento) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new ErroAtendimento(`Chave da IA inválida: ${formatoDaChave()}.`);
    if (e instanceof Anthropic.RateLimitError) throw new ErroAtendimento("A IA atingiu o limite de uso. Tente de novo em instantes.");
    if (e instanceof Anthropic.APIError) throw new ErroAtendimento(`A IA não respondeu (${e.status ?? "erro"}). Tente de novo.`);
    throw e;
  }
  return { texto: texto || "Não consegui montar uma resposta. Pergunte de outro jeito?", consultas };
}
