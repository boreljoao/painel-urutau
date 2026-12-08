"use client";

/** Cadastrar ou editar um vendedor: nome, login, comissão e meta do mês. Guiada pelo endereço (?novo=1 ou ?editar=<id>). */
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { EstadoForm } from "@/lib/estado-form";
import { Campo2 as Campo, useSalvar } from "@/componentes/lancar";

type AcaoForm = (estado: EstadoForm, fd: FormData) => Promise<EstadoForm>;

export function JanelaVendedor(o: {
  titulo: string;
  responsavel: string;
  salvar: AcaoForm;
  inicial: Record<string, string>;
  edicao: boolean;
  logins: { id: string; nome: string }[];
  fechar: string;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const j = janela.current;
    if (j && !j.open) j.showModal();
  }, []);
  const { erros, v, enviar, pendente, versao } = useSalvar(o.salvar, () => janela.current?.close(), o.inicial);
  return (
    <dialog ref={janela} className="janela" aria-labelledby="vendedor-titulo" onClose={() => router.replace(o.fechar, { scroll: false })} onClick={(e) => e.target === janela.current && janela.current.close()}>
      <header className="janela-topo">
        <h2 id="vendedor-titulo">{o.titulo}</h2>
        <button type="button" className="fechar" aria-label="Fechar" onClick={() => janela.current?.close()}>
          ×
        </button>
      </header>
      <form key={versao} action={enviar} className="form-lancar">
        <Campo rotulo="Nome" erro={erros.nome} largo>
          <input name="nome" defaultValue={v.nome} maxLength={80} required autoFocus autoComplete="off" />
        </Campo>
        <Campo rotulo="Comissão (%)" erro={erros.comissao}>
          <input name="comissao" inputMode="decimal" defaultValue={v.comissao} placeholder="Ex.: 3" />
        </Campo>
        <Campo rotulo="Meta do mês (R$)" erro={erros.meta}>
          <input name="meta" inputMode="decimal" defaultValue={v.meta} placeholder="Ex.: 30.000" />
        </Campo>
        <Campo rotulo="Login no painel (opcional)" erro={erros.usuarioId} largo>
          <select name="usuarioId" defaultValue={v.usuarioId ?? ""}>
            <option value="">Não entra no painel</option>
            {o.logins.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </select>
        </Campo>
        <p className="nota largo">Com login, o {o.responsavel.toLowerCase()} vê só os próprios números, as próprias vendas e os próprios negócios do funil.</p>
        {o.edicao && (
          <label className="campo-check largo">
            <input type="checkbox" name="ativo" defaultChecked={v.ativo !== "off"} /> Ainda está na equipe
          </label>
        )}
        {erros._ && (
          <p className="erro-pequeno largo" role="alert">
            {erros._}
          </p>
        )}
        <button className="botao largo" disabled={pendente}>
          {pendente ? "Salvando…" : o.edicao ? "Salvar alterações" : "Cadastrar"}
        </button>
      </form>
    </dialog>
  );
}
