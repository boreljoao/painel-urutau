"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { Icone } from "@/componentes/Icone";
import { perguntarAcao } from "./acoes";

interface Fala {
  papel: "voce" | "assistente";
  texto: string;
  /** Erro do servidor: aparece na tela, mas não volta para a IA. */
  erro?: boolean;
}

/** **negrito** vira <b>; o resto fica como texto. */
function Linha({ texto }: { texto: string }) {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {partes.map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

/** Parágrafos e listas com "- " do jeito que o assistente escreve. */
function Texto({ texto }: { texto: string }) {
  const blocos: { lista: boolean; linhas: string[] }[] = [];
  for (const bruta of texto.split("\n")) {
    const l = bruta.trimEnd();
    if (!l.trim()) {
      blocos.push({ lista: false, linhas: [] });
      continue;
    }
    const item = /^\s*[-•*]\s+/.test(l);
    const ultimo = blocos[blocos.length - 1];
    if (ultimo && ultimo.lista === item && ultimo.linhas.length) ultimo.linhas.push(item ? l.replace(/^\s*[-•*]\s+/, "") : l);
    else blocos.push({ lista: item, linhas: [item ? l.replace(/^\s*[-•*]\s+/, "") : l] });
  }
  return (
    <>
      {blocos
        .filter((b) => b.linhas.length)
        .map((b, i) =>
          b.lista ? (
            <ul key={i}>
              {b.linhas.map((l, j) => (
                <li key={j}>
                  <Linha texto={l} />
                </li>
              ))}
            </ul>
          ) : (
            <p key={i}>
              {b.linhas.map((l, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  <Linha texto={l} />
                </Fragment>
              ))}
            </p>
          ),
        )}
    </>
  );
}

export function Assistente({ empresaId, nome, sugestoes }: { empresaId: string; nome: string; sugestoes: string[] }) {
  const guardado = `painel-assistente:${empresaId}`;
  const [falas, setFalas] = useState<Fala[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, iniciar] = useTransition();
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  // Só grava depois de ler o que estava guardado (senão a lista vazia do começo apaga a conversa).
  const [lido, setLido] = useState(false);

  // A conversa sobrevive a um recarregar, só neste navegador e só nesta empresa.
  useEffect(() => {
    try {
      const salvo = sessionStorage.getItem(guardado);
      if (salvo) setFalas(JSON.parse(salvo));
    } catch {
      // sem armazenamento: começa do zero
    }
    setLido(true);
  }, [guardado]);
  useEffect(() => {
    if (lido)
      try {
        sessionStorage.setItem(guardado, JSON.stringify(falas));
      } catch {
        // ignora
      }
    const l = lista.current;
    if (l) l.scrollTop = l.scrollHeight;
  }, [falas, pensando, guardado, lido]);

  const perguntar = (t: string) => {
    const pergunta = t.trim();
    if (!pergunta || pensando) return;
    const nova = [...falas, { papel: "voce" as const, texto: pergunta }];
    setFalas(nova);
    setTexto("");
    iniciar(async () => {
      let r: Awaited<ReturnType<typeof perguntarAcao>>;
      try {
        r = await perguntarAcao(empresaId, nova.filter((f) => !f.erro).map(({ papel, texto }) => ({ papel, texto })));
      } catch {
        r = { erro: "Sem conexão com o painel. Tente de novo." };
      }
      setFalas((atual) => [...atual, "erro" in r ? { papel: "assistente", texto: r.erro, erro: true } : { papel: "assistente", texto: r.texto }]);
      campo.current?.focus();
    });
  };

  return (
    <section className="cartao assistente">
      <div ref={lista} className="assistente-falas" aria-live="polite">
        {falas.length === 0 ? (
          <div className="assistente-vazio">
            <span className="assistente-selo" aria-hidden="true">
              <Icone nome="brilho" />
            </span>
            <h2>Olá, {nome}. O que você quer saber?</h2>
            <p className="nota">Ele consulta os números do painel na hora. Não altera nada.</p>
            <div className="assistente-sugestoes">
              {sugestoes.map((s) => (
                <button key={s} type="button" onClick={() => perguntar(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          falas.map((f, i) => (
            <div key={i} className={`assistente-fala ${f.papel === "voce" ? "de-voce" : "do-assistente"}${f.erro ? " erro" : ""}`}>
              {f.papel === "assistente" ? <Texto texto={f.texto} /> : <p>{f.texto}</p>}
            </div>
          ))
        )}
        {pensando && (
          <div className="assistente-fala do-assistente pensando" role="status">
            <span className="oculto">O assistente está consultando os dados</span>
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </div>
        )}
      </div>
      <form
        className="assistente-form"
        onSubmit={(e) => {
          e.preventDefault();
          perguntar(texto);
        }}
      >
        <label htmlFor="pergunta" className="oculto">
          Pergunta
        </label>
        <textarea
          ref={campo}
          id="pergunta"
          rows={1}
          maxLength={6000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              perguntar(texto);
            }
          }}
          placeholder="Pergunte sobre vendas, despesas, clientes, metas…"
        />
        <button className="botao" aria-label="Perguntar" disabled={pensando || !texto.trim()}>
          <Icone nome="enviar" />
        </button>
      </form>
      {falas.length > 0 && (
        <p className="assistente-rodape">
          <button type="button" className="link-editar" disabled={pensando} onClick={() => setFalas([])}>
            Nova conversa
          </button>
        </p>
      )}
    </section>
  );
}
