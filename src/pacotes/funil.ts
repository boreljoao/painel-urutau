import type { EtapaNegocio, Perfil } from "@/db/schema";

/**
 * O funil (CRM) serve para todos os ramos; muda só o vocabulário. As etapas no banco são as mesmas
 * (lead → atendimento → visita → proposta → fechado/perdido); cada ramo dá o próprio nome a elas.
 * Na imobiliária fechar lança a comissão; nos outros ramos, o valor cheio da venda.
 */

export type EtapaAberta = Exclude<EtapaNegocio, "fechado" | "perdido">;

export interface VocabFunil {
  titulo: string;
  novo: string;
  pessoa: string;
  responsavel: string;
  /** O plural, para o menu e a tela de metas. */
  equipe: string;
  etapas: Record<EtapaAberta, { nome: string; dica: string }>;
  fechaComo: "comissao" | "venda";
  /** Só a imobiliária: compra/locação e imóvel de interesse. */
  imobiliaria: boolean;
  procura: { rotulo: string; exemplo: string };
  origens: string[];
  motivosPerda: string[];
}

const ORIGENS = ["Instagram", "WhatsApp", "Anúncio pago", "Indicação", "Passou na loja", "Google", "Site", "Cliente antigo", "Outro"];
const MOTIVOS = ["Achou mais barato", "Sem dinheiro agora", "Comprou com outro", "Parou de responder", "Não tinha o que queria", "Só pesquisando", "Outro"];

const base = (etapas: [string, string][], extra: Partial<VocabFunil> = {}): VocabFunil => {
  const [lead, atendimento, visita, proposta] = etapas;
  return {
    titulo: "Funil de vendas",
    novo: "+ Contato",
    pessoa: "Cliente",
    responsavel: "Vendedor",
    equipe: "Vendedores",
    etapas: {
      lead: { nome: lead[0], dica: lead[1] },
      atendimento: { nome: atendimento[0], dica: atendimento[1] },
      visita: { nome: visita[0], dica: visita[1] },
      proposta: { nome: proposta[0], dica: proposta[1] },
    },
    fechaComo: "venda",
    imobiliaria: false,
    procura: { rotulo: "O que procura", exemplo: "Ex.: o que quer, quanto pode pagar, se quer parcelar" },
    origens: ORIGENS,
    motivosPerda: MOTIVOS,
    ...extra,
  };
};

const PADRAO: [string, string][] = [
  ["Novo contato", "Chegou agora: responder rápido"],
  ["Em conversa", "Entendendo o que precisa"],
  ["Reunião", "Conversa marcada ou feita"],
  ["Proposta", "Negociando valor e condições"],
];

export function funilDoPerfil(perfil: Perfil): VocabFunil {
  switch (perfil) {
    case "imobiliaria":
      return base(
        [
          ["Novo contato", "Chegou agora: responder rápido"],
          ["Em atendimento", "Entendendo o que procura"],
          ["Visita", "Visita marcada ou feita"],
          ["Proposta", "Negociando valor e condições"],
        ],
        {
          titulo: "Funil de negócios",
          novo: "+ Interessado",
          responsavel: "Corretor",
          equipe: "Corretores",
          fechaComo: "comissao",
          imobiliaria: true,
          procura: { rotulo: "O que procura", exemplo: "Ex.: 3 quartos perto da praia, até R$ 600 mil, aceita financiamento" },
          origens: ["Portal", "Site", "Indicação", "Placa", "WhatsApp", "Instagram", "Passou na imobiliária", "Outro"],
          motivosPerda: ["Comprou com outra imobiliária", "Fora do orçamento", "Desistiu", "Não aprovou o financiamento", "Parou de responder", "Outro"],
        },
      );
    case "varejo":
      return base([
        ["Novo contato", "Chegou agora: responder rápido"],
        ["Em conversa", "Entendendo o que quer"],
        ["Orçamento", "Preço e condições enviados"],
        ["Negociando", "Quase fechando"],
      ], { procura: { rotulo: "Interesse", exemplo: "Ex.: scooter 1000W, quer parcelar em 10x" } });
    case "revenda_veiculos":
      return base([
        ["Novo contato", "Chegou agora: responder rápido"],
        ["Em atendimento", "Entendendo o que procura"],
        ["Visita e test drive", "Marcado ou feito"],
        ["Proposta", "Negociando valor, troca e financiamento"],
      ], { procura: { rotulo: "Procura", exemplo: "Ex.: SUV até R$ 90 mil, tem carro na troca" } });
    case "servicos":
      return base([
        ["Novo pedido", "Chegou agora: responder rápido"],
        ["Em conversa", "Entendendo o serviço"],
        ["Visita técnica", "Marcada ou feita"],
        ["Orçamento enviado", "Esperando a resposta"],
      ], { procura: { rotulo: "Serviço", exemplo: "Ex.: instalar 2 ar-condicionados de 12 mil BTU" } });
    case "consultorio":
      return base([
        ["Novo contato", "Chegou agora: responder rápido"],
        ["Em conversa", "Tirando dúvidas"],
        ["Primeira consulta", "Marcada ou feita"],
        ["Decidindo", "Pensando no pacote ou no tratamento"],
      ], {
        titulo: "Novos pacientes",
        pessoa: "Paciente",
        responsavel: "Profissional",
        equipe: "Profissionais",
        procura: { rotulo: "Procura", exemplo: "Ex.: terapia para ansiedade, prefere à noite" },
        motivosPerda: ["Achou caro", "Escolheu outro profissional", "Horário não serviu", "Parou de responder", "Só pesquisando", "Outro"],
      });
    case "alimentacao":
      return base([
        ["Novo pedido", "Chegou agora: responder rápido"],
        ["Em conversa", "Entendendo a encomenda"],
        ["Orçamento", "Preço enviado"],
        ["Confirmando", "Esperando o sinal"],
      ], { procura: { rotulo: "Encomenda", exemplo: "Ex.: bolo de 3 kg para 15/12, tema infantil" } });
    default:
      return base(PADRAO);
  }
}
