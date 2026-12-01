import Link from "next/link";
import { redirect } from "next/navigation";
import { modoDemo, urlReal } from "@/lib/ambiente";
import { obterUsuarioAtual } from "@/lib/servidor/auth";
import { FormRecuperar } from "./FormRecuperar";
import { RodapeLegal } from "../legal";

export const metadata = { title: "Esqueci minha senha" };

export default async function Recuperar() {
  // Na demonstração não há recuperação: isso é no painel de verdade.
  if (modoDemo() && urlReal()) redirect(`${urlReal()}/recuperar`);
  if (await obterUsuarioAtual()) redirect("/");
  return (
    <main className="entrar">
      <section className="entrar-cartao" aria-labelledby="recuperar-titulo">
        <span className="marca-sinal entrar-sinal" aria-hidden>
          P
        </span>
        <h1 id="recuperar-titulo">Esqueci minha senha</h1>
        <p className="nota">Informe o e-mail da sua conta e enviamos um link para criar uma nova senha.</p>
        <FormRecuperar />
        <p className="nota entrar-troca">
          Lembrou? <Link className="link" href="/entrar">Voltar para entrar</Link>
        </p>
      </section>
      <RodapeLegal />
    </main>
  );
}
