import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

// /bo/: la misma app con su propio index.html (título, descripción, idioma y canónica de Bolivia), para que nginx la sirva
// como carpeta sin tocar su configuración.
function paginaBolivia() {
  return {
    name: "pagina-bolivia",
    apply: "build",
    closeBundle() {
      const html = readFileSync("dist/index.html", "utf8");
      const t = "ICCA Engine Bolivia · Verificación técnica de asistentes con IA";
      const d = "Verificación técnica independiente de asistentes virtuales, bots y agentes de inteligencia artificial para entidades públicas y empresas de Bolivia. Acta con evidencia y precios en bolivianos.";
      const bo = html
        .replace('<html lang="es">', '<html lang="es-BO">')
        .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${d}`)
        .replace(/(<link rel="canonical" href=")[^"]*/, "$1https://icca-engine.com/bo/")
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${t}`)
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${d}`)
        .replace(/(<meta property="og:url" content=")[^"]*/, "$1https://icca-engine.com/bo/")
        .replace(/(<meta property="og:locale" content=")[^"]*/, "$1es_BO");
      if (bo === html || !bo.includes("https://icca-engine.com/bo/")) throw new Error("pagina-bolivia: no se pudieron cambiar los metadatos");
      mkdirSync("dist/bo", { recursive: true });
      writeFileSync("dist/bo/index.html", bo);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), paginaBolivia()],
  build: { outDir: "dist" },
});
