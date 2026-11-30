import Link from "next/link";
import { modoDemo, urlDemo } from "@/lib/ambiente";
import { exigirUsuario } from "@/lib/servidor/auth";
import { BoasVindas } from "@/pacotes/BoasVindas";

export const metadata = { title: "Crie o painel do seu negócio" };
export const dynamic = "force-dynamic";

export default async function NovaEmpresa() {
  await exigirUsuario();
  return (
    <main className="cp-pagina">
      <Link className="cp-marca" href="/">
        <span className="marca-sinal" aria-hidden>U</span> Urutau
      </Link>
      <BoasVindas urlExemplo={modoDemo() ? "/demo" : `${urlDemo()}/demo`} />
    </main>
  );
}
