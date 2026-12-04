import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { obterDb } from "@/db";
import { clientes } from "@/db/schema";
import { centavosParaInput } from "@/lib/dinheiro";
import { diasEntre, hoje, somarDias } from "@/lib/datas";
import { ETAPAS_ABERTAS, comissao } from "@/lib/imobiliaria";
import { pode } from "@/lib/permissoes";
import { listarNegocios, opcoesDeImoveis } from "@/lib/servidor/imobiliaria";
import { listarVendedores, vendedorDoUsuario } from "@/lib/servidor/vendedores";
import { exigirAcesso } from "@/servidor/acesso";
import { fecharNegocioAcao, moverNegocioAcao, salvarNegocioAcao } from "@/pacotes/imobiliaria-acoes";
import { type EtapaAberta, funilDoPerfil } from "@/pacotes/funil";
import { JanelaNegocio } from "@/pacotes/negocio-janela";
import { AoVivo } from "@/componentes/AoVivo";
import { Icone } from "@/componentes/Icone";
import { reais } from "@/componentes/formato";
import { pulsoDaEmpresa } from "../pulso";

export const metadata = { title: "Funil" };
export const dynamic = "force-dynamic";

const diaCurto = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/**
 * CRM: o funil de qualquer ramo. Na imobiliária tem compra/locação e imóvel; nos outros, interesse,
 * valor e vendedor. Colaborador ligado a um vendedor vê só os negócios dele.
 */
