import type { ItemMenuEmpresa, Modulo, Papel, Perfil } from "@/db/schema";
import { type Acao, pode } from "@/lib/permissoes";
import type { NomeIcone } from "@/componentes/Icone";
import { pacoteDe } from "@/pacotes/catalogo";
import { funilDoPerfil } from "@/pacotes/funil";

/**
 * O menu do painel: o que cada ramo vê por padrão (seções Operação, Gestão e Divulgação) e o que a
 * empresa mudou (ordem, nomes, itens escondidos e a tela inicial). As permissões vêm sempre por
 * cima: esconder ou renomear nunca dá acesso a quem não tinha.
 */

export type Secao = "operacao" | "gestao" | "divulgacao";
export const NOME_SECAO: Record<Secao, string> = { operacao: "Operação", gestao: "Gestão", divulgacao: "Divulgação" };

export interface ItemNav {
  id: string;
  /** Caminho dentro da empresa ("" é a Visão geral). */
  rota: string;
  nome: string;
  icone: NomeIcone;
  secao: Secao;
  emBreve?: boolean;
  /** No celular: fica na barra de baixo mesmo sendo do ramo, ou sai dela. */
  naBarra?: boolean;
  foraDaBarra?: boolean;
  doNegocio?: boolean;
  /** Fica fora do menu até a empresa ligar em Seu pacote (no consultório: Visão geral, Recebimentos…). */
  ocultoPadrao?: boolean;
}

/** Ramos que trabalham com hora marcada abrem na agenda. */
const ABREM_NA_AGENDA: Perfil[] = ["consultorio"];

export function telaInicialPadrao(perfil: Perfil) {
  return ABREM_NA_AGENDA.includes(perfil) ? "agenda" : "inicio";
}

interface Entrada {
  perfil: Perfil;
  papel: Papel;
  modulos: Set<Modulo>;
  config?: { menu: ItemMenuEmpresa[] | null; telaInicial: string | null } | null;
}

/** Todos os itens que o ramo oferece, na ordem padrão, sem olhar a configuração da empresa. */
export function itensDoRamo({ perfil, papel, modulos }: Omit<Entrada, "config">): ItemNav[] {
  const pacote = pacoteDe(perfil);
  const temAgenda = pacote.abas.some((a) => a.rota === "agenda");
  const podeVer = (a: Acao) => pode(papel, a);
  const itens: (ItemNav | false)[] = [
    podeVer("ver_painel") && { id: "inicio", rota: "", nome: "Visão geral", icone: "inicio", secao: "operacao" },
    // Consultório: a agenda logo abaixo da Visão geral; nos outros ramos ela vem com as abas do pacote.
    ...(perfil === "consultorio"
      ? pacote.abas.filter((a) => a.rota === "agenda").map((a) => podeVer("ver_clientes") && ({ id: a.id, rota: a.rota!, nome: a.titulo, icone: a.icone, secao: "operacao" as const, naBarra: true }))
      : []),
    // Assistente: lê os dados da empresa e responde o que o dono perguntar (precisa ver os números).
    podeVer("ver_painel") && { id: "assistente", rota: "assistente", nome: "Assistente", icone: "brilho", secao: "gestao", foraDaBarra: true },
    podeVer("ver_lancamentos") && { id: "vendas", rota: "vendas", nome: pacote.vocab.vendas, icone: "vendas", secao: "operacao" },
    podeVer("ver_clientes") && { id: "clientes", rota: "clientes", nome: pacote.vocab.clientes, icone: "clientes", secao: "operacao" },
    // Recuperar clientes: quem parou de comprar e uma mensagem pronta para a equipe revisar.
    podeVer("lancar") && { id: "recuperar", rota: "recuperar", nome: `${pacote.vocab.clientes} para chamar`, icone: "telefone", secao: "operacao" },
    // CRM: o funil vale para todos os ramos (na imobiliária ele já vem nas abas do pacote).
    !pacote.abas.some((a) => a.rota === "negocios") && podeVer("ver_clientes") && { id: "negocios", rota: "negocios", nome: funilDoPerfil(perfil).titulo, icone: "funil", secao: "operacao" },
    podeVer("ver_clientes") && { id: "vendedores", rota: "vendedores", nome: `${funilDoPerfil(perfil).equipe} e metas`, icone: "pessoa", secao: "gestao", foraDaBarra: true },
    modulos.has("whatsapp") && podeVer("ver_clientes") && { id: "whatsapp", rota: "whatsapp", nome: "WhatsApp", icone: "whatsapp", secao: "operacao" },
    ...pacote.abas
      .filter((a) => perfil !== "consultorio" || a.rota !== "agenda")
      .map(
        (a) =>
          (a.rota !== "agenda" || podeVer("ver_clientes")) && {
            id: a.id,
            rota: a.rota ?? `n/${a.id}`,
            nome: a.titulo,
            icone: a.icone,
            secao: "operacao" as const,
            emBreve: !a.rota,
            doNegocio: true,
            naBarra: a.rota === "agenda",
          },
      ),
    podeVer("ver_painel") && { id: "financeiro", rota: "financeiro", nome: "Financeiro", icone: "financeiro", secao: "gestao", foraDaBarra: temAgenda },
    podeVer("ver_painel") && { id: "impostos", rota: "financeiro#impostos", nome: "Impostos", icone: "documento", secao: "gestao", doNegocio: true },
    podeVer("lancar") && { id: "instagram", rota: "instagram", nome: "Instagram", icone: "instagram", secao: "divulgacao", doNegocio: true },
    // Pedidos à equipe Urutau (nova aba, melhoria, suporte): todo membro da empresa pode abrir.
    { id: "solicitacoes", rota: "solicitacoes", nome: "Solicitações", icone: "ajuda", secao: "gestao", foraDaBarra: true },
  ];
  const lista = itens.filter((i): i is ItemNav => !!i);
  // Agência: receitas, clientes e impostos vêm da Central (abas do pacote). As telas do núcleo, que
  // dependem de lançar vendas à mão, ficam fora do menu até a empresa ligar em Seu pacote.
  if (perfil === "agencia") {
    const doNucleo = new Set(["vendas", "clientes", "recuperar", "financeiro", "impostos", "negocios", "vendedores"]);
    return lista.map((i) => (doNucleo.has(i.id) ? { ...i, ocultoPadrao: true } : i));
  }
  if (perfil !== "consultorio") return lista;
  // Consultório: a rotina gira em torno da agenda. Menu enxuto, como a psicóloga usa no dia a dia.
  const ordem = ["agenda", "clientes", "confirmacoes", "negocios", "recuperar", "financeiro", "whatsapp", "inicio", "vendas", "pacotes", "impostos", "vendedores", "instagram"];
  const escondidos = new Set(["inicio", "vendas", "pacotes", "impostos"]);
  const confirmacoes: ItemNav | null = podeVer("ver_clientes") && temAgenda ? { id: "confirmacoes", rota: "confirmacoes", nome: "Confirmações", icone: "check", secao: "operacao" } : null;
  return [...lista, ...(confirmacoes ? [confirmacoes] : [])]
    .map((i) => ({ ...i, ocultoPadrao: escondidos.has(i.id), secao: i.id === "financeiro" ? ("operacao" as const) : i.secao, foraDaBarra: i.id === "financeiro" ? false : i.foraDaBarra }))
    .sort((a, b) => (ordem.indexOf(a.id) + 1 || 99) - (ordem.indexOf(b.id) + 1 || 99));
}

