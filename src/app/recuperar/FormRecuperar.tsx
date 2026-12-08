"use client";

import { useActionState } from "react";
import { pedirRecuperacao } from "../acoes";

export function FormRecuperar() {
  const [estado, enviar, pendente] = useActionState(pedirRecuperacao, {});
  if (estado.ok)
    return (
      <p role="status" className="nota">
        {estado.ok}
      </p>
    );
  return (
    <form action={enviar} className="entrar-form">
      <label className="campo">
        <span>E-mail</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={estado.valores?.email ?? ""} />
      </label>
      {/* Campo escondido: gente não vê nem preenche; robô de formulário preenche. */}
      <input name="site" type="text" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: "-9999px" }} />
      {estado.erros?._ && (
        <p role="alert" className="erro">
          {estado.erros._}
        </p>
      )}
      <button className="botao" disabled={pendente}>
        {pendente ? "Enviando…" : "Enviar link"}
      </button>
    </form>
  );
}
