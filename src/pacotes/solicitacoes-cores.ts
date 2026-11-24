import type { StatusSolicitacao } from "@/db/schema";

/** Cor da pílula de cada status (classes em globals.css). */
export const COR_STATUS_SOLICITACAO: Record<StatusSolicitacao, string> = {
  nova: "sol-st-nova",
  em_analise: "sol-st-andamento",
  aguardando_cliente: "sol-st-voce",
  planejada: "sol-st-andamento",
  em_andamento: "sol-st-andamento",
  concluida: "sol-st-feita",
  recusada: "sol-st-fechada",
};