/** O menu final: a ordem, os nomes e os escondidos da empresa aplicados sobre o do ramo. */
export function montarMenu(e: Entrada): ItemNav[] {
  const ramo = itensDoRamo(e);
  const escolhas = e.config?.menu ?? [];
  const inicial = e.config?.telaInicial ?? null;
  if (!escolhas.length) return ramo.filter((i) => !i.ocultoPadrao || i.id === inicial);
  const porId = new Map(ramo.map((i) => [i.id, i]));
  const vistos = new Set<string>();
  const ordenados: ItemNav[] = [];
  for (const c of escolhas) {
    const item = porId.get(c.id);
    if (!item || vistos.has(c.id)) continue;
    vistos.add(c.id);
    if (c.oculto) continue;
    ordenados.push({ ...item, nome: c.nome?.trim() || item.nome });
  }
  // Itens novos (um módulo ligado depois) entram no fim da seção deles, a não ser os escondidos por padrão.
  for (const item of ramo) if (!vistos.has(item.id) && (!item.ocultoPadrao || item.id === inicial)) ordenados.push(item);
  return ordenados;
}

/** Para onde a pessoa vai ao entrar na empresa. Colaborador sempre cai nas vendas. */
export function rotaInicial(empresaId: string, papel: Papel, perfil: Perfil, config?: { telaInicial: string | null; menu: ItemMenuEmpresa[] | null } | null, modulos?: Set<Modulo>) {
  if (papel === "colaborador") return `/${empresaId}/vendas`;
  const alvo = config?.telaInicial ?? telaInicialPadrao(perfil);
  if (alvo === "inicio") return `/${empresaId}`;
  const item = itensDoRamo({ perfil, papel, modulos: modulos ?? new Set() }).find((i) => i.id === alvo && !i.emBreve);
  return item ? `/${empresaId}/${item.rota}` : `/${empresaId}`;
}

export { ESPECIALIDADES, type Especialidade, especialidadeValida } from "@/pacotes/catalogo";
