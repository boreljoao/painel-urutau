import type { MetadataRoute } from "next";
import { modoDemo } from "@/lib/ambiente";

/** Instalar o painel na tela inicial do celular, abrindo em tela cheia. */
export default function manifest(): MetadataRoute.Manifest {
  const demo = modoDemo();
  return {
    name: demo ? "Painel Urutau · Demonstração" : "Painel Urutau",
    short_name: "Painel",
    description: "O painel de gestão da sua empresa: vendas, clientes, WhatsApp e financeiro num lugar só.",
    lang: "pt-BR",
    start_url: demo ? "/demo" : "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f1f2ef",
    theme_color: "#141B34",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
