import Link from "next/link";
import { redirect } from "next/navigation";
import { obterDb } from "@/db";
import { formatarData, hoje, mesAtual, mesValido, nomeDoMes } from "@/lib/datas";
import { prepararEmpresa } from "@/lib/servidor/automaticos";
import { listarDespesasDoMes } from "@/lib/servidor/lancamentos";
import { carregarPainel } from "@/lib/servidor/painel";
import { exigirAcesso } from "@/servidor/acesso";
import { SeletorMes, Topo } from "@/componentes/Topo";
import { porcento, reais } from "@/componentes/formato";
import { Imprimir } from "./Imprimir";

export const metadata = { title: "Relatório do mês" };
export const dynamic = "force-dynamic";

const ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotulo = (m: string) => `${ABREV[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;

/**
 * Relatório do mês para mandar ao cliente: uma página feita para imprimir ou salvar em PDF.
 * Mesmos números da Visão geral e do Financeiro (carregarPainel), sem nada a mais.
 */
export default async function Relatorio({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { empresaId } = await params;
  const { mes: pedido } = await searchParams;
  const ctx = await exigirAcesso(empresaId, "ver_painel");
  const { empresa } = ctx;
  // Na agência os números vêm da Central; este relatório é dos lançamentos do painel.
  if (empresa.perfil === "agencia") redirect(`/${empresaId}`);
  const atual = mesAtual();
  const mes = mesValido(pedido) && pedido <= atual ? pedido : atual;
  const db = obterDb();
  const dataHoje = hoje();
  await prepararEmpresa(db, empresa, mes, atual);
  const [{ resumo: r, fontes, grafico, dividas, imposto }, despesas] = await Promise.all([
    carregarPainel(db, empresa, mes, dataHoje),
    listarDespesasDoMes(ctx, mes),
  ]);

  const porCategoria = new Map<string, { nome: string; valor: number }>();
  for (const d of despesas.filter((d) => d.entraNoLucro)) {
    const c = porCategoria.get(d.categoriaId) ?? { nome: d.categoria, valor: 0 };
    c.valor += d.valor;
    porCategoria.set(d.categoriaId, c);
  }
  if (r.folha) porCategoria.set("folha", { nome: "Folha de pagamento", valor: r.folha });
  if (r.juros) porCategoria.set("juros", { nome: "Juros de dívidas", valor: r.juros });
  const categorias = [...porCategoria.values()].sort((a, b) => b.valor - a.valor);
  // Só os meses com algum lançamento (e sempre o mês do relatório).
  const meses = grafico.filter((p) => !p.semLancamentos || p.mes === mes);
  const pe = r.pontoEquilibrio;
  const base = `/${empresaId}/relatorio`;

  return (
    <>
      <Topo titulo="Relatório do mês" sub="Para mandar ao cliente ou guardar. No PDF sai só a folha abaixo.">
        <div className="topo-acoes rel-acoes">
          <SeletorMes mes={mes} atual={atual} link={(m) => (m === atual ? base : `${base}?mes=${m}`)} />
          <Link className="botao-claro" href={`/${empresaId}/financeiro`}>
            Voltar
          </Link>
          <Imprimir />
        </div>
      </Topo>

      <article className="cartao relatorio">
        <header className="rel-topo">
          <div>
            <h2>{empresa.nome}</h2>
            <p>Relatório de {nomeDoMes(mes)}</p>
          </div>
          <small>Gerado em {formatarData(dataHoje)}</small>
        </header>

        <dl className="rel-numeros">
          <div>
            <dt>Faturamento</dt>
            <dd>{reais(r.faturamento, true)}</dd>
          </div>
          <div>
            <dt>Despesas</dt>
            <dd>{reais(r.despesas, true)}</dd>
          </div>
          <div>
            <dt>Impostos estimados</dt>
            <dd>{r.impostosDisponiveis ? reais(r.impostos, true) : "—"}</dd>
          </div>
          <div>
            <dt>Lucro</dt>
            <dd className={r.lucro < 0 ? "ruim" : undefined}>
              {reais(r.lucro, true)}
              {r.margem != null && <small> · margem {porcento(r.margem, 1)}</small>}
            </dd>
          </div>
        </dl>

        <section>
          <h3>Caixa do mês</h3>
          <ul className="lista-simples">
            <li>
              <span>Entrou</span>
              <strong>{reais(r.caixa.entradas, true)}</strong>
            </li>
            <li>
              <span>Saiu</span>
              <strong>{reais(r.caixa.saidas, true)}</strong>
            </li>
            <li>
              <span>Saldo</span>
              <strong className={r.caixa.saldo < 0 ? "ruim" : undefined}>{reais(r.caixa.saldo, true)}</strong>
            </li>
            <li>
              <span>Ponto de equilíbrio</span>
              <strong>{pe.tipo === "valor" ? reais(pe.valor, true) : pe.tipo === "margem_negativa" ? "Margem negativa" : "Sem faturamento"}</strong>
            </li>
            {dividas.quantidade > 0 && (
              <li>
                <span>Saldo de dívidas</span>
                <strong>{reais(dividas.saldo, true)}</strong>
              </li>
            )}
          </ul>
        </section>

        <div className="rel-duas">
          <section>
            <h3>Para onde foi o dinheiro</h3>
            {categorias.length ? (
              <ul className="lista-simples">
                {categorias.map((c) => (
                  <li key={c.nome}>
                    <span>{c.nome}</span>
                    <strong>{reais(c.valor, true)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="vazio">Nenhuma despesa no mês.</p>
            )}
          </section>
          <section>
            <h3>De onde veio o faturamento</h3>
            {fontes.length ? (
              <ul className="lista-simples">
                {fontes.map((f) => (
                  <li key={f.id}>
                    <span>
                      {f.nome} <span className="nota">· {porcento(f.participacao)}</span>
                    </span>
                    <strong>{reais(f.valor, true)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="vazio">Nenhuma venda no mês.</p>
            )}
          </section>
        </div>

        <section>
          <h3>Mês a mês</h3>
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Faturamento</th>
                <th className="num">Despesas e impostos</th>
                <th className="num">Lucro</th>
              </tr>
            </thead>
            <tbody>
              {meses.map((p) => (
                <tr key={p.mes}>
                  <td>{rotulo(p.mes)}</td>
                  <td className="num">{reais(p.faturamento)}</td>
                  <td className="num">{reais(p.despesas)}</td>
                  <td className={`num${p.lucro < 0 ? " ruim" : ""}`}>{reais(p.lucro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <footer className="rel-pe">
          <p>
            Números do que foi lançado no painel até {formatarData(dataHoje)}.{" "}
            {imposto.regime === "real" ? "Lucro Real: impostos não estimados." : "Impostos são estimativa: o valor certo é o da guia, confirme com o contador."}
          </p>
          <p>Feito com o Painel Urutau</p>
        </footer>
      </article>
    </>
  );
}
