import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/app";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Anote seus gastos falando ou digitando e veja quanto gastou.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f2e6",
    theme_color: "#1f4d3a",
    categories: ["finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Falar despesa", url: "/falar/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Adicionar despesa", url: "/adicionar/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
