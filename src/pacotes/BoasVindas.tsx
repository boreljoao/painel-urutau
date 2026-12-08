"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icone, type NomeIcone } from "@/componentes/Icone";
import { AREAS, CriarPainel, type RespostasPainel } from "./CriarPainel";
import { agendaDoPacote } from "./catalogo";
import type { PedidoPainel } from "./acoes";

/** O que o painel faz, na primeira tela. Só o que existe hoje. */
const RECURSOS: { icone: NomeIcone; titulo: string; texto: string }[] = [
  { icone: "financeiro", titulo: "Financeiro e lucro", texto: "Entradas, despesas, contas a pagar e o lucro do mês sem planilha." },
  { icone: "documento", titulo: "Impostos estimados", texto: "MEI, Simples ou Presumido calculados pelo que você vende." },
  { icone: "agenda", titulo: "Agenda e confirmações", texto: "Horários da semana e confirmação pelo WhatsApp com um toque." },
  { icone: "clientes", titulo: "Clientes e cobranças", texto: "Quem comprou, quem sumiu e quem está devendo, com a mensagem pronta." },
  { icone: "instagram", titulo: "Instagram", texto: "Posts e carrosséis agendados a partir das suas fotos." },
  { icone: "receita", titulo: "Relatório do mês", texto: "Uma folha em PDF com os números do mês para guardar ou mandar." },
];

/** O que a pessoa quer resolver primeiro. Cada um muda alguma coisa no painel (a tela inicial) ou aparece na prévia. */
const OBJETIVOS: { id: string; icone: NomeIcone; texto: string; soComAgenda?: boolean }[] = [
  { id: "lucro", icone: "financeiro", texto: "Saber se estou tendo lucro" },
  { id: "agenda", icone: "agenda", texto: "Organizar a agenda e confirmar horários", soComAgenda: true },
  { id: "cobrar", icone: "receita", texto: "Cobrar quem está devendo" },
  { id: "clientes", icone: "clientes", texto: "Chamar clientes de volta e vender mais" },
  { id: "imposto", icone: "documento", texto: "Saber quanto vou pagar de imposto" },
  { id: "instagram", icone: "instagram", texto: "Postar no Instagram com constância" },
];

const ICONE_AREA: Record<string, NomeIcone> = {
  psicologia: "pessoa",
  odontologia: "pessoa",
  saude: "agenda",
  imobiliaria: "predio",
  revenda: "carro",
  loja: "carrinho",
  alimentacao: "caixa",
  servicos: "chave",
  contabilidade: "documento",
  outro: "busca",
};

const PERGUNTAS = ["Nome", "Ramo", "Prioridades", "Cidade e imposto"];
const passar = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.26, ease: [0.23, 1, 0.32, 1] as const },
};

/**
 * Antes de criar o painel: uma tela de apresentação e uma pergunta por vez. No fim, a prévia de
 * sempre (CriarPainel) já preenchida. Nada é gravado antes de a pessoa tocar em "Ativar".
 */
