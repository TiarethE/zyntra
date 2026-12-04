import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Se compila dentro de interfaz/estatico: FastAPI lo sirve tal cual y
// `python -m interfaz` no necesita Node. En desarrollo (`npm run dev`) las
// llamadas a la API y al WebSocket se reenvían al servidor de Python.
export default defineConfig({
  base: "/estatico/",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: { chunkSizeWarningLimit: 800, outDir: "../interfaz/estatico", emptyOutDir: true, assetsDir: "assets" },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/ws": { target: "ws://127.0.0.1:8000", ws: true },
    },
  },
});
