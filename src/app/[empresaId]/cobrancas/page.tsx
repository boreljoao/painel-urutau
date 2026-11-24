import Link from "next/link";
import { notFound } from "next/navigation";
import { obterDb } from "@/db";
import { NOME_SITUACAO, textoCobranca } from "@/lib/agencia";
import { hoje, mesAtual, mesValido, nomeDoMes, somarMeses } from "@/lib/datas";
import { cobrancasAgencia } from "@/lib/servidor/agencia";
import { exigirAgencia } from "@/servidor/agencia";
import { Icone } from "@/componentes/Icone";
import { reais } from "@/componentes/formato";
import { urlCentral } from "@/lib/ambiente";

export const metadata = { title: "Cobranças" };
export const dynamic = "force-dynamic";

const diaCurto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const COR = { paga: "aluguel-st-repassado", a_vencer: "aluguel-st-a_vencer", atrasada: "aluguel-st-atrasado", cancelada: "aluguel-st-a_vencer" } as const;

/** Cobranças da Urutau no mês e as atrasadas de antes. Dar baixa continua na Central (Receita). */
export default async function Cobrancas({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { empresaId } = await params;
  const sp = await searchParams;
  const ctx = await exigirAgencia(empresaId);
  if (!ctx.ligada) notFound();
  const mes = mesValido(sp.mes) ? sp.mes : mesAtual();
  const lista = await cobrancasAgencia(obterDb(), mes, hoje());
  const doMes = lista.filter((c) => c.doMes && c.situacao !== "cancelada");
  const total = doMes.reduce((s, c) => s + c.valor, 0);
  const pago = doMes.filter((c) => c.situacao === "paga").reduce((s, c) => s + (c.valorPago ?? c.valor), 0);
  const aVencer = doMes.filter((c) => c.situacao === "a_vencer").reduce((s, c) => s + c.valor, 0);
  const atrasadas = lista.filter((c) => c.situacao === "atrasada");
  const base = `/${empresaId}/cobrancas`;
  return (
    <div className="locacoes">
      <header className="agenda2-topo">
        <div>
          <h1>Cobranças</h1>
          <p>Só conta como recebida depois do ok: o botão Recebido abre a Central para dar baixa, e aí entram a receita e as comissões.</p>
        </div>
      </header>

      <section className="patio-resumo ag-resumo" aria-label={`Cobranças de ${nomeDoMes(mes)}`}>
        <div className="cartao">
          <span>Cobrado no mês</span>
          <strong>{reais(total)}</strong>
          <small>
            {doMes.length} {doMes.length === 1 ? "cobrança" : "cobranças"}
          </small>
        </div>
        <div className="cartao">
          <span>Pago</span>
          <strong className="bom">{reais(pago)}</strong>
          <small>{total ? Math.round((pago / total) * 100) : 0}% do mês</small>
        </div>
        <div className="cartao">
          <span>A vencer</span>
          <strong>{reais(aVencer)}</strong>
        </div>
        <div className={`cartao ${atrasadas.length ? "alerta" : ""}`}>
          <span>Atrasadas</span>
          <strong className={atrasadas.length ? "ruim" : ""}>{reais(atrasadas.reduce((s, c) => s + c.valor, 0))}</strong>
          <small>
            {atrasadas.length} {atrasadas.length === 1 ? "cobrança" : "cobranças"}, deste mês e de antes
          </small>
        </div>
      </section>

      <section className="cartao">
        <header className="cartao-topo">
          <h2>{nomeDoMes(mes)}</h2>
          <nav className="mes-nav" aria-label="Mês">
            <Link className="botao-claro" href={`${base}?mes=${somarMeses(mes, -1)}`} aria-label="Mês anterior">
              ‹
            </Link>
            {mes !== mesAtual() && (
              <Link className="botao-claro" href={base}>
                Este mês
              </Link>
            )}
            <Link className="botao-claro" href={`${base}?mes=${somarMeses(mes, 1)}`} aria-label="Próximo mês">
              ›
            </Link>
          </nav>
        </header>
        {lista.length ? (
          <div className="tabela-rolar">
            <table className="tabela locacao-tabela">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Vence</th>
                  <th className="num">Valor</th>
                  <th>Situação</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.cliente}</strong>
                      <small>{c.doMes ? "Mensalidade do mês" : `De ${nomeDoMes(c.competencia.slice(0, 7)).toLowerCase()}`}</small>
                    </td>
                    <td>{diaCurto(c.vencimento)}</td>
                    <td className="num">{reais(c.situacao === "paga" ? (c.valorPago ?? c.valor) : c.valor, true)}</td>
                    <td>
                      <span className={`pilula ${COR[c.situacao]}`}>
                        {NOME_SITUACAO[c.situacao]}
                        {c.pagoEm ? ` em ${diaCurto(c.pagoEm)}` : ""}
                      </span>
                    </td>
                    <td className="locacao-acoes">
                      {(c.situacao === "atrasada" || c.situacao === "a_vencer") && (
                        <a className="botao-pequeno" href={`${urlCentral()}/admin/receita?mes=${c.competencia.slice(0, 7)}`} target="_blank" rel="noreferrer" title="Dar baixa na Central: aí a receita conta e as comissões são geradas">
                          <Icone nome="check" /> Recebido
                        </a>
                      )}
                      {c.situacao === "atrasada" && c.telefone && (
                        <a
                          className="botao-pequeno botao-pequeno-apagado"
                          target="_blank"
                          rel="noreferrer"
                          href={`https://wa.me/${c.telefone.replace(/\D/g, "")}?text=${encodeURIComponent(textoCobranca(c.cliente.split(" ")[0], reais(c.valor, true), c.vencimento))}`}
                        >
                          <Icone nome="whatsapp" /> Cobrar
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="vazio">Nenhuma cobrança em {nomeDoMes(mes).toLowerCase()}.</p>
        )}
      </section>
    </div>
  );
}
