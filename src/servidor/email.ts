import "server-only";

/**
 * Envio de e-mail pela Resend (REST). A chave fica na variável de ambiente, nunca no código.
 * Uma falha no envio nunca derruba o fluxo: o pedido de recuperação responde igual de qualquer jeito
 * (senão o tempo de resposta diria quais e-mails têm conta).
 */

const remetente = () => process.env.EMAIL_REMETENTE || "Urutau <nao-responda@urutau.io>";

export async function enviarEmail(para: string, assunto: string, html: string): Promise<void> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) {
    // Sem chave: em dev mostra o conteúdo no console (dá para testar o fluxo); em prod só registra.
    if (process.env.NODE_ENV === "production") console.error("RESEND_API_KEY ausente: e-mail não enviado para", para);
    else console.log(`\n[e-mail dev] para=${para}\nassunto=${assunto}\n${html}\n`);
    return;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
      body: JSON.stringify({ from: remetente(), to: para, subject: assunto, html }),
    });
    if (!r.ok) console.error("Resend recusou o e-mail:", r.status, await r.text().catch(() => ""));
  } catch (e) {
    console.error("Falha ao enviar e-mail:", e);
  }
}
