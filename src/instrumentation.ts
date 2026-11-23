import type { Instrumentation } from "next";

/**
 * Erros do servidor vão para a tabela erros_app (tela Erros da Central), além do log da Vercel.
 * A demonstração grava no banco dela, como "painel-demo". Registrar nunca derruba nada.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { montarErro } = await import("@/lib/erros");
    const erro = montarErro(process.env.PAINEL_MODO === "demo" ? "painel-demo" : "painel", err, request.method, context);
    if (!erro) return;
    const [{ obterDb }, { registrarErro }] = await Promise.all([import("@/db"), import("@/lib/servidor/erros")]);
    await registrarErro(obterDb(), erro);
  } catch (falha) {
    console.error("Não deu para registrar o erro em erros_app:", falha instanceof Error ? falha.message : falha);
  }
};
