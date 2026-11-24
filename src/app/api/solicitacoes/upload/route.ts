import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { MAX_TAMANHO_ANEXO, TIPOS_ANEXO, pastaDeAnexos } from "@/lib/solicitacoes";
import { exigirAcesso } from "@/servidor/acesso";
import { bloqueioDaDemo, freio } from "@/servidor/freio";

/**
 * Anexos das solicitações: o navegador manda direto para o Vercel Blob (arquivo grande não passa
 * pelo servidor). Aqui só se confere quem pode (membro da empresa) e para onde vai (a pasta dela).
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const resposta = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, payload) => {
        const { empresaId } = JSON.parse(payload ?? "{}") as { empresaId?: string };
        if (!empresaId) throw new Error("Empresa não informada.");
        const ctx = await exigirAcesso(empresaId);
        if (ctx.comoAdmin) throw new Error("A equipe Urutau responde pela Central.");
        const demo = bloqueioDaDemo(ctx.usuario);
        if (demo) throw new Error(demo);
        if (!pathname.startsWith(pastaDeAnexos(empresaId)) || pathname.includes("..")) throw new Error("Destino do arquivo inválido.");
        if (!(await freio(`upload-solicitacao:${empresaId}`, 60, 24 * 60 * 60))) throw new Error("A empresa chegou ao limite de arquivos enviados hoje.");
        return { allowedContentTypes: TIPOS_ANEXO, maximumSizeInBytes: MAX_TAMANHO_ANEXO, addRandomSuffix: true };
      },
    });
    return NextResponse.json(resposta);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Falha no envio." }, { status: 400 });
  }
}
