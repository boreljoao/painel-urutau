"use server";

import { ErroAtendimento } from "@/lib/servidor/atendimento";
import { exigirPermissao } from "@/servidor/acesso";
import { type Fala, historicoValido, perguntarAoAssistente } from "@/servidor/assistente";
import { bloqueioDaDemo, freio } from "@/servidor/freio";

/**
 * Pergunta ao assistente. A conversa vem da tela (não fica no banco). Só quem vê os números da
 * empresa (dono e contador) usa, e as consultas são sempre da empresa de quem está logado.
 */
export async function perguntarAcao(empresaId: string, historico: Fala[]): Promise<{ texto: string } | { erro: string }> {
  const ctx = await exigirPermissao(empresaId, "ver_painel");
  const demo = bloqueioDaDemo(ctx.usuario);
  if (demo) return { erro: demo };
  const p = historicoValido.safeParse(historico);
  if (!p.success) return { erro: "Conversa inválida ou longa demais. Comece uma nova." };
  // Cada pergunta custa: freio por pessoa (rajada) e por empresa (dia).
  if (!(await freio(`assistente:usuario:${ctx.usuario.id}`, 20, 10 * 60))) return { erro: "Muitas perguntas seguidas. Espere alguns minutos." };
  if (!(await freio(`assistente:empresa:${empresaId}`, 150, 24 * 60 * 60))) return { erro: "A empresa chegou ao limite de perguntas de hoje. Amanhã libera de novo." };
  try {
    const r = await perguntarAoAssistente(ctx, p.data.slice(-20));
    return { texto: r.texto };
  } catch (e) {
    console.error("[assistente]", e);
    return { erro: e instanceof ErroAtendimento ? e.message : "O assistente não respondeu. Tente de novo." };
  }
}
