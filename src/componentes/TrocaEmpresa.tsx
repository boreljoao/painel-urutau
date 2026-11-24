"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icone } from "./Icone";

export interface EmpresaDoMenu {
  id: string;
  nome: string;
  ramo: string;
  cor: string;
}

/**
 * Troca de empresa sem voltar para a lista: mostra a atual e abre as outras de que a pessoa é
 * membro. Fecha sozinho ao trocar de tela.
 */
export function TrocaEmpresa({ atual, outras }: { atual: EmpresaDoMenu; outras: EmpresaDoMenu[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const caminho = usePathname();
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [caminho]);
  useEffect(() => {
    const fechar = (e: MouseEvent | KeyboardEvent) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("click", fechar);
    document.addEventListener("keydown", fechar);
    return () => {
      document.removeEventListener("click", fechar);
      document.removeEventListener("keydown", fechar);
    };
  }, []);
  const sinal = (e: EmpresaDoMenu) => (
    <span className="marca-sinal" style={{ background: e.cor }} aria-hidden>
      {e.nome[0]}
    </span>
  );
  if (!outras.length)
    return (
      <Link className="marca" href="/">
        {sinal(atual)}
        <span>{atual.nome}</span>
      </Link>
    );
  return (
    <details ref={ref} className="troca-empresa">
      <summary className="marca" aria-label={`${atual.nome}: trocar de empresa`}>
        {sinal(atual)}
        <span>
          {atual.nome}
          <small>{atual.ramo}</small>
        </span>
        <svg viewBox="0 0 24 24" className="ic troca-seta" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </summary>
      <div className="troca-lista" role="menu">
        <p>Trocar de empresa</p>
        {outras.map((e) => (
          <Link key={e.id} href={`/${e.id}`} role="menuitem">
            {sinal(e)}
            <span>
              {e.nome}
              <small>{e.ramo}</small>
            </span>
          </Link>
        ))}
        <Link href="/" className="troca-todas" role="menuitem">
          <Icone nome="seta" /> Ver todas
        </Link>
      </div>
    </details>
  );
}
