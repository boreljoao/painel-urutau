/**
 * O mesmo código roda em dois lugares, cada um com o seu banco:
 * - o painel de verdade (sem PAINEL_MODO): empresas reais, sem /demo e sem limpeza de demos;
 * - a demonstração (PAINEL_MODO=demo): banco só de exemplos, que se apagam sozinhos.
 * O padrão é o painel de verdade: esquecer a variável nunca liga a limpeza num banco real.
 */
export const modoDemo = () => process.env.PAINEL_MODO === "demo";

const semBarra = (u: string) => u.replace(/\/+$/, "");

/** Endereço da demonstração, para onde o painel de verdade manda quem quer ver um exemplo. */
export const urlDemo = () => semBarra(process.env.PAINEL_URL_DEMO || "https://painel-urutau.vercel.app");

/** Endereço do painel de verdade, para onde a demonstração manda quem quer criar conta ou entrar. Vazio = não configurado. */
export const urlReal = () => semBarra(process.env.PAINEL_URL_REAL || "");

/** A Central da Urutau (app interno): cadastrar contrato e dar baixa em cobrança são feitos lá. */
export const urlCentral = () => semBarra(process.env.CENTRAL_URL || "https://app-urutau.vercel.app");
