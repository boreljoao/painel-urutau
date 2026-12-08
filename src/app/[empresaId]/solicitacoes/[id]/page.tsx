import Link from "next/link";
import { notFound } from "next/navigation";
import { obterDb } from "@/db";
import { marcarVistaPeloCliente, obterParaCliente } from "@/lib/servidor/solicitacoes";
import { NOME_STATUS, NOME_TIPO, estaAberta, formatarTamanho } from "@/lib/solicitacoes";
import { exigirAcesso } from "@/servidor/acesso";
import { responderSolicitacaoAcao } from "@/pacotes/solicitacoes-acoes";
import { COR_STATUS_SOLICITACAO } from "@/pacotes/solicitacoes-cores";
import { FormRespostaCliente } from "@/pacotes/solicitacoes-forms";
import { Icone } from "@/componentes/Icone";
import { haQuanto } from "@/componentes/formato";

export const metadata = { title: "Solicitação" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

/** Um pedido: o que foi pedido, a conversa com a equipe Urutau, o andamento e os arquivos. */
export default async function Solicitacao({ params, searchParams }: { params: Promise<{ empresaId: string; id: string }>; searchParams: Promise<{ criada?: string }> }) {
  const { empresaId, id } = await params;
  const { criada } = await searchParams;
  const ctx = await exigirAcesso(empresaId);
  if (!UUID.test(id)) notFound();
  const db = obterDb();
  const s = await obterParaCliente(db, empresaId, id);
  if (!s) notFound();
  // Quem é da equipe e só está olhando não conta como "cliente leu".
  if (!ctx.comoAdmin) await marcarVistaPeloCliente(db, empresaId, id);
  const base = `/${empresaId}/solicitacoes`;
  const anexosDe = (mensagemId: string | null) => s.anexos.filter((a) => a.mensagemId === mensagemId);
  const Anexos = ({ lista }: { lista: typeof s.anexos }) =>
    lista.length ? (
      <ul className="sol-arquivos">
        {lista.map((a) => (
          <li key={a.id}>
            <a href={`${base}/anexo/${a.id}`} target="_blank" rel="noreferrer">
              <Icone nome="documento" /> {a.nome} <small>{formatarTamanho(a.tamanho)}</small>
            </a>
          </li>
        ))}
      </ul>
    ) : null;
  const novas = (d: Date) => d > s.vistaPeloClienteEm;

  return (
    <div className="locacoes solicitacoes">
      <header className="agenda2-topo">
        <div>
          <p className="nota">
            <Link className="link" href={base}>
              Solicitações
            </Link>{" "}
            · #{s.numero} · {NOME_TIPO[s.tipo]}
          </p>
          <h1>{s.titulo}</h1>
        </div>
        <span className={`pilula ${COR_STATUS_SOLICITACAO[s.status]}`}>{NOME_STATUS[s.status]}</span>
      </header>

      {criada && (
        <p className="cartao sol-aviso" role="status">
          <Icone nome="check" /> Pedido #{s.numero} enviado. A equipe Urutau já recebeu e responde aqui; o número ao lado de Solicitações, no menu, avisa quando chegar resposta.
        </p>
      )}
      {(s.tipo === "aba" || s.tipo === "funcionalidade") && (
        <p className="nota sol-explica">Este é um pedido para a equipe avaliar. Nada muda no seu painel até a equipe fazer e avisar aqui.</p>
      )}

      <section className="cartao sol-pedido">
        <p className="nota">
          {s.autorNome ?? "Você"} · {haQuanto(s.criadoEm)}
        </p>
        <p className="sol-texto">{s.descricao}</p>
        <Anexos lista={anexosDe(null)} />
      </section>

      <ol className="sol-conversa" aria-label="Conversa">
        {s.mensagens.map((m) =>
          m.autor === "sistema" ? (
            <li key={m.id} className={`sol-sistema ${novas(m.criadoEm) ? "nova" : ""}`}>
              {m.texto.replace(/Esperando o cliente/g, "Esperando sua resposta")} · {haQuanto(m.criadoEm)}
            </li>
          ) : (
            <li key={m.id} className={`sol-msg ${m.autor === "equipe" ? "da-equipe" : "do-cliente"} ${novas(m.criadoEm) && m.autor === "equipe" ? "nova" : ""}`}>
              <p className="nota">
                {m.autor === "equipe" ? `${m.autorNome?.split(" ")[0] ?? "Equipe"} · Urutau` : (m.autorNome ?? "Você")} · {haQuanto(m.criadoEm)}
              </p>
              <p className="sol-texto">{m.texto}</p>
              <Anexos lista={anexosDe(m.id)} />
            </li>
          ),
        )}
      </ol>

      {ctx.comoAdmin ? (
        <p className="nota aviso-demo">Você está vendo como equipe Urutau. Responda pela Central → Solicitações.</p>
      ) : (
        <section className="cartao">
          {!estaAberta(s.status) && <p className="nota">Este pedido está {NOME_STATUS[s.status].toLowerCase()}. Se escrever de novo, ele volta para análise.</p>}
          <FormRespostaCliente empresaId={empresaId} acao={responderSolicitacaoAcao.bind(null, empresaId, id)} esperandoVoce={s.status === "aguardando_cliente"} />
        </section>
      )}
    </div>
  );
}
