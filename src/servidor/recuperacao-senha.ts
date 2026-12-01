import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { obterDb } from "@/db";
import { recuperacoesSenha, sessoes, usuarios } from "@/db/schema";
import { hashSenha } from "@/lib/servidor/auth";
import { VALIDADE_TOKEN_SENHA_MS, gerarTokenSenha, hashTokenSenha } from "@/lib/servidor/token-senha";
import { enviarEmail } from "@/servidor/email";
import { freio, freioPorIp } from "@/servidor/freio";

/**
 * "Esqueci minha senha" dos clientes do painel. Nada a ver com "recuperar clientes"
 * (lib/recuperacao.ts). O cliente pede, recebe um link por e-mail, abre e define a nova senha.
 */

const FORMATO_TOKEN = /^[0-9a-f]{64}$/;

/** Endereço do link no e-mail: variável fixa e confiável, NUNCA o cabeçalho Host (envenenamento). */
function urlPublica() {
  const fixa = process.env.URL_PUBLICA?.replace(/\/+$/, "");
  if (fixa) return fixa;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3100";
}

function corpoEmail(link: string) {
  return [
    "<p>Você (ou alguém) pediu para redefinir a senha do seu painel Urutau.</p>",
    `<p><a href="${link}">Clique aqui para escolher uma nova senha</a>. O link vale por 1 hora e só funciona uma vez.</p>`,
    "<p>Se não foi você, pode ignorar este e-mail: a senha atual continua valendo.</p>",
  ].join("\n");
}

/**
 * Sempre retorna sem erro (anti-enumeração): a tela responde a mesma coisa exista conta ou não.
 * Se a conta existir, invalida pedidos pendentes dela, cria um token novo e manda o link.
 */
export async function criarPedidoRecuperacao(email: string): Promise<void> {
  const limpo = email.trim().toLowerCase().slice(0, 200);
  if (!limpo) return;
  // Freio por IP e por e-mail. Se o freio estourar, só não manda (não revela nada).
  if (!(await freioPorIp("recuperar", 20, 60 * 60)) || !(await freio(`recuperar:conta:${limpo}`, 5, 60 * 60))) return;
  const db = obterDb();
  let u: { id: string } | undefined;
  try {
    [u] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, limpo)).limit(1);
  } catch (e) {
    console.error("recuperação de senha: falha ao buscar usuário", e);
    return;
  }
  if (!u) return;
  const { cru, hash } = gerarTokenSenha();
  try {
    await db
      .update(recuperacoesSenha)
      .set({ usadoEm: new Date() })
      .where(and(eq(recuperacoesSenha.usuarioId, u.id), isNull(recuperacoesSenha.usadoEm)));
    await db.insert(recuperacoesSenha).values({ usuarioId: u.id, tokenHash: hash, expiraEm: new Date(Date.now() + VALIDADE_TOKEN_SENHA_MS) });
  } catch (e) {
    console.error("recuperação de senha: falha ao gravar token", e);
    return;
  }
  await enviarEmail(limpo, "Redefinir sua senha — Urutau", corpoEmail(`${urlPublica()}/redefinir?token=${cru}`));
}

/** Token da URL ainda serve? (existe, não usado, não expirado). Devolve a conta, ou null. */
export async function tokenValido(cru: string): Promise<{ usuarioId: string } | null> {
  if (!FORMATO_TOKEN.test(cru)) return null;
  const db = obterDb();
  let linha: { usuarioId: string; expiraEm: Date; usadoEm: Date | null } | undefined;
  try {
    [linha] = await db
      .select({ usuarioId: recuperacoesSenha.usuarioId, expiraEm: recuperacoesSenha.expiraEm, usadoEm: recuperacoesSenha.usadoEm })
      .from(recuperacoesSenha)
      .where(eq(recuperacoesSenha.tokenHash, hashTokenSenha(cru)))
      .limit(1);
  } catch (e) {
    console.error("recuperação de senha: falha ao conferir token", e);
    return null;
  }
  if (!linha || linha.usadoEm || linha.expiraEm.getTime() < Date.now()) return null;
  return { usuarioId: linha.usuarioId };
}

/**
 * Define a nova senha a partir do token. Consome o token de forma atômica (só segue se ainda estava
 * válido e sem uso), troca a senha, derruba todas as sessões da conta e limpa "senha provisória".
 * Devolve false se o token não servir mais ou a senha não respeitar o tamanho.
 */
export async function redefinirSenha(cru: string, novaSenha: string): Promise<boolean> {
  if (!FORMATO_TOKEN.test(cru)) return false;
  if (novaSenha.length < 8 || novaSenha.length > 200) return false;
  const db = obterDb();
  const hashTok = hashTokenSenha(cru);
  const senhaHash = await hashSenha(novaSenha);
  try {
    return await db.transaction(async (tx) => {
      // Marca como usado só se ainda estava não usado e não expirado: dois cliques, o segundo falha.
      const consumido = await tx
        .update(recuperacoesSenha)
        .set({ usadoEm: new Date() })
        .where(and(eq(recuperacoesSenha.tokenHash, hashTok), isNull(recuperacoesSenha.usadoEm), gt(recuperacoesSenha.expiraEm, new Date())))
        .returning({ usuarioId: recuperacoesSenha.usuarioId });
      if (consumido.length === 0) return false;
      const usuarioId = consumido[0].usuarioId;
      await tx.update(usuarios).set({ senhaHash, senhaProvisoria: false }).where(eq(usuarios.id, usuarioId));
      await tx.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
      return true;
    });
  } catch (e) {
    console.error("recuperação de senha: falha ao redefinir", e);
    return false;
  }
}