export function BoasVindas({ urlExemplo }: { urlExemplo: string }) {
  const [etapa, setEtapa] = useState(0);
  const [nome, setNome] = useState("");
  const [area, setArea] = useState("");
  const [descricao, setDescricao] = useState("");
  const [objetivos, setObjetivos] = useState<string[]>([]);
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [regime, setRegime] = useState<PedidoPainel["regime"]>("nao_sei");
  const [erro, setErro] = useState<string>();

  const escolhida = AREAS.find((a) => a.id === area);
  const temAgenda = escolhida ? (escolhida.perfil ? !!agendaDoPacote(escolhida.perfil) : true) : false;
  const objetivosDaArea = OBJETIVOS.filter((o) => !o.soComAgenda || temAgenda);

  const avancar = () => {
    setErro(undefined);
    if (etapa === 1 && nome.trim().length < 2) return setErro("Escreva o nome da empresa.");
    if (etapa === 2 && !area) return setErro("Escolha o ramo.");
    if (etapa === 2 && area === "outro" && descricao.trim().length < 10) return setErro("Conte em uma frase o que a empresa faz.");
    setEtapa((e) => e + 1);
  };
  const voltar = () => {
    setErro(undefined);
    setEtapa((e) => Math.max(0, e - 1));
  };

  if (etapa === 5) {
    const marcados = objetivosDaArea.filter((o) => objetivos.includes(o.id));
    const respostas: RespostasPainel = {
      nome: nome.trim(),
      area,
      descricao: descricao.trim(),
      primeiro: objetivos.includes("agenda") && temAgenda ? "agenda" : "inicio",
      regime,
      cidade: cidade.trim(),
      uf: uf.trim(),
      objetivos: marcados.map((o) => o.texto),
    };
    return (
      <>
        <button type="button" className="link bv-voltar-previa" onClick={voltar}>
          <Icone nome="voltar" /> Voltar às perguntas
        </button>
        <CriarPainel inicial={respostas} />
      </>
    );
  }

  if (etapa === 0)
    return (
      <section className="bv" aria-labelledby="bv-titulo">
        <motion.div className="bv-abertura" {...passar}>
          <span className="pilula">Painel Urutau</span>
          <h1 id="bv-titulo">O seu negócio inteiro em um painel</h1>
          <p>Em um minuto a gente monta o painel do jeito que a sua empresa trabalha. Você revisa antes de ativar e muda o que quiser depois.</p>
        </motion.div>
        <ul className="bv-recursos">
          {RECURSOS.map((r, i) => (
            <motion.li key={r.titulo} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 * i, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
              <span className="bv-recurso-ic">
                <Icone nome={r.icone} />
              </span>
              <strong>{r.titulo}</strong>
              <span>{r.texto}</span>
            </motion.li>
          ))}
        </ul>
        <div className="bv-acoes">
          <button type="button" className="botao bv-comecar" onClick={() => setEtapa(1)}>
            Começar
          </button>
          <a className="botao-claro" href={urlExemplo}>
            Ver um painel de exemplo
          </a>
        </div>
        <p className="nota">São 4 perguntas rápidas. Nada é criado antes de você revisar.</p>
      </section>
    );

  return (
    <section className="bv bv-pergunta">
      <ol className="bv-progresso" aria-label="Perguntas">
        {PERGUNTAS.map((p, i) => (
          <li key={p} className={i + 1 === etapa ? "agora" : i + 1 < etapa ? "feito" : ""} aria-current={i + 1 === etapa ? "step" : undefined}>
            <span>{p}</span>
          </li>
        ))}
      </ol>

      <form
        className="cartao bv-cartao"
        onSubmit={(e) => {
          e.preventDefault();
          avancar();
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div key={etapa} className="bv-corpo" {...passar}>
            {etapa === 1 && (
              <>
                <h2>Como se chama a sua empresa?</h2>
                <p className="nota">O nome que aparece no painel e no relatório. Pode mudar depois.</p>
                <input className="bv-grande" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Doces da Clara" maxLength={120} autoFocus aria-label="Nome da empresa" />
              </>
            )}

            {etapa === 2 && (
              <>
                <h2>{nome.trim() ? `Qual é o ramo de ${nome.trim()}?` : "Qual é o ramo da sua empresa?"}</h2>
                <p className="nota">Cada ramo vem com as telas certas: agenda para quem atende, estoque para quem vende, funil para imobiliária.</p>
                <div className="bv-opcoes" role="radiogroup" aria-label="Ramo">
                  {AREAS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={area === a.id}
                      className={area === a.id ? "ativo" : ""}
                      onClick={() => {
                        setArea(a.id);
                        setObjetivos((o) => o.filter((x) => x !== "agenda"));
                      }}
                    >
                      <Icone nome={ICONE_AREA[a.id] ?? "inicio"} />
                      <span>{a.nome}</span>
                    </button>
                  ))}
                </div>
                {area === "outro" && (
                  <label className="campo">
                    <span>Conte em uma frase o que a empresa faz</span>
                    <textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={600} autoFocus placeholder="Ex.: estúdio de pilates com aulas em grupo e planos mensais." />
                  </label>
                )}
              </>
            )}

            {etapa === 3 && (
              <>
                <h2>O que você quer resolver primeiro?</h2>
                <p className="nota">Pode marcar mais de um. Isso decide a tela que abre primeiro e entra no resumo.</p>
                <div className="bv-opcoes" role="group" aria-label="Prioridades">
                  {objetivosDaArea.map((o) => {
                    const marcado = objetivos.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={marcado}
                        className={marcado ? "ativo" : ""}
                        onClick={() => setObjetivos((l) => (marcado ? l.filter((x) => x !== o.id) : [...l, o.id]))}
                      >
                        <Icone nome={marcado ? "check" : o.icone} />
                        <span>{o.texto}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {etapa === 4 && (
              <>
                <h2>Onde fica e como paga imposto?</h2>
                <p className="nota">Serve para estimar o imposto do mês. Se não souber, pode pular: começa no Simples e você troca depois.</p>
                <div className="cp-linha">
                  <label className="campo">
                    <span>Cidade</span>
                    <input value={cidade} onChange={(e) => setCidade(e.target.value)} maxLength={80} autoFocus />
                  </label>
                  <label className="campo cp-uf">
                    <span>UF</span>
                    <input value={uf} onChange={(e) => setUf(e.target.value.toUpperCase())} maxLength={2} placeholder="RJ" />
                  </label>
                </div>
                <div className="bv-opcoes bv-opcoes-curtas" role="radiogroup" aria-label="Como a empresa paga imposto">
                  {(
                    [
                      ["mei", "MEI"],
                      ["simples", "Simples Nacional"],
                      ["presumido", "Lucro Presumido"],
                      ["nao_sei", "Não sei"],
                    ] as const
                  ).map(([v, n]) => (
                    <button key={v} type="button" role="radio" aria-checked={regime === v} className={regime === v ? "ativo" : ""} onClick={() => setRegime(v)}>
                      <span>{n}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {erro && (
          <p role="alert" className="ig-erro">
            {erro}
          </p>
        )}
        <div className="bv-navegar">
          <button type="button" className="botao-claro" onClick={voltar}>
            Voltar
          </button>
          {etapa === 4 && (
            <button type="button" className="link" onClick={() => setEtapa(5)}>
              Pular
            </button>
          )}
          <button className="botao">{etapa === 4 ? "Ver a prévia do painel" : "Continuar"}</button>
        </div>
      </form>
    </section>
  );
}
