import Link from "next/link";
import { redirect } from "next/navigation";
import { modoDemo, urlReal } from "@/lib/ambiente";
import { obterUsuarioAtual } from "@/lib/servidor/auth";
import { tokenValido } from "@/servidor/recuperacao-senha";
import { FormRedefinir } from "./FormRedefinir";
import { RodapeLegal } from "../legal";

export const metadata = { title: "Redefinir senha" };

export default async function Redefinir({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (modoDemo() && urlReal()) redirect(`${urlReal()}/redefinir`);
  if (await obterUsuarioAtual()) redirect("/");
  const { token = "" } = await searchParams;
  const valido = await tokenValido(token);
  return (
    <main className="entrar">
      <section className="entrar-cartao" aria-labelledby="redefinir-titulo">
        <span className="marca-sinal entrar-sinal" aria-hidden>
          P
        </span>
        <h1 id="redefinir-titulo">Nova senha</h1>
        {valido ? (
          <>
            <p className="nota">Escolha uma senha nova para a sua conta.</p>
            <FormRedefinir token={token} />
          </>
        ) : (
          <>
            <p className="nota">Este link não vale mais: ele expira em 1 hora e só funciona uma vez.</p>
            <p className="nota entrar-troca">
              <Link className="link" href="/recuperar">Pedir um novo link</Link>
            </p>
          </>
        )}
      </section>
      <RodapeLegal />
    </main>
  );
}
