import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança em todas as respostas.
 * - Ninguém coloca o painel dentro de um iframe de outro site (clickjacking: um site falso por cima
 *   do botão "Excluir" ou "Ativar"). O painel não é incorporado em lugar nenhum.
 * - O navegador não adivinha o tipo de arquivo, não manda o endereço completo para outros sites e
 *   não libera câmera, microfone ou localização.
 */
const SEGURANCA = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2"],
  // Não anuncia "X-Powered-By: Next.js".
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SEGURANCA }];
  },
};

export default nextConfig;
