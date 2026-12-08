import { obterDb } from "@/db";
import { obterAnexo, respostaDoAnexo } from "@/lib/servidor/solicitacoes";
import { exigirAcesso } from "@/servidor/acesso";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;
const naoEncontrado = () => new Response("Não encontrado.", { status: 404 });

/** Arquivo de uma solicitação: só para quem é da empresa, e nunca anexo de nota interna da equipe. */
export async function GET(_: Request, { params }: { params: Promise<{ empresaId: string; anexoId: string }> }) {
  const { empresaId, anexoId } = await params;
  if (!UUID.test(anexoId)) return naoEncontrado();
  await exigirAcesso(empresaId);
  const a = await obterAnexo(obterDb(), anexoId);
  if (!a || a.empresaId !== empresaId || a.interna) return naoEncontrado();
  return respostaDoAnexo(a);
}
