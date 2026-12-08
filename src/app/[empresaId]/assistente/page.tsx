import type { Perfil } from "@/db/schema";
import { exigirAcesso } from "@/servidor/acesso";
import { Topo } from "@/componentes/Topo";
import { Assistente } from "./Assistente";

export const metadata = { title: "Assistente" };
export const dynamic = "force-dynamic";
// Uma pergunta pode precisar de várias consultas seguidas.
export const maxDuration = 300;

const COMUNS = ["Como está o mês até agora?", "Por que o lucro caiu?", "O que vence esta semana?", "Quem são meus melhores clientes?"];

const DO_RAMO: Partial<Record<Perfil, string[]>> = {
  varejo: ["O que mais vendeu este mês?", "O que está acabando no estoque?"],
  imobiliaria: ["Como está o funil de negócios?", "Quais corretores estão longe da meta?"],
  consultorio: ["Quem não volta há muito tempo?", "Como está a agenda da semana?"],
  revenda_veiculos: ["Como está o funil de vendas?", "Qual vendedor está mais longe da meta?"],
  alimentacao: ["Quais despesas mais cresceram?", "Qual dia da semana vende mais?"],
  servicos: ["Quais orçamentos estão parados?", "Como está a agenda da semana?"],
  agencia: ["De onde vêm os meus contatos e quais fecham?", "Quem está esperando resposta no WhatsApp?"],
};

/** Um assistente que lê os dados da empresa e responde o que o dono perguntar. */
export default async function PaginaAssistente({ params }: { params: Promise<{ empresaId: string }> }) {
  const { empresaId } = await params;
  const ctx = await exigirAcesso(empresaId, "ver_painel");
  const sugestoes = [...COMUNS.slice(0, 2), ...(DO_RAMO[ctx.empresa.perfil] ?? COMUNS.slice(2)), ...COMUNS.slice(2, 3)].slice(0, 5);
  return (
    <>
      <Topo titulo="Assistente" sub="Pergunte sobre a sua empresa. Ele lê vendas, despesas, caixa, clientes, o funil, o WhatsApp e o Instagram para responder." />
      <Assistente empresaId={empresaId} nome={ctx.usuario.nome.split(" ")[0]} sugestoes={sugestoes} />
    </>
  );
}
