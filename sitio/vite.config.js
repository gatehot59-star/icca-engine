import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Dos páginas: la portada y la Prueba de 8, que queda en /prueba/.
const pagina = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist",
    rollupOptions: { input: { main: pagina("./index.html"), prueba: pagina("./prueba/index.html") } },
  },
});
