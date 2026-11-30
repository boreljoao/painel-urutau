"use client";

/** Abre a janela de impressão do navegador; lá a pessoa escolhe "Salvar como PDF". */
export function Imprimir() {
  return (
    <button type="button" className="botao" onClick={() => window.print()}>
      Baixar PDF
    </button>
  );
}
