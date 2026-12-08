import Link from "next/link";
import { notFound } from "next/navigation";
import { obterDb } from "@/db";
import { NOME_CATEGORIA_CUSTO } from "@/lib/agencia";
import { mesAtual, mesValido, nomeDoMes, somarMeses } from "@/lib/datas";
import { custosAgencia, impostoAgencia } from "@/lib/servidor/agencia";
import { exigirAgencia } from "@/servidor/agencia";
import { porcento, reais } from "@/componentes/formato";

export const metadata = { title: "Custos e impostos" };
export const dynamic = "force-dynamic";

const mesCurto = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Custos da Urutau no mês (lidos da Central) e o Simples calculado pelo faturamento. */
export default async function Custos({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { empresaId } = await params;
  const sp = await searchParams;
  const ctx = await exigirAgencia(empresaId);
  if (!ctx.ligada) notFound();
  const mes = mesValido(sp.mes) ? sp.mes : mesAtual();
  const db = obterDb();
  const [c, { imposto, faturado }] = await Promise.all([custosAgencia(db, mes), impostoAgencia(db, ctx.empresa, mes)]);
  const total = c.empresa + c.servicos + c.comissoes;
  const simples = imposto.regime === "simples" ? imposto.simples : null;
  const temImpostoNosCustos = c.lista.some((x) => x.categoria === "imposto");
  const base = `/${empresaId}/custos`;
  return (
    <div className="locacoes">
      <header className="agenda2-topo">
        <div>
          <h1>Custos e impostos</h1>
          <p>Custos lidos da Central (Receita → Custos). O Simples sai do que foi cobrado no mês.</p>
        </div>
        <nav className="mes-nav" aria-label="Mês">
          <Link className="botao-claro" href={`${base}?mes=${somarMeses(mes, -1)}`} aria-label="Mês anterior">
            ‹
          </Link>
          <span>{nomeDoMes(mes)}</span>
          <Link className="botao-claro" href={`${base}?mes=${somarMeses(mes, 1)}`} aria-label="Próximo mês">
            ›
          </Link>
        </nav>
      </header>

      <section className="patio-resumo ag-resumo" aria-label={`Custos de ${nomeDoMes(mes)}`}>
        <div className="cartao">
          <span>Custos da empresa</span>
          <strong>{reais(c.empresa)}</strong>
          <small>Ferramentas, freelancers, estrutura…</small>
        </div>
        <div className="cartao">
          <span>Custo dos serviços</span>
          <strong>{reais(c.servicos)}</strong>
          <small>Lançado em cada contrato</small>
        </div>
        <div className="cartao">
          <span>Comissões da equipe</span>
          <strong>{reais(c.comissoes)}</strong>
          <small>Das cobranças pagas no mês</small>
        </div>
        <div className="cartao">
          <span>Total</span>
          <strong>{reais(total)}</strong>
        </div>
      </section>

      <div className="locacao-grade">
        <section className="cartao">
          <header className="cartao-topo">
            <h2>Custos de {nomeDoMes(mes).toLowerCase()}</h2>
          </header>
          {c.lista.length ? (
            <ul className="contratos">
              {c.lista.map((x) => (
                <li key={x.id}>
                  <span>
                    <strong>{x.descricao}</strong>
                    <small>
                      {NOME_CATEGORIA_CUSTO[x.categoria]} · {x.recorrencia === "mensal" ? `mensal desde ${mesCurto(x.inicio)}${x.fim ? ` até ${mesCurto(x.fim)}` : ""}` : "único"}
                      {x.cliente ? ` · ${x.cliente}` : ""}
                    </small>
                  </span>
                  <span className="contrato-valor">
                    <b>{reais(x.valor)}</b>
                  </span>
                  <span />
                </li>
              ))}
            </ul>
          ) : (
            <p className="vazio">Nenhum custo em {nomeDoMes(mes).toLowerCase()}.</p>
          )}
        </section>

        <section className="cartao ag-imposto">
          <header className="cartao-topo">
            <h2>Simples do mês</h2>
          </header>
          {imposto.regime === "simples" && simples ? (
            <>
              <p className="ag-imposto-valor">{reais(imposto.total, true)}</p>
              <dl>
                <dt>Faturado no mês</dt>
                <dd>{reais(faturado, true)}</dd>
                <dt>Receita dos últimos 12 meses</dt>
                <dd>{reais(simples.rbt12.valor, true)}</dd>
                {simples.parcelas.map((x) => (
                  <div key={x.natureza} style={{ display: "contents" }}>
                    <dt>
                      Anexo {x.anexo}, faixa {x.faixa.faixa}
                    </dt>
                    <dd>{porcento(x.aliquotaEfetiva, 2)} efetiva</dd>
                  </div>
                ))}
              </dl>
              <p className="nota">
                Estimativa pelo que foi cobrado no mês (competência).
                {ctx.empresa.anexoServicos ? "" : " O anexo não está preenchido: conta como Anexo III até alguém confirmar com o contador."}
                {ctx.empresa.inicioAtividade ? "" : " Sem a data de início de atividade, soma os 12 meses anteriores que existem na Central."}
                {temImpostoNosCustos ? " O DAS lançado nos custos já entra na margem: não some os dois." : ""}
              </p>
            </>
          ) : imposto.regime === "erro" ? (
            <p className="vazio">{imposto.mensagem}</p>
          ) : (
            <p className="vazio">O cálculo pelo faturamento vale para o Simples. Regime da empresa: {imposto.regime}.</p>
          )}
        </section>
      </div>
    </div>
  );
}
