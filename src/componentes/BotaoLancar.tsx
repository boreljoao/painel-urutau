import { obterDb } from "@/db";
import { hoje } from "@/lib/datas";
import { pode } from "@/lib/permissoes";
import { opcoesDeClientes } from "@/lib/servidor/clientes";
import { listarCategorias, listarFontes } from "@/lib/servidor/lancamentos";
import { listarVendedores, vendedorDoUsuario } from "@/lib/servidor/vendedores";
import { lancarDespesa, lancarVenda } from "@/app/[empresaId]/acoes";
import { exigirAcesso } from "@/servidor/acesso";
import { Lancar } from "./lancar";

/** Carrega fontes, categorias e clientes e mostra o botão "Lançar" (só para quem pode lançar). */
export async function BotaoLancar({ empresaId, inicial }: { empresaId: string; inicial?: "venda" | "despesa" }) {
  const { papel, usuario } = await exigirAcesso(empresaId);
  if (!pode(papel, "lancar")) return null;
  const db = obterDb();
  const [fontes, categorias, clientes, vendedores, meu] = await Promise.all([
    listarFontes(empresaId),
    listarCategorias(empresaId),
    opcoesDeClientes(db, empresaId),
    listarVendedores(db, empresaId, { soAtivos: true }),
    vendedorDoUsuario(db, empresaId, usuario.id),
  ]);
  return (
    <Lancar
      inicial={inicial}
      hoje={hoje()}
      fontes={fontes.map((f) => ({ id: f.id, nome: f.nome }))}
      categorias={categorias.map((c) => ({ id: c.id, nome: c.nome }))}
      clientes={clientes.map((c) => ({ id: c.id, nome: c.nome }))}
      lancarVenda={lancarVenda.bind(null, empresaId)}
      lancarDespesa={lancarDespesa.bind(null, empresaId)}
      vendedores={vendedores.map((v) => ({ id: v.id, nome: v.nome }))}
      vendedorPadrao={meu}
    />
  );
}
