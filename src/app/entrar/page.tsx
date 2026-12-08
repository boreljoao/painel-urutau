import Link from "next/link";
import { redirect } from "next/navigation";
import { modoDemo, urlDemo, urlReal } from "@/lib/ambiente";
import { obterUsuarioAtual } from "@/lib/servidor/auth";
import { FormEntrar } from "./FormEntrar";
import { RodapeLegal } from "../legal";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ redefinida?: string }> }) {
  // Na demonstração ninguém cria conta nem entra: isso é no painel de verdade.
  if (modoDemo() && urlReal()) redirect(`${urlReal()}/entrar`);
  if (await obterUsuarioAtual()) redirect("/");
  const { redefinida } = await searchParams;
  return (
    <main className="entrar">
      <section className="entrar-cartao" aria-labelledby="entrar-titulo">
        <span className="marca-sinal entrar-sinal" aria-hidden>
          P
        </span>
        <h1 id="entrar-titulo">Entrar no painel</h1>
        <p className="nota">Use o seu e-mail e a sua senha.</p>
        {redefinida && (
          <p role="status" className="nota">Senha redefinida. Entre com a senha nova.</p>
        )}
        <FormEntrar />
        <p className="nota entrar-troca">
          Ainda não tem conta? <Link className="link" href="/cadastrar">Criar conta</Link>
        </p>
        <p className="nota entrar-troca">
          Quer olhar antes? {modoDemo() ? <Link className="link" href="/demo">Ver um painel de exemplo</Link> : <a className="link" href={`${urlDemo()}/demo`}>Ver um painel de exemplo</a>}
        </p>
      </section>
      <RodapeLegal />
    </main>
  );
}
