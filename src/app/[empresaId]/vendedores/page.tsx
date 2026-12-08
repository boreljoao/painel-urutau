import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { obterDb } from "@/db";
import { empresaUsuarios, usuarios } from "@/db/schema";
import { centavosParaInput } from "@/lib/dinheiro";
import { hoje, mesAtual, mesValido, nomeDoMes } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { type Desempenho, desempenhoVendedores, listarVendedores, vendedorDoUsuario } from "@/lib/servidor/vendedores";
import { exigirAcesso } from "@/servidor/acesso";
import { funilDoPerfil } from "@/pacotes/funil";
import { JanelaVendedor } from "@/pacotes/vendedor-janela";
import { salvarVendedorAcao } from "@/pacotes/vendedores-acoes";
import { SeletorMes, Topo, endereco } from "@/componentes/Topo";
import { porcento, reais } from "@/componentes/formato";

export const metadata = { title: "Vendedores e metas" };
export const dynamic = "force-dynamic";

const dias = (n: number) => (n === 1 ? "1 dia" : `${n.toLocaleString("pt-BR")} dias`);

/**
 * CRM: quanto cada vendedor vendeu no mês, quanto falta para a meta (e quanto por dia), quanto
 * ganhou de comissão, quantos negócios tem abertos, a conversão e quanto tempo leva para fechar.
 * Colaborador ligado a um vendedor vê só o dele.
 */
export default async function Vendedores({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ mes?: string; novo?: string; editar?: string }> }) {
  const { empresaId } = await params;
  const sp = await searchParams;
  const ctx = await exigirAcesso(empresaId, "ver_clientes");
  const vocab = funilDoPerfil(ctx.empresa.perfil);
  const gerencia = pode(ctx.papel, "gerenciar");
  const db = obterDb();
  const atual = mesAtual();
  const mes = mesValido(sp.mes) && sp.mes <= atual ? sp.mes : atual;
  const [todos, equipe, meu, logins] = await Promise.all([
    desempenhoVendedores(db, empresaId, mes, hoje()),
    listarVendedores(db, empresaId),
    ctx.papel === "colaborador" ? vendedorDoUsuario(db, empresaId, ctx.usuario.id) : null,
    gerencia
      ? db
          .select({ id: usuarios.id, nome: usuarios.nome })
          .from(empresaUsuarios)
          .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
          .where(and(eq(empresaUsuarios.empresaId, empresaId)))
          .orderBy(asc(usuarios.nome))
      : [],
  ]);
  const soOMeu = ctx.papel === "colaborador";
  const linhas = soOMeu ? todos.filter((d) => d.vendedorId && d.vendedorId === meu) : todos;
  const comVendedor = linhas.filter((d) => d.vendedorId);
  const sem = linhas.find((d) => !d.vendedorId);
  const base = `/${empresaId}/vendedores`;
  const link = (extra: Record<string, string | undefined>) => endereco(base, { mes: mes === atual ? undefined : mes, ...extra });
  const fechar = link({});

  const vendido = linhas.reduce((s, d) => s + d.vendidoCentavos, 0);
  const metaEquipe = comVendedor.reduce((s, d) => s + (d.metaCentavos ?? 0), 0);
  const comissoes = comVendedor.reduce((s, d) => s + d.comissaoCentavos, 0);
  const vendidoComMeta = comVendedor.filter((d) => d.metaCentavos).reduce((s, d) => s + d.vendidoCentavos, 0);

  let janela: React.ReactNode = null;
  if (gerencia && (sp.novo || sp.editar)) {
    const v = sp.editar ? equipe.find((e) => e.id === sp.editar) : null;
    if (sp.novo || v)
      janela = (
        <JanelaVendedor
          key={v?.id ?? "novo"}
          titulo={v ? v.nome : `Novo ${vocab.responsavel.toLowerCase()}`}
          responsavel={vocab.responsavel}
          salvar={salvarVendedorAcao.bind(null, empresaId, v?.id ?? null)}
          edicao={!!v}
          inicial={
            v
              ? { nome: v.nome, comissao: String(v.comissaoPcm / 1000).replace(".", ","), meta: v.metaMesCentavos ? centavosParaInput(v.metaMesCentavos) : "", usuarioId: v.usuarioId ?? "", ativo: v.ativo ? "on" : "off" }
              : {}
          }
          logins={logins}
          fechar={fechar}
        />
      );
  }

  return (
    <>
      <Topo titulo={`${vocab.equipe} e metas`} sub={`${nomeDoMes(mes)}${mes === atual ? ", até hoje" : ""}${soOMeu ? " · só os seus números" : ""}`}>
        <div className="topo-acoes">
          <SeletorMes mes={mes} atual={atual} link={(m) => link({ mes: m === atual ? undefined : m })} />
          {gerencia && (
            <Link className="botao" href={link({ novo: "1" })} scroll={false}>
              + {vocab.responsavel}
            </Link>
          )}
        </div>
      </Topo>

      {soOMeu && !meu ? (
        <section className="cartao">
          <h2>Seu login ainda não está ligado a um {vocab.responsavel.toLowerCase()}</h2>
          <p className="nota">Peça ao dono da empresa para abrir {vocab.equipe} e metas e escolher o seu login no seu cadastro. Aí suas vendas, sua meta e sua comissão aparecem aqui.</p>
        </section>
      ) : !equipe.length ? (
        <section className="cartao vend-vazio">
          <h2>Cadastre quem vende</h2>
          <p>
            Com a equipe cadastrada, cada venda e cada negócio do funil ganham um {vocab.responsavel.toLowerCase()}. Aqui você vê, mês a mês, quanto cada um vendeu, quanto falta para a meta,
            quanto precisa vender por dia, quanto ganhou de comissão e quanto tempo leva para fechar.
          </p>
          {gerencia && (
            <p>
              <Link className="botao" href={link({ novo: "1" })} scroll={false}>
                Cadastrar o primeiro
              </Link>
            </p>
          )}
        </section>
      ) : (
        <>
          {!soOMeu && (
            <section className="kpis" aria-label="Equipe no mês">
              <div className="kpi">
                <div className="kpi-rotulo">Vendido no mês</div>
                <div className="kpi-valor">{reais(vendido)}</div>
              </div>
              {metaEquipe > 0 && (
                <div className="kpi">
                  <div className="kpi-rotulo">Meta da equipe</div>
                  <div className="kpi-valor">
                    {reais(metaEquipe)} <small>{Math.round((vendidoComMeta / metaEquipe) * 100)}%</small>
                  </div>
                </div>
              )}
              {metaEquipe > 0 && (
                <div className="kpi">
                  <div className="kpi-rotulo">Falta para a meta</div>
                  <div className={`kpi-valor${vendidoComMeta < metaEquipe ? " alerta" : ""}`}>{reais(Math.max(0, metaEquipe - vendidoComMeta))}</div>
                </div>
              )}
              <div className="kpi">
                <div className="kpi-rotulo">Comissões do mês</div>
                <div className="kpi-valor">{reais(comissoes)}</div>
              </div>
            </section>
          )}

          <section className="vend-grade" aria-label={vocab.equipe}>
            {comVendedor.map((d, i) => (
              <CartaoVendedor key={d.vendedorId} d={d} posicao={soOMeu ? null : i + 1} corrente={mes === atual} editar={gerencia ? link({ editar: d.vendedorId! }) : null} />
            ))}
          </section>

          {sem && !soOMeu && sem.vendidoCentavos > 0 && (
            <section className="cartao vend-sem">
              <p>
                <b>{reais(sem.vendidoCentavos)}</b> em {sem.vendas === 1 ? "1 venda" : `${sem.vendas} vendas`} sem {vocab.responsavel.toLowerCase()} neste mês. Marque quem vendeu (em Vendas → Editar) para contar na
                meta e na comissão.
              </p>
            </section>
          )}
        </>
      )}
      {janela}
    </>
  );
}

