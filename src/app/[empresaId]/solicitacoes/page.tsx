import Link from "next/link";
import { obterDb } from "@/db";
import { listarDaEmpresa } from "@/lib/servidor/solicitacoes";
import { NOME_STATUS, NOME_TIPO, TIPOS_SOLICITACAO, estaAberta } from "@/lib/solicitacoes";
import { exigirAcesso } from "@/servidor/acesso";
import { bloqueioDaDemo } from "@/servidor/freio";
import { criarSolicitacaoAcao } from "@/pacotes/solicitacoes-acoes";
import { FormNovaSolicitacao } from "@/pacotes/solicitacoes-forms";
import { COR_STATUS_SOLICITACAO } from "@/pacotes/solicitacoes-cores";
import { Icone } from "@/componentes/Icone";
import { haQuanto } from "@/componentes/formato";

export const metadata = { title: "Solicitações" };
export const dynamic = "force-dynamic";


/** Pedidos à equipe Urutau: nova aba, funcionalidade, melhoria, serviço, atendimento ou problema. */
export default async function Solicitacoes({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ nova?: string; tipo?: string }> }) {
  const { empresaId } = await params;
  const sp = await searchParams;
  const ctx = await exigirAcesso(empresaId);
  const lista = await listarDaEmpresa(obterDb(), empresaId);
  const base = `/${empresaId}/solicitacoes`;
  const abertas = lista.filter((s) => estaAberta(s.status));
  const fechadas = lista.filter((s) => !estaAberta(s.status));
  const abrirForm = sp.nova === "1" || lista.length === 0;
  const desligado = ctx.comoAdmin ? "Você está vendo como equipe Urutau: os pedidos são respondidos pela Central." : bloqueioDaDemo(ctx.usuario) ?? undefined;
  const whatsapp = `https://wa.me/5521993689481?text=${encodeURIComponent(`Oi! Preciso de ajuda com o painel da ${ctx.empresa.nome}.`)}`;

  const Linha = ({ s }: { s: (typeof lista)[number] }) => (
    <li>
      <Link href={`${base}/${s.id}`} className="sol-linha">
        <span className="sol-num">#{s.numero}</span>
        <span className="sol-titulo">
          <strong>
            {s.naoLidas > 0 && <span className="sol-ponto" aria-label="Resposta nova" />}
            {s.titulo}
          </strong>
          <small>
            {NOME_TIPO[s.tipo]} · {s.naoLidas > 0 ? `${s.naoLidas} ${s.naoLidas === 1 ? "resposta nova" : "respostas novas"} · ` : ""}
            {haQuanto(s.ultimaAtividadeEm)}
          </small>
        </span>
        <span className={`pilula ${COR_STATUS_SOLICITACAO[s.status]}`}>{NOME_STATUS[s.status]}</span>
        <Icone nome="seta" />
      </Link>
    </li>
  );

  return (
    <div className="locacoes solicitacoes">
      <header className="agenda2-topo">
        <div>
          <h1>Solicitações</h1>
          <p>Peça uma aba nova, uma melhoria, um serviço ou ajuda. A equipe Urutau responde aqui mesmo.</p>
        </div>
        <div className="topo-acoes">
          {!abrirForm && !sp.tipo && (
            <Link className="botao" href={`${base}?nova=1`}>
              + Nova solicitação
            </Link>
          )}
        </div>
      </header>

      {(abrirForm || sp.tipo) && (
        <section className="cartao sol-nova" aria-labelledby="t-nova">
          <header className="cartao-topo">
            <h2 id="t-nova">Nova solicitação</h2>
            {lista.length > 0 && (
              <Link className="link" href={base}>
                Cancelar
              </Link>
            )}
          </header>
          <FormNovaSolicitacao
            empresaId={empresaId}
            acao={criarSolicitacaoAcao.bind(null, empresaId)}
            tipoInicial={TIPOS_SOLICITACAO.some((t) => t.id === sp.tipo) ? sp.tipo : undefined}
            desligado={desligado}
          />
        </section>
      )}

      <section className="cartao">
        <header className="cartao-topo">
          <h2>Em aberto</h2>
        </header>
        {abertas.length ? <ul className="sol-lista">{abertas.map((s) => <Linha key={s.id} s={s} />)}</ul> : <p className="vazio">Nenhum pedido em aberto.</p>}
      </section>

      {fechadas.length > 0 && (
        <section className="cartao">
          <header className="cartao-topo">
            <h2>Concluídas e encerradas</h2>
          </header>
          <ul className="sol-lista">
            {fechadas.map((s) => (
              <Linha key={s.id} s={s} />
            ))}
          </ul>
        </section>
      )}

      <p className="nota sol-whatsapp">
        Urgente? <a className="link" href={whatsapp} target="_blank" rel="noreferrer">Fale com a equipe pelo WhatsApp</a>. Para não se perder, o pedido fica melhor registrado aqui.
      </p>
    </div>
  );
}
