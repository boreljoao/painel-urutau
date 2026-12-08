"use client";

import { useActionState } from "react";
import { redefinir } from "../acoes";

export function FormRedefinir({ token }: { token: string }) {
  const [estado, enviar, pendente] = useActionState(redefinir, {});
  return (
    <form action={enviar} className="entrar-form">
      <input name="token" type="hidden" value={token} readOnly />
      <label className="campo">
        <span>Nova senha</span>
        <input name="senha" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      {estado.erros?.senha && <p className="erro">{estado.erros.senha}</p>}
      <label className="campo">
        <span>Repita a nova senha</span>
        <input name="senha2" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      {estado.erros?.senha2 && <p className="erro">{estado.erros.senha2}</p>}
      {estado.erros?._ && (
        <p role="alert" className="erro">
          {estado.erros._}
        </p>
      )}
      <button className="botao" disabled={pendente}>
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
