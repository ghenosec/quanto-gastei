import type { NextConfig } from "next";

const unusedPdfModule = "./src/lib/empty-module.ts";

const nextConfig: NextConfig = {
  // Sem servidor: o build gera arquivos estáticos que funcionam sem internet.
  output: "export",
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
    // O jsPDF importa estes pacotes só para recursos que não usamos.
    // Fora do pacote, o aplicativo instala mais rápido no celular.
    resolveAlias: {
      html2canvas: unusedPdfModule,
      dompurify: unusedPdfModule,
      canvg: unusedPdfModule,
    },
  },
};

export default nextConfig;