function CartaoVendedor({ d, posicao, corrente, editar }: { d: Desempenho; posicao: number | null; corrente: boolean; editar: string | null }) {
  const pct = d.metaPct ?? 0;
  const ticket = d.vendas ? Math.round(d.vendidoCentavos / d.vendas) : 0;
  return (
    <article className={`cartao vend-cartao${d.ativo ? "" : " inativo"}`}>
      <header className="cartao-topo">
        <h2>
          {posicao && <span className="vend-pos">{posicao}º</span>} {d.nome}
          {!d.ativo && <small className="nota"> · saiu da equipe</small>}
        </h2>
        {editar && (
          <Link className="link-editar" href={editar} scroll={false}>
            Editar
          </Link>
        )}
      </header>
      <p className="grande">{reais(d.vendidoCentavos)}</p>
      {d.metaCentavos ? (
        <div className="vend-meta">
          <div className="vend-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(pct, 100)} aria-label="Meta do mês">
            <span style={{ width: `${Math.min(pct, 100)}%` }} className={pct >= 100 ? "batida" : ""} />
          </div>
          <p className="nota">
            {pct >= 100 ? (
              <b className="bom">Meta batida: {pct}% de {reais(d.metaCentavos)}</b>
            ) : (
              <>
                {pct}% de {reais(d.metaCentavos)} · faltam <b>{reais(d.faltaCentavos ?? 0)}</b>
                {corrente && d.porDiaCentavos ? ` · ${reais(d.porDiaCentavos)} por dia` : ""}
              </>
            )}
          </p>
        </div>
      ) : (
        <p className="nota">Sem meta definida.</p>
      )}
      <dl className="vend-numeros">
        <div>
          <dt>Vendas</dt>
          <dd>
            {d.vendas}
            {d.vendas ? <small> · ticket {reais(ticket)}</small> : null}
          </dd>
        </div>
        <div>
          <dt>Comissão {d.comissaoPcm ? `(${porcento(d.comissaoPcm, d.comissaoPcm % 1000 ? 1 : 0)})` : ""}</dt>
          <dd>{d.comissaoPcm ? reais(d.comissaoCentavos) : "—"}</dd>
        </div>
        <div>
          <dt>No funil</dt>
          <dd>{d.negociosAbertos === 1 ? "1 aberto" : `${d.negociosAbertos} abertos`}</dd>
        </div>
        <div>
          <dt>Conversão no mês</dt>
          <dd>{d.conversaoPct != null ? `${d.conversaoPct}% (${d.fechadosMes} de ${d.fechadosMes + d.perdidosMes})` : "—"}</dd>
        </div>
        <div>
          <dt>Tempo para fechar</dt>
          <dd title="Média dos negócios fechados nos últimos 90 dias, do dia em que entraram no funil até o fechamento">
            {d.diasParaFechar != null ? `${dias(Math.round(d.diasParaFechar))} em média` : "—"}
          </dd>
        </div>
      </dl>
    </article>
  );
}
