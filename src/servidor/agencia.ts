import "server-only";
import { notFound } from "next/navigation";
import { obterDb } from "@/db";
import { ehEmpresaDaUrutau } from "@/lib/servidor/agencia";
import { exigirAcesso } from "./acesso";

/**
 * Telas da agência (números da Central da Urutau). Três travas por cima do acesso normal:
 * - a empresa tem de ser do ramo agência;
 * - só a empresa ligada em parametros_central.empresa_urutau_id lê a Central (`ligada`);
 * - quem entra como equipe Urutau sem ser membro (comoAdmin) só vê se for sócio:
 *   na Central, a equipe não vê a receita da empresa, e aqui também não.
 * O papel precisa de ver_painel (dono e contador; colaborador não vê margem nem receita).
 */
export async function exigirAgencia(empresaId: string) {
  const ctx = await exigirAcesso(empresaId, "ver_painel");
  if (ctx.empresa.perfil !== "agencia") notFound();
  if (ctx.comoAdmin && !ctx.usuario.socio) notFound();
  const ligada = await ehEmpresaDaUrutau(obterDb(), empresaId);
  return { ...ctx, ligada };
}
