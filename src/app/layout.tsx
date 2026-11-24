import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { modoDemo, urlDemo, urlReal } from "@/lib/ambiente";
import { SCRIPT_TEMA } from "@/componentes/tema";

const texto = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fonte" });

const demo = modoDemo();
const nome = demo ? "Painel Urutau · Demonstração" : "Painel Urutau";
const descricao = "O painel de gestão da sua empresa: vendas, clientes, WhatsApp e financeiro num lugar só.";
const endereco = demo ? urlDemo() : urlReal();

export const metadata: Metadata = {
  title: { default: nome, template: `%s · ${nome}` },
  description: descricao,
  applicationName: "Painel Urutau",
  ...(endereco ? { metadataBase: new URL(endereco) } : {}),
  openGraph: { title: nome, description: descricao, siteName: "Painel Urutau", locale: "pt_BR", type: "website" },
  appleWebApp: { capable: true, title: "Painel", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f1f2ef",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={texto.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
