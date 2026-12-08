"use client";

import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import type { EstadoForm } from "@/lib/estado-form";
import { type AnexoEnviado, MAX_ANEXOS, MAX_TAMANHO_ANEXO, TIPOS_ANEXO, TIPOS_SOLICITACAO, formatarTamanho, nomeDeArquivoSeguro, pastaDeAnexos } from "@/lib/solicitacoes";
import { Icone } from "@/componentes/Icone";

type Acao = (e: EstadoForm, fd: FormData) => Promise<EstadoForm>;

/** Escolhe arquivos e manda direto para o Blob; devolve a lista pronta para o formulário. */
function Anexador({ empresaId, anexos, setAnexos, desligado }: { empresaId: string; anexos: AnexoEnviado[]; setAnexos: (f: (a: AnexoEnviado[]) => AnexoEnviado[]) => void; desligado?: boolean }) {
  const [subindo, setSubindo] = useState<{ nome: string; pct: number }[]>([]);
  const [erro, setErro] = useState<string>();
  const input = useRef<HTMLInputElement>(null);

  async function escolher(arquivos: FileList | null) {
    setErro(undefined);
    const lista = [...(arquivos ?? [])];
    if (anexos.length + lista.length > MAX_ANEXOS) return setErro(`No máximo ${MAX_ANEXOS} arquivos.`);
    for (const f of lista) {
      if (f.size > MAX_TAMANHO_ANEXO) return setErro(`"${f.name}" passa de ${formatarTamanho(MAX_TAMANHO_ANEXO)}.`);
      if (!TIPOS_ANEXO.includes(f.type)) return setErro(`"${f.name}": envie imagem, PDF, vídeo, planilha, documento ou texto.`);
    }
    setSubindo(lista.map((f) => ({ nome: f.name, pct: 0 })));
    try {
      for (const f of lista) {
        const r = await upload(`${pastaDeAnexos(empresaId)}${nomeDeArquivoSeguro(f.name).replace(/\s+/g, "-")}`, f, {
          access: "public",
          handleUploadUrl: "/api/solicitacoes/upload",
          clientPayload: JSON.stringify({ empresaId }),
          multipart: f.size > 8 * 1048576,
          onUploadProgress: ({ percentage }) => setSubindo((s) => s.map((x) => (x.nome === f.name ? { ...x, pct: percentage } : x))),
        });
        setAnexos((a) => [...a, { url: r.url, caminho: r.pathname, nome: f.name, tipo: f.type, tamanho: f.size }]);
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para enviar o arquivo.");
    } finally {
      setSubindo([]);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="sol-anexos">
      <input type="hidden" name="anexos" value={JSON.stringify(anexos)} />
      {anexos.length > 0 && (
        <ul>
          {anexos.map((a) => (
            <li key={a.caminho}>
              <Icone nome="documento" />
              <span>{a.nome}</span>
              <small>{formatarTamanho(a.tamanho)}</small>
              <button type="button" className="botao-pequeno botao-pequeno-apagado" onClick={() => setAnexos((l) => l.filter((x) => x.caminho !== a.caminho))} aria-label={`Tirar ${a.nome}`}>
                Tirar
              </button>
            </li>
          ))}
        </ul>
      )}
      {subindo.map((s) => (
        <p key={s.nome} className="nota">
          Enviando {s.nome}… {Math.round(s.pct)}%
        </p>
      ))}
      <label className={`botao-claro sol-anexar ${desligado || subindo.length || anexos.length >= MAX_ANEXOS ? "desligado" : ""}`}>
        <Icone nome="enviar" /> Anexar arquivo
        <input
          ref={input}
          type="file"
          multiple
          accept={TIPOS_ANEXO.join(",")}
          disabled={desligado || subindo.length > 0 || anexos.length >= MAX_ANEXOS}
          onChange={(e) => escolher(e.target.files)}
          className="oculto"
        />
      </label>
      <small className="nota">Até {MAX_ANEXOS} arquivos de {formatarTamanho(MAX_TAMANHO_ANEXO)}: prints, PDF, planilha, documento ou vídeo curto.</small>
      {erro && (
        <p className="erro-pequeno" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

export function FormNovaSolicitacao({ empresaId, acao, tipoInicial, desligado }: { empresaId: string; acao: Acao; tipoInicial?: string; desligado?: string }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [anexos, setAnexos] = useState<AnexoEnviado[]>([]);
  const v = estado.valores ?? {};
  const erro = (c: string) =>
    estado.erros?.[c] ? (
      <span className="erro-pequeno" role="alert">
        {estado.erros[c]}
      </span>
    ) : null;
  return (
    <form action={enviar} className="sol-form">
      <fieldset className="sol-tipos">
        <legend>O que você precisa?</legend>
        {TIPOS_SOLICITACAO.map((t) => (
          <label key={t.id} className="sol-tipo">
            <input type="radio" name="tipo" value={t.id} defaultChecked={(v.tipo ?? tipoInicial) === t.id} required />
            <span>
              <strong>{t.nome}</strong>
              <small>{t.desc}</small>
            </span>
          </label>
        ))}
        {erro("tipo")}
      </fieldset>
      <label className="sol-campo">
        Título
        <input name="titulo" required maxLength={120} defaultValue={v.titulo} placeholder="Ex.: Aba para acompanhar as encomendas" />
        {erro("titulo")}
      </label>
      <label className="sol-campo">
        Conte com detalhes
        <textarea name="descricao" required maxLength={5000} rows={6} defaultValue={v.descricao} placeholder="O que você quer ver ou fazer, como faz hoje e por que ajudaria. Se for um erro: onde aconteceu e o que apareceu na tela." />
        {erro("descricao")}
      </label>
      <Anexador empresaId={empresaId} anexos={anexos} setAnexos={setAnexos} desligado={!!desligado} />
      {erro("anexos")}
      {erro("_")}
      {desligado && <p className="nota aviso-demo">{desligado}</p>}
      <p className="nota">Pedidos de nova aba ou funcionalidade vão para a equipe Urutau avaliar. Nada muda no seu painel até a equipe fazer e avisar aqui.</p>
      <button className="botao" disabled={pendente || !!desligado}>
        {pendente ? "Enviando…" : "Enviar solicitação"}
      </button>
    </form>
  );
}

export function FormRespostaCliente({ empresaId, acao, esperandoVoce }: { empresaId: string; acao: Acao; esperandoVoce: boolean }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [anexos, setAnexos] = useState<AnexoEnviado[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!estado.ok) return;
    form.current?.reset();
    setAnexos([]);
    router.refresh();
  }, [estado, router]);
  const erro = estado.erros?.texto ?? estado.erros?.anexos ?? estado.erros?._;
  return (
    <form ref={form} action={enviar} className={`sol-responder ${esperandoVoce ? "esperando" : ""}`}>
      <label className="sol-campo">
        {esperandoVoce ? "A equipe está esperando sua resposta" : "Escrever para a equipe"}
        <textarea name="texto" required maxLength={5000} rows={3} defaultValue={estado.ok ? "" : estado.valores?.texto} />
      </label>
      <Anexador empresaId={empresaId} anexos={anexos} setAnexos={setAnexos} />
      {erro && (
        <p className="erro-pequeno" role="alert">
          {erro}
        </p>
      )}
      {estado.ok && <p className="nota">{estado.ok}</p>}
      <button className="botao" disabled={pendente}>
        {pendente ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}
