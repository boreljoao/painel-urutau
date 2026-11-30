"use client";

import { useEffect, useState } from "react";

/** Modo claro ou escuro, guardado neste aparelho. O script do layout aplica antes de a tela aparecer. */
export function BotaoTema({ className = "" }: { className?: string }) {
  const [escuro, setEscuro] = useState(false);
  // Há dois botões (lateral e barra do celular): os dois acompanham o tema da página.
  useEffect(() => {
    const raiz = document.documentElement;
    const ler = () => setEscuro(raiz.dataset.tema === "escuro");
    ler();
    const obs = new MutationObserver(ler);
    obs.observe(raiz, { attributes: true, attributeFilter: ["data-tema"] });
    return () => obs.disconnect();
  }, []);
  const trocar = () => {
    const novo = !escuro;
    if (novo) document.documentElement.dataset.tema = "escuro";
    else delete document.documentElement.dataset.tema;
    try {
      localStorage.setItem("tema", novo ? "escuro" : "claro");
    } catch {
      // Navegador sem armazenamento: vale só até recarregar.
    }
  };
  return (
    <button type="button" className={`botao-tema ${className}`} onClick={trocar} aria-pressed={escuro} aria-label={escuro ? "Usar modo claro" : "Usar modo escuro"}>
      <svg viewBox="0 0 24 24" className="ic" aria-hidden="true">
        {escuro ? (
          <path d="M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        )}
      </svg>
      <span>{escuro ? "Modo claro" : "Modo escuro"}</span>
    </button>
  );
}
