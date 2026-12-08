import Link from "next/link";
import { obterDb } from "@/db";
import type { Empresa } from "@/db/schema";
import { NOME_CATEGORIA_CUSTO } from "@/lib/agencia";
import { type Mes, hoje, mesAtual, nomeDoMes, somarMeses } from "@/lib/datas";
import { impostoAgencia, painelAgencia, previsaoAgencia } from "@/lib/servidor/agencia";
import { urlCentral } from "@/lib/ambiente";
import { Icone } from "@/componentes/Icone";
import { porcento, reais } from "@/componentes/formato";
import { Contador, Entrada, GraficoMeses } from "@/componentes/vivos";

const ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotuloMes = (m: string) => `${ABREV[Number(m.slice(5)) - 1]}${m.endsWith("-01") ? ` ${m.slice(2, 4)}` : ""}`;
const diaMes = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function Delta({ atual, antes }: { atual: number; antes: number }) {
  if (!antes) return null;
  const v = Math.round(((atual - antes) / Math.abs(antes)) * 1000) / 10;
  const classe = v > 0 ? "sobe" : v < 0 ? "desce" : "igual";
  return (
    <span className="vg-delta-bloco">
      <span className={`vg-delta ${classe}`}>
        {v > 0 ? "▲ +" : v < 0 ? "▼ " : "= "}
        {Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
      </span>
      <small>vs. mês anterior</small>
    </span>
  );
}

/**
 * Visão geral da agência: tudo sai da Central da Urutau (contratos, cobranças, custos), nada é
 * digitado aqui. Receita recorrente, recebido, atrasos, margem, clientes por serviço, Simples.
 */
export async function VisaoAgencia({ empresa, mes, ligada }: { empresa: Empresa; mes: Mes; ligada: boolean }) {
  const base = `/${empresa.id}`;
  const atual = mesAtual();
  const ehAtual = mes === atual;
  const linkMes = (m: string) => (m === atual ? base : `${base}?mes=${m}`);
  const topo = (
    <header className="vg-topo">
      <div>
        <h1>Visão geral</h1>
        <p>
          {empresa.nome}
          {empresa.cidade ? ` · ${empresa.cidade}` : ""}
        </p>
      </div>
      <div className="topo-acoes">
        <nav className="seletor-mes" aria-label="Mês">
          <Link href={linkMes(somarMeses(mes, -1))} aria-label="Mês anterior">
            ‹
          </Link>
          <span>{nomeDoMes(mes)}</span>
          {ehAtual ? (
            <span aria-hidden>›</span>
          ) : (
            <Link href={linkMes(somarMeses(mes, 1))} aria-label="Próximo mês">
              ›
            </Link>
          )}
        </nav>
        <a className="botao" href={`${urlCentral()}/admin/clientes/novo`} target="_blank" rel="noreferrer">
          + Novo contrato
        </a>
      </div>
    </header>
  );

  if (!ligada)
    return (
      <div className="vg">
        {topo}
        <section className="cartao vg-cheio">
          <h2>Este painel lê a Central da Urutau</h2>
          <p className="nota">
            Ainda não está ligado: os números da agência (contratos, cobranças e custos) vêm da Central. Peça para a equipe Urutau ligar esta empresa.
          </p>
        </section>
      </div>
    );

  const db = obterDb();
  const [p, { imposto }, previsao] = await Promise.all([painelAgencia(db, mes, hoje()), impostoAgencia(db, empresa, mes), previsaoAgencia(db, somarMeses(atual, 1), hoje(), 12)]);
  const maiorMes = Math.max(1, ...previsao.porMes.map((m) => m.total));
  const r = p.recorrencia;
  const atrasadoTotal = p.atrasadas.reduce((s, a) => s + a.valor, 0);
  const recebidoPct = p.faturado ? Math.round((p.recebido / p.faturado) * 100) : 0;
  const maxServico = Math.max(1, ...p.servicos.map((s) => s.mensal + s.avulso));
  const cm = p.cobrancasMes;
  const simples = imposto.regime === "simples" ? imposto.simples : null;

  const avisos: { icone: "alerta" | "documento" | "clientes"; texto: string; href: string }[] = [
    ...p.atrasadas.slice(0, 4).map((a) => ({ icone: "alerta" as const, texto: `${a.cliente}: ${reais(a.valor)} venceu em ${diaMes(a.vencimento)}`, href: `${base}/cobrancas` })),
    ...r.vencendo.slice(0, 3).map((v) => ({
      icone: "documento" as const,
      texto: `Contrato de ${v.cliente} ${v.fim === mes ? "termina este mês" : `termina em ${nomeDoMes(v.fim).toLowerCase()}`}: renovar`,
      href: `${base}/carteira`,
    })),
    ...(r.cancelamentos ? [{ icone: "clientes" as const, texto: `${plural(r.cancelamentos, "contrato encerrado", "contratos encerrados")} neste mês`, href: `${base}/carteira` }] : []),
  ];

  return (
    <div className="vg">
      {topo}
      {!p.temDados && (
        <section className="cartao vg-cheio" style={{ marginBottom: 16 }}>
          <h2>Nenhum contrato na Central ainda</h2>
          <p className="nota">Cadastre os clientes e contratos em Central → Receita. Eles aparecem aqui sozinhos, sem digitar de novo.</p>
        </section>
      )}
      <Entrada className="vg-grade">
        <Link href={`${base}/carteira`} className="cartao vg-numero">
          <header>
            <h2>Receita recorrente</h2>
            <Delta atual={r.mrr} antes={r.mrrAnterior} />
          </header>
          <Contador className="grande" valor={r.mrr} />
          <p className="nota">
            {plural(r.clientesAtivos, "cliente ativo", "clientes ativos")} · ticket médio {reais(r.ticketMedio)}
          </p>
        </Link>
        <Link href={`${base}/cobrancas${ehAtual ? "" : `?mes=${mes}`}`} className="cartao vg-numero">
          <header>
            <h2>Recebido no mês</h2>
          </header>
          <Contador className="grande" valor={p.recebido} />
          <span className="vg-barra" aria-hidden>
            <span style={{ width: `${Math.min(100, recebidoPct)}%` }} />
          </span>
          <p className="nota">
            Faturado {reais(p.faturado)} · {recebidoPct}% recebido
          </p>
        </Link>
        <Link href={`${base}/cobrancas`} className={`cartao vg-numero ${p.atrasadas.length ? "vg-alerta" : ""}`}>
          <header>
            <h2>Em atraso</h2>
          </header>
          <Contador className="grande" valor={atrasadoTotal} />
          <p className="nota">{p.atrasadas.length ? `${plural(p.atrasadas.length, "cobrança vencida", "cobranças vencidas")}, de qualquer mês` : "Nenhuma cobrança vencida"}</p>
        </Link>
        <Link href={`${base}/custos${ehAtual ? "" : `?mes=${mes}`}`} className="cartao vg-numero">
          <header>
            <h2>Margem do mês</h2>
          </header>
          <Contador className="grande" valor={p.margem.valor} />
          <p className="nota">
            {p.margem.pcm == null ? "Sem recebimentos no mês" : `${porcento(p.margem.pcm)} do recebido`} · custos {reais(p.custos.total)}
            {p.comissoes ? ` · comissões ${reais(p.comissoes)}` : ""}
          </p>
        </Link>

        <section className="cartao ag-servicos">
          <header className="cartao-topo">
            <h2>Clientes por serviço</h2>
            <Link className="link" href={`${base}/carteira`}>
              Clientes <Icone nome="seta" />
            </Link>
          </header>
          {p.servicos.length ? (
            <ol>
              {p.servicos.map((s) => (
                <li key={s.servico}>
                  <span className="ag-servico-nome">{s.nome}</span>
                  <span className="ag-servico-barra" aria-hidden>
                    <span style={{ width: `${((s.mensal + s.avulso) / maxServico) * 100}%` }} />
                  </span>
                  <b>{plural(s.clientes, "cliente", "clientes")}</b>
                  <small>
                    {s.mensal ? `${reais(s.mensal)}/mês` : ""}
                    {s.mensal && s.avulso ? " + " : ""}
                    {s.avulso ? `${reais(s.avulso)} avulso` : ""}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="vazio">Nenhum serviço cobrado em {nomeDoMes(mes).toLowerCase()}.</p>
          )}
        </section>

        <Link href={`${base}/cobrancas${ehAtual ? "" : `?mes=${mes}`}`} className="cartao ag-cobrancas">
          <header className="cartao-topo">
            <h2>Cobranças de {nomeDoMes(mes).split(" ")[0].toLowerCase()}</h2>
          </header>
          <ul>
            <li>
              <span className="pilula aluguel-st-repassado">Pagas</span>
              <b>{cm.pagas.n}</b>
              <span>{reais(cm.pagas.valor)}</span>
            </li>
            <li>
              <span className="pilula aluguel-st-a_vencer">A vencer</span>
              <b>{cm.aVencer.n}</b>
              <span>{reais(cm.aVencer.valor)}</span>
            </li>
            <li>
              <span className="pilula aluguel-st-atrasado">Atrasadas</span>
              <b>{cm.atrasadas.n}</b>
              <span>{reais(cm.atrasadas.valor)}</span>
            </li>
          </ul>
          <p className="nota">Total do mês {reais(cm.total)}</p>
        </Link>

        <section className="cartao vg-grafico">
          <GraficoMeses
            titulo="Últimos 12 meses"
            pontos={p.serie.map((m) => ({ rotulo: rotuloMes(m.mes), faturamento: m.faturado, despesas: m.custos, lucro: m.margem }))}
          />
        </section>

        <section className="cartao ag-previsao" aria-labelledby="t-previsao">
          <header className="cartao-topo">
            <h2 id="t-previsao">Receita contratada nos próximos 12 meses</h2>
            <Link className="link" href={`${base}/carteira`}>
              Contratos <Icone nome="seta" />
            </Link>
          </header>
          <dl className="ag-previsao-numeros">
            <div>
              <dt>Total previsto</dt>
              <dd>{reais(previsao.total)}</dd>
            </div>
            <div>
              <dt>Garantido em contrato</dt>
              <dd>{reais(previsao.garantido)}</dd>
            </div>
            <div>
              <dt>Sem prazo</dt>
              <dd>{reais(previsao.semPrazo)}</dd>
            </div>
            <div>
              <dt>Em aberto hoje</dt>
              <dd className={previsao.atrasado ? "ruim" : ""}>{reais(previsao.emAberto)}</dd>
            </div>
          </dl>
          <ol className="ag-previsao-barras" aria-label="Previsão mês a mês">
            {previsao.porMes.map((m) => (
              <li key={m.mes} title={`${nomeDoMes(m.mes)}: ${reais(m.total)}, sendo ${reais(m.garantido)} garantido`}>
                <span className="ag-barra" aria-hidden>
                  <span className="sem-prazo" style={{ height: `${(m.semPrazo / maiorMes) * 100}%` }} />
                  <span className="garantido" style={{ height: `${(m.garantido / maiorMes) * 100}%` }} />
                </span>
                <small>{rotuloMes(m.mes)}</small>
              </li>
            ))}
          </ol>
          <p className="nota">Cor cheia: garantido por contrato com prazo (ex.: 12 meses). Cor clara: contrato sem prazo. Promoção, desconto e fim de contrato já entram na conta.</p>
        </section>

        <section className="cartao ag-custos">
          <header className="cartao-topo">
            <h2>Custos e Simples</h2>
            <Link className="link" href={`${base}/custos${ehAtual ? "" : `?mes=${mes}`}`}>
              Detalhes <Icone nome="seta" />
            </Link>
          </header>
          <ul>
            {p.custos.porCategoria.map(([cat, v]) => (
              <li key={cat}>
                <span>{NOME_CATEGORIA_CUSTO[cat as keyof typeof NOME_CATEGORIA_CUSTO] ?? cat}</span>
                <b>{reais(v)}</b>
              </li>
            ))}
            {p.custos.servicos > 0 && (
              <li>
                <span>Custo dos serviços</span>
                <b>{reais(p.custos.servicos)}</b>
              </li>
            )}
            {p.comissoes > 0 && (
              <li>
                <span>Comissões da equipe</span>
                <b>{reais(p.comissoes)}</b>
              </li>
            )}
          </ul>
          {!p.custos.porCategoria.length && !p.custos.servicos && !p.comissoes && <p className="vazio">Nenhum custo no mês.</p>}
          <p className="ag-simples">
            <span>Simples estimado</span>
            <b>{imposto.total == null ? "—" : reais(imposto.total)}</b>
            <small>
              {simples?.parcelas[0]
                ? `${porcento(simples.parcelas[0].aliquotaEfetiva, 2)} sobre o faturado · Anexo ${simples.parcelas[0].anexo}${empresa.anexoServicos ? "" : " (anexo não preenchido)"}`
                : imposto.regime === "erro"
                  ? imposto.mensagem
                  : "Sem faturamento no mês"}
            </small>
          </p>
        </section>

        <section className="cartao ag-avisos">
          <header className="cartao-topo">
            <h2>Precisa de atenção</h2>
          </header>
          {avisos.length ? (
            <ul>
              {avisos.map((a, k) => (
                <li key={k}>
                  <Link href={a.href}>
                    <Icone nome={a.icone} />
                    <span>{a.texto}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vazio">Tudo em dia: nenhuma cobrança vencida e nenhum contrato acabando.</p>
          )}
          {r.churnPcm != null && r.churnPcm > 0 && <p className="nota">Cancelamento no mês: {porcento(r.churnPcm, 1)} dos clientes</p>}
        </section>
      </Entrada>
    </div>
  );
}
