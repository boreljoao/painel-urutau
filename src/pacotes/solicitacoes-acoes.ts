"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obterDb } from "@/db";
import type { EstadoForm } from "@/lib/estado-form";
import { registrarAuditoria } from "@/lib/servidor/auditoria";
import { ErroSolicitacao, criarSolicitacao, responderComoCliente } from "@/lib/servidor/solicitacoes";
import { esquemaMensagem, esquemaNovaSolicitacao, validarAnexos } from "@/lib/solicitacoes";
import { errosPorCampo, formParaObjeto } from "@/lib/validacao";
import { exigirAcesso } from "@/servidor/acesso";
import { bloqueioDaDemo, freio } from "@/servidor/freio";

/**
 * O cliente pede e conversa com a equipe Urutau. Qualquer membro da empresa pode.
 * Pedido de aba ou funcionalidade só cria o pedido: nada no sistema muda sozinho.
 */

async function contexto(empresaId: string): Promise<{ ctx: Awaited<ReturnType<typeof exigirAcesso>>; erro: string | null }> {
  const ctx = await exigirAcesso(empresaId);
  if (ctx.comoAdmin) return { ctx, erro: "A equipe Urutau responde pela Central (Solicitações)." };
  return { ctx, erro: bloqueioDaDemo(ctx.usuario) };
}

const lerAnexos = (empresaId: string, bruto: string | undefined) => {
  let lista: unknown = [];
  try {
    lista = bruto ? JSON.parse(bruto) : [];
  } catch {
    return { erro: "Anexo inválido." };
  }
  return validarAnexos(empresaId, lista);
};

export async function criarSolicitacaoAcao(empresaId: string, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const valores = formParaObjeto(fd);
  const c = await contexto(empresaId);
  if (c.erro) return { erros: { _: c.erro }, valores };
  const r = esquemaNovaSolicitacao.safeParse(valores);
  if (!r.success) return { erros: errosPorCampo(r.error), valores };
  const anexos = lerAnexos(empresaId, valores.anexos);
  if ("erro" in anexos) return { erros: { anexos: anexos.erro }, valores };
  if (!(await freio(`solicitacao:${empresaId}`, 30, 24 * 60 * 60))) return { erros: { _: "Muitos pedidos hoje. Tente amanhã ou fale com a equipe pelo WhatsApp." }, valores };
  const db = obterDb();
  const s = await criarSolicitacao(db, { empresaId, usuarioId: c.ctx.usuario.id, ...r.data, anexos: anexos.anexos });
  await registrarAuditoria(db, { empresaId, usuarioId: c.ctx.usuario.id, ator: "usuario", acao: "solicitacao.criar", entidade: "solicitacao", entidadeId: s.id, dados: { tipo: r.data.tipo } });
  revalidatePath(`/${empresaId}/solicitacoes`);
  redirect(`/${empresaId}/solicitacoes/${s.id}?criada=1`);
}

export async function responderSolicitacaoAcao(empresaId: string, id: string, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const valores = formParaObjeto(fd);
  const c = await contexto(empresaId);
  if (c.erro) return { erros: { _: c.erro }, valores };
  const r = esquemaMensagem.safeParse(valores);
  if (!r.success) return { erros: errosPorCampo(r.error), valores };
  const anexos = lerAnexos(empresaId, valores.anexos);
  if ("erro" in anexos) return { erros: { anexos: anexos.erro }, valores };
  if (!(await freio(`solicitacao-msg:${empresaId}`, 200, 24 * 60 * 60))) return { erros: { _: "Muitas mensagens hoje. Tente mais tarde." }, valores };
  try {
    await responderComoCliente(obterDb(), { empresaId, id, usuarioId: c.ctx.usuario.id, texto: r.data.texto, anexos: anexos.anexos });
  } catch (e) {
    return { erros: { _: e instanceof ErroSolicitacao ? e.message : "Não deu para enviar. Tente de novo." }, valores };
  }
  revalidatePath(`/${empresaId}/solicitacoes/${id}`);
  return { ok: "Enviado. A equipe Urutau vê na hora." };
}
