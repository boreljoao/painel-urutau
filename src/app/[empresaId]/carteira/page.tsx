import { notFound } from "next/navigation";
import { obterDb } from "@/db";
import { hoje, mesAtual, nomeDoMes } from "@/lib/datas";
import { clientesAgencia, contratosAgencia } from "@/lib/servidor/agencia";
import { exigirAgencia } from "@/servidor/agencia";
import { Icone } from "@/componentes/Icone";
import { porcento, reais } from "@/componentes/formato";
import { NOME_TIPO_ITEM } from "@/lib/contratos-urutau";
import { urlCentral } from "@/lib/ambiente";

export const metadata = { title: "Clientes e contratos" };
export const dynamic = "force-dynamic";

const dataCurta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const mesCurto = (m: string) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;
const NOME_STATUS = { ativo: "Ativo", encerrado: "Encerrado", cancelado: "Cancelado" } as const;

/** Clientes e contratos da Urutau, lidos da Central (cadastrar e editar continua lá). */
export default async function Carteira({ params }: { params: Promise<{ empresaId: string }> }) {
  const { empresaId } = await params;
  const ctx = await exigirAgencia(empresaId);
  if (!ctx.ligada) notFound();
  const db = obterDb();
  const mes = mesAtual();
  const [clientes, contratos] = await Promise.all([clientesAgencia(db, mes, hoje()), contratosAgencia(db, mes)]);
  const ativos = clientes.filter((c) => c.ativo);
  const mrr = ativos.reduce((s, c) => s + c.mensalidade, 0);
  return (
    <div className="locacoes">
      <header className="agenda2-topo">
        <div>
          <h1>Clientes e contratos</h1>
          <p>
            {ativos.length} {ativos.length === 1 ? "cliente ativo" : "clientes ativos"} · {reais(mrr)} por mês em {nomeDoMes(mes).toLowerCase()}. Cadastro e edição ficam na Central.
          </p>
        </div>
        <div className="topo-acoes">
          <a className="botao" href={`${urlCentral()}/admin/clientes/novo`} target="_blank" rel="noreferrer">
            + Novo contrato
          </a>
        </div>
      </header>

      <section className="cartao">
        <header className="cartao-topo">
          <h2>Clientes</h2>
        </header>
        {clientes.length ? (
          <div className="tabela-rolar">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Serviços no mês</th>
                  <th className="num">Mensalidade</th>
                  <th>Desde</th>
                  <th>Situação</th>
                  <th aria-label="Contato" />
                </tr>
              </thead>
              <tbody>
                {clientes.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.nome}</strong>
                      <small>{[c.contato, c.ramo, c.cidade].filter(Boolean).join(" · ")}</small>
                    </td>
                    <td>{c.servicos.length ? c.servicos.join(", ") : <span className="nota">—</span>}</td>
                    <td className="num">{c.mensalidade ? reais(c.mensalidade) : "—"}</td>
                    <td>{c.desde ? mesCurto(c.desde) : "—"}</td>
                    <td>
                      {c.emAtraso ? (
                        <span className="pilula aluguel-st-atrasado">{reais(c.emAtraso)} em atraso</span>
                      ) : (
                        <span className={`pilula ${c.ativo ? "aluguel-st-repassado" : "aluguel-st-a_vencer"}`}>{c.ativo ? "Em dia" : "Sem contrato"}</span>
                      )}
                    </td>
                    <td className="locacao-acoes">
                      {c.telefone && (
                        <a className="botao-pequeno botao-pequeno-apagado" target="_blank" rel="noreferrer" href={`https://wa.me/${c.telefone.replace(/\D/g, "")}`}>
                          <Icone nome="whatsapp" /> WhatsApp
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="vazio">Nenhum cliente na Central ainda.</p>
        )}
      </section>

      <section className="cartao" style={{ marginTop: 16 }}>
        <header className="cartao-topo">
          <h2>Contratos</h2>
        </header>
        {contratos.length ? (
          <ul className="contratos">
            {contratos.map((k) => (
              <li key={k.id} className="ag-contrato">
                <span>
                  <strong>
                    <a className="link" href={`${urlCentral()}/admin/clientes/${k.clienteId}`} target="_blank" rel="noreferrer">
                      {k.cliente}
                    </a>
                  </strong>
                  <small>
                    Desde {dataCurta(k.inicio)}
                    {k.fim ? ` · até ${mesCurto(k.fim)}` : " · sem prazo"} · vence dia {k.diaVencimento}
                    {k.descontoPcm ? ` · desconto de ${porcento(k.descontoPcm)}${k.descontoMeses ? ` nos ${k.descontoMeses} primeiros meses` : ""}` : ""}
                  </small>
                  <ul className="ag-itens">
                    {k.itens.map((i) => (
                      <li key={i.id}>
                        <span className="pilula ag-tipo">{NOME_TIPO_ITEM[i.tipo]}</span>
                        <span>
                          {i.servico}
                          {i.descricao ? ` · ${i.descricao}` : ""}
                          {i.executa ? <small> · executa: {i.executa}</small> : null}
                        </span>
                        <b>
                          {reais(i.valor)}
                          {i.recorrencia === "mensal" ? "/mês" : ""}
                          {i.promocao != null && i.mesesPromocao ? <small> · promoção {reais(i.promocao)} nos {i.mesesPromocao} primeiros meses</small> : null}
                        </b>
                      </li>
                    ))}
                  </ul>
                  {(k.fechouCom || k.observacao || k.observacaoCliente || k.motivoEncerramento) && (
                    <small className="ag-obs">
                      {k.fechouCom ? `Fechou: ${k.fechouCom}. ` : ""}
                      {k.observacao ? `${k.observacao} ` : ""}
                      {k.observacaoCliente ? `${k.observacaoCliente} ` : ""}
                      {k.motivoEncerramento ? `Encerrado: ${k.motivoEncerramento}` : ""}
                    </small>
                  )}
                </span>
                <span className="contrato-valor">
                  <b>{k.mensalidade ? `${reais(k.mensalidade)}/mês` : "—"}</b>
                  {k.restante != null && <small>faltam {reais(k.restante)} até o fim</small>}
                  <span className={`pilula ${k.status === "ativo" ? "aluguel-st-repassado" : "aluguel-st-a_vencer"}`}>{NOME_STATUS[k.status]}</span>
                </span>
                <span />
              </li>
            ))}
          </ul>
        ) : (
          <p className="vazio">Nenhum contrato na Central ainda.</p>
        )}
      </section>
    </div>
  );
}