export default async function Negocios({ params, searchParams }: { params: Promise<{ empresaId: string }>; searchParams: Promise<{ novo?: string; editar?: string; tipo?: string; v?: string }> }) {
  const { empresaId } = await params;
  const sp = await searchParams;
  const ctx = await exigirAcesso(empresaId, "ver_clientes");
  const vocab = funilDoPerfil(ctx.empresa.perfil);
  const imob = vocab.imobiliaria;
  const podeLancar = pode(ctx.papel, "lancar");
  const db = obterDb();
  const hj = hoje();
  const tipo = imob && (sp.tipo === "compra" || sp.tipo === "locacao") ? sp.tipo : null;
  const [todos, imoveisOp, listaClientes, equipe, meu] = await Promise.all([
    listarNegocios(db, empresaId, somarDias(hj, -30)),
    podeLancar && imob ? opcoesDeImoveis(db, empresaId) : [],
    podeLancar && (sp.novo || sp.editar)
      ? db.select({ id: clientes.id, nome: clientes.nome }).from(clientes).where(and(eq(clientes.empresaId, empresaId), isNull(clientes.excluidoEm))).orderBy(asc(clientes.nome))
      : [],
    listarVendedores(db, empresaId),
    ctx.papel === "colaborador" ? vendedorDoUsuario(db, empresaId, ctx.usuario.id) : null,
  ]);
  // Colaborador com vendedor ligado: só os negócios dele. Os outros podem filtrar por vendedor.
  const filtroVendedor = meu ?? (sp.v && equipe.some((e) => e.id === sp.v) ? sp.v : sp.v === "sem" ? "sem" : null);
  const negocios = todos.filter((n) => (!tipo || n.tipo === tipo) && (!filtroVendedor || (filtroVendedor === "sem" ? !n.vendedorId : n.vendedorId === filtroVendedor)));
  const base = `/${empresaId}/negocios`;
  const link = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ tipo: tipo ?? undefined, v: meu ? undefined : (filtroVendedor ?? undefined), ...extra }).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${base}?${q}` : base;
  };
  const fechar = link({});
  const porEtapa = (e: string) => negocios.filter((n) => n.etapa === e);
  const abertos = negocios.filter((n) => ETAPAS_ABERTAS.includes(n.etapa));
  // Imobiliária: só compra soma (aluguel é por mês e misturar daria um número sem sentido).
  const emAberto = abertos.filter((n) => !imob || n.tipo === "compra").reduce((s, n) => s + (n.valorCentavos ?? 0), 0);
  const fechados = porEtapa("fechado");
  const perdidos = porEtapa("perdido");
  const atrasados = abertos.filter((n) => n.proximoEm && n.proximoEm < hj).length;
  const taxa = fechados.length + perdidos.length ? Math.round((fechados.length / (fechados.length + perdidos.length)) * 100) : null;
  const diasFechar = fechados.map((n) => (n.fechadoEm ? diasEntre(n.criadoEm.toISOString().slice(0, 10), n.fechadoEm) : null)).filter((d): d is number => d != null);
  const mediaFechar = diasFechar.length ? Math.round(diasFechar.reduce((s, d) => s + d, 0) / diasFechar.length) : null;
  const opcoesImoveis = imoveisOp.filter((i) => i.status === "disponivel" || i.status === "reservado").map((i) => ({ id: i.id, rotulo: `${i.codigo} · ${i.titulo}${i.bairro ? ` (${i.bairro})` : ""}` }));
  const ativos = equipe.filter((e) => e.ativo).map((e) => ({ id: e.id, nome: e.nome }));
  const responsavel = (n: (typeof todos)[number]) => n.vendedor || n.corretor;

  let janela: React.ReactNode = null;
  if (podeLancar && sp.novo)
    janela = (
      <JanelaNegocio
        titulo={imob ? "Novo interessado" : "Novo contato"}
        vocab={vocab}
        salvar={salvarNegocioAcao.bind(null, empresaId, null)}
        inicial={{ tipo: tipo ?? "compra", vendedorId: meu ?? (ativos.length === 1 ? ativos[0].id : "") }}
        hoje={hj}
        fechar={fechar}
        clientes={listaClientes}
        imoveis={opcoesImoveis}
        vendedores={ativos}
        novoCliente={`/${empresaId}/clientes`}
      />
    );
  else if (podeLancar && sp.editar) {
    const n = todos.find((x) => x.id === sp.editar && (!meu || x.vendedorId === meu));
    if (n) {
      const doImovel = imoveisOp.find((i) => i.id === n.imovelId);
      const imoveisDaJanela = doImovel && !opcoesImoveis.some((i) => i.id === doImovel.id) ? [{ id: doImovel.id, rotulo: `${doImovel.codigo} · ${doImovel.titulo}` }, ...opcoesImoveis] : opcoesImoveis;
      const doVendedor = equipe.find((e) => e.id === n.vendedorId);
      const vendedoresDaJanela = doVendedor && !doVendedor.ativo ? [...ativos, { id: doVendedor.id, nome: `${doVendedor.nome} (saiu)` }] : ativos;
      janela = (
        <JanelaNegocio
          titulo={n.cliente}
          vocab={vocab}
          salvar={salvarNegocioAcao.bind(null, empresaId, n.id)}
          inicial={{
            clienteId: n.clienteId,
            imovelId: n.imovelId ?? "",
            tipo: n.tipo,
            valor: n.valorCentavos ? centavosParaInput(n.valorCentavos) : "",
            origem: n.origem,
            corretor: n.corretor,
            vendedorId: n.vendedorId ?? "",
            procura: n.procura,
            proximoPasso: n.proximoPasso,
            proximoEm: n.proximoEm ?? "",
          }}
          hoje={hj}
          fechar={fechar}
          clientes={listaClientes}
          imoveis={imoveisDaJanela}
          vendedores={vendedoresDaJanela}
          novoCliente={`/${empresaId}/clientes`}
          edicao={{
            etapa: n.etapa,
            mover: moverNegocioAcao.bind(null, empresaId, n.id),
            fechar: fecharNegocioAcao.bind(null, empresaId, n.id),
            comissaoPadrao: n.tipo === "locacao" ? "100" : String((n.comissaoPcm ?? 6000) / 1000).replace(".", ","),
            comissaoVendedorPcm: doVendedor?.comissaoPcm ?? 0,
            nomeVendedor: doVendedor?.nome ?? null,
            whatsapp: n.telefone ? `https://wa.me/${n.telefone}` : null,
            simular:
              imob && n.tipo === "compra"
                ? `/${empresaId}/financiamento?${new URLSearchParams({ cliente: n.cliente, ...(n.valorCentavos ? { valor: centavosParaInput(n.valorCentavos) } : {}), ...(n.telefone ? { telefone: n.telefone } : {}) })}`
                : null,
          }}
        />
      );
    }
  }

  return (
    <div className="negocios">
      <header className="agenda2-topo">
        <div>
          <h1>{vocab.titulo}</h1>
          <p>
            {abertos.length} em andamento · {reais(emAberto)} {imob ? "em compras negociando" : "negociando"}
            {atrasados ? ` · ${atrasados} com próximo passo atrasado` : ""}
          </p>
        </div>
        <div className="topo-acoes">
          <AoVivo pulso={pulsoDaEmpresa.bind(null, empresaId)} />
          {imob && (
            <nav className="agenda2-chips" aria-label="Filtrar por tipo">
              <Link href={link({ tipo: undefined })} className={`agenda2-chip${!tipo ? " ativo" : ""}`}>
                Todos
              </Link>
              <Link href={link({ tipo: "compra" })} className={`agenda2-chip${tipo === "compra" ? " ativo" : ""}`}>
                Compra
              </Link>
              <Link href={link({ tipo: "locacao" })} className={`agenda2-chip${tipo === "locacao" ? " ativo" : ""}`}>
                Locação
              </Link>
            </nav>
          )}
          {podeLancar && (
            <Link className="botao" href={link({ novo: "1" })} scroll={false}>
              {vocab.novo}
            </Link>
          )}
        </div>
      </header>

      {!meu && equipe.length > 0 && (
        <nav className="agenda2-chips funil-vendedores" aria-label={`Filtrar por ${vocab.responsavel.toLowerCase()}`}>
          <Link href={link({ v: undefined })} className={`agenda2-chip${!filtroVendedor ? " ativo" : ""}`}>
            Todos
          </Link>
          {equipe
            .filter((e) => e.ativo || todos.some((n) => n.vendedorId === e.id))
            .map((e) => (
              <Link key={e.id} href={link({ v: e.id })} className={`agenda2-chip${filtroVendedor === e.id ? " ativo" : ""}`}>
                {e.nome}
              </Link>
            ))}
          {todos.some((n) => !n.vendedorId) && (
            <Link href={link({ v: "sem" })} className={`agenda2-chip${filtroVendedor === "sem" ? " ativo" : ""}`}>
              Sem {vocab.responsavel.toLowerCase()}
            </Link>
          )}
        </nav>
      )}

      {!todos.length && (
        <section className="cartao funil-comeco">
          <h2>Seu funil começa aqui</h2>
          <p>
            Cada pessoa que mandou mensagem, ligou ou passou na loja vira um card. Você vê em que etapa ela está, quem está atendendo, qual o próximo passo e,
            quando fechar, a venda entra sozinha nas {imob ? "receitas" : "vendas"} com o {vocab.responsavel.toLowerCase()}.
          </p>
          {!equipe.length && pode(ctx.papel, "gerenciar") && (
            <p>
              <Link href={`/${empresaId}/vendedores`}>Cadastre a sua equipe</Link> para ver quanto cada um vendeu, quanto falta para a meta e quanto ganhou.
            </p>
          )}
        </section>
      )}

      <div className="funil" role="list" aria-label="Etapas do funil">
        {ETAPAS_ABERTAS.map((e) => {
          const etapa = vocab.etapas[e as EtapaAberta];
          const lista = porEtapa(e);
          const soma = lista.reduce((s, n) => s + (n.valorCentavos ?? 0), 0);
          return (
            <section key={e} className={`funil-coluna etapa-col-${e}`} role="listitem" aria-label={etapa.nome}>
              <header>
                <span>
                  <strong>{etapa.nome}</strong>
                  <small>{etapa.dica}</small>
                </span>
                <span className="funil-conta">{lista.length}</span>
              </header>
              {soma > 0 && <p className="funil-soma">{reais(soma)}</p>}
              <ul>
                {lista.map((n) => {
                  const parado = diasEntre(n.etapaDesde.toISOString().slice(0, 10), hj);
                  const atrasado = n.proximoEm && n.proximoEm < hj;
                  const card = (
                    <>
                      <span className="funil-topo">
                        <strong>{n.cliente}</strong>
                        {imob && <span className={`funil-tipo ${n.tipo}`}>{n.tipo === "locacao" ? "Alugar" : "Comprar"}</span>}
                      </span>
                      {n.imovelCodigo ? (
                        <small className="funil-imovel">
                          <Icone nome="predio" /> {n.imovelCodigo} · {n.imovelTitulo}
                        </small>
                      ) : n.procura ? (
                        <small className="funil-imovel">
                          <Icone nome="busca" /> {n.procura}
                        </small>
                      ) : null}
                      {n.valorCentavos ? <b className="funil-valor">{reais(n.valorCentavos)}</b> : null}
                      {n.proximoPasso && (
                        <span className={`funil-passo${atrasado ? " atrasado" : ""}`}>
                          {n.proximoPasso}
                          {n.proximoEm ? ` · ${n.proximoEm === hj ? "hoje" : diaCurto(n.proximoEm)}` : ""}
                        </span>
                      )}
                      <span className="funil-pe">
                        <span>{[responsavel(n), n.origem].filter(Boolean).join(" · ")}</span>
                        <span className={parado > 14 ? "parado" : ""}>{parado === 0 ? "hoje" : `${parado}d na etapa`}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={n.id}>
                      {podeLancar ? (
                        <Link href={link({ editar: n.id })} scroll={false} className="funil-card">
                          {card}
                        </Link>
                      ) : (
                        <div className="funil-card">{card}</div>
                      )}
                    </li>
                  );
                })}
                {!lista.length && <li className="funil-vazio">Ninguém nesta etapa</li>}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="cartao funil-resultado" aria-label="Últimos 30 dias">
        <header className="cartao-topo">
          <h2>Últimos 30 dias</h2>
          <span className="nota">
            {[taxa != null ? `${taxa}% dos decididos foram fechados` : null, mediaFechar != null ? `levou em média ${mediaFechar === 1 ? "1 dia" : `${mediaFechar} dias`} para fechar` : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </header>
        <div className="funil-fim">
          <div>
            <h3>
              Fechados <span className="funil-conta bom">{fechados.length}</span>
            </h3>
            <ul>
              {fechados.slice(0, 6).map((n) => (
                <li key={n.id}>
                  <span>
                    <strong>{n.cliente}</strong>
                    <small>{[n.imovelCodigo ? `${n.imovelCodigo} · ${n.imovelTitulo}` : imob ? (n.tipo === "locacao" ? "Locação" : "Compra") : n.procura, responsavel(n)].filter(Boolean).join(" · ")}</small>
                  </span>
                  <b>{n.valorCentavos ? reais(imob && n.tipo !== "locacao" ? comissao(n.valorCentavos, n.comissaoPcm ?? 6000) : n.valorCentavos) : "—"}</b>
                </li>
              ))}
              {!fechados.length && <li className="vazio">Nenhum ainda.</li>}
            </ul>
          </div>
          <div>
            <h3>
              Perdidos <span className="funil-conta">{perdidos.length}</span>
            </h3>
            <ul>
              {perdidos.slice(0, 6).map((n) => (
                <li key={n.id}>
                  <span>
                    <strong>{n.cliente}</strong>
                    <small>{[n.motivoPerda, responsavel(n)].filter(Boolean).join(" · ")}</small>
                  </span>
                </li>
              ))}
              {!perdidos.length && <li className="vazio">Nenhum.</li>}
            </ul>
          </div>
        </div>
      </section>
      {janela}
    </div>
  );
}
