"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterDb } from "@/db";
import { lerPercentual, lerReais } from "@/lib/dinheiro";
import type { EstadoForm } from "@/lib/estado-form";
import { ErroVendedor, salvarVendedor } from "@/lib/servidor/vendedores";
import { exigirPermissao } from "@/servidor/acesso";

/** Cadastro e edição de vendedor (comissão, meta, login). Só quem gerencia a empresa. */
export async function salvarVendedorAcao(empresaId: string, id: string | null, _: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await exigirPermissao(empresaId, "gerenciar");
  const texto = (k: string, max = 80) => String(fd.get(k) ?? "").trim().slice(0, max);
  const valores = Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));
  const erros: Record<string, string> = {};
  const nome = texto("nome");
  if (nome.length < 2) erros.nome = "Informe o nome.";
  const usuarioId = texto("usuarioId") || null;
  if (usuarioId && !z.uuid().safeParse(usuarioId).success) erros.usuarioId = "Login inválido.";
  const comissaoPcm = texto("comissao") ? lerPercentual(texto("comissao")) : 0;
  if (comissaoPcm == null || comissaoPcm < 0 || comissaoPcm > 100_000) erros.comissao = "Porcentagem inválida. Exemplo: 3 ou 2,5";
  const meta = texto("meta") ? lerReais(texto("meta")) : null;
  if (meta === null && texto("meta")) erros.meta = "Valor inválido. Exemplo: 30.000";
  else if (meta != null && meta <= 0) erros.meta = "A meta precisa ser maior que zero (ou deixe em branco).";
  if (Object.keys(erros).length) return { erros, valores };
  try {
    await salvarVendedor(obterDb(), empresaId, ctx.usuario.id, id, {
      nome,
      usuarioId,
      comissaoPcm: comissaoPcm!,
      metaMesCentavos: meta,
      ativo: id ? fd.get("ativo") === "on" : true,
    });
  } catch (e) {
    return { erros: { _: e instanceof ErroVendedor ? e.message : "Não foi possível salvar. Tente de novo." }, valores };
  }
  revalidatePath(`/${empresaId}`, "layout");
  return { ok: id ? "Vendedor atualizado." : "Vendedor cadastrado.", valores };
}
