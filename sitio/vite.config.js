import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { BO } from "./src/bolivia.js";

// /bo/: la misma app con su propio index.html (título, descripción, idioma, canónica y texto estático de Bolivia), para que
// nginx la sirva como carpeta sin tocar su configuración. El texto sale de bolivia.js: buscadores y vistas previas leen lo mismo.
function paginaBolivia() {
  return {
    name: "pagina-bolivia",
    apply: "build",
    closeBundle() {
      const html = readFileSync("dist/index.html", "utf8");
      const { title: t, desc: d } = BO.meta;
      const ent = BO.entidades.items.map((x) => `<li>${x.name} (${x.plazo}): ${x.body} ${x.price}.</li>`).join("");
      const pre = BO.precios.items.map((x) => `<li>${x.name}, ${x.who.toLowerCase()}: ${x.body} ${x.price}</li>`).join("");
      const estatico = `<div id="root">
      <main style="max-width:56rem;margin:0 auto;padding:2rem 1rem;font-family:system-ui,sans-serif;line-height:1.5">
        <h1>${BO.hero.h1}</h1>
        <p>${BO.hero.sub}</p>
        <h2>${BO.entidades.title}</h2>
        <ul>${ent}</ul>
        <p>${BO.entidades.note}</p>
        <h2>${BO.precios.title}</h2>
        <ul>${pre}</ul>
        <p>${BO.contacto.body} <a href="mailto:contacto@icca-engine.com">contacto@icca-engine.com</a></p>
        <p>${BO.disclaimer}</p>
      </main>
    </div>`;
      const bo = html
        .replace('<html lang="es">', '<html lang="es-BO">')
        .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${d}`)
        .replace(/(<link rel="canonical" href=")[^"]*/, "$1https://icca-engine.com/bo/")
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${t}`)
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${d}`)
        .replace(/(<meta property="og:url" content=")[^"]*/, "$1https://icca-engine.com/bo/")
        .replace(/(<meta property="og:locale" content=")[^"]*/, "$1es_BO")
        .replace(/<div id="root">[\s\S]*?<\/main>\s*<\/div>/, estatico);
      if (!bo.includes("https://icca-engine.com/bo/") || !bo.includes(BO.hero.h1)) throw new Error("pagina-bolivia: no se pudo armar el index.html de Bolivia");
      mkdirSync("dist/bo", { recursive: true });
      writeFileSync("dist/bo/index.html", bo);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), paginaBolivia()],
  build: { outDir: "dist" },
});
