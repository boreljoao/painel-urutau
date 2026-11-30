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
export function TrocaEmpresa({ atual, outras, lateral = false }: { atual: EmpresaDoMenu; outras: EmpresaDoMenu[]; lateral?: boolean }) {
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
  const nome = (e: EmpresaDoMenu) => (
    <span>
      {e.nome}
      <small>{e.ramo}</small>
    </span>
  );
  if (!outras.length)
    return (
      <Link className="marca" href="/">
        {sinal(atual)}
        {nome(atual)}
      </Link>
    );
  // Na lateral, com poucas empresas, as outras ficam à vista: trocar é um clique, sem abrir menu.
  if (lateral && outras.length <= 3)
    return (
      <nav className="troca-fixa" aria-label="Suas empresas">
        <span className="marca" aria-current="true">
          {sinal(atual)}
          {nome(atual)}
        </span>
        <div className="troca-fixa-outras">
          {outras.map((e) => (
            <Link key={e.id} href={`/${e.id}`} title={`Ir para ${e.nome} (${e.ramo})`}>
              {sinal(e)}
              {nome(e)}
              <Icone nome="seta" />
            </Link>
          ))}
          <Link href="/nova-empresa" className="troca-nova">
            <span className="marca-sinal troca-mais" aria-hidden>
              +
            </span>
            <span>Criar outra empresa</span>
          </Link>
        </div>
      </nav>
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
        <Link href="/nova-empresa" className="troca-todas" role="menuitem">
          <span className="marca-sinal troca-mais" aria-hidden>
            +
          </span>
          Criar outra empresa
        </Link>
        <Link href="/" className="troca-todas" role="menuitem">
          <Icone nome="seta" /> Ver todas
        </Link>
      </div>
    </details>
  );
}
