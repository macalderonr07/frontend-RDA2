// vite.config.js — el panel pasa a construirse con Vite para poder escribir
// componentes Vue (SFC). Dos cosas que NO pueden cambiar:
//
//  - Las rutas son relativas (base "./"): GitHub Pages lo sirve en
//    /frontend-RDA2/, y hoy funciona sin build justamente por ser relativas.
//  - js/config.js y js/tema-inicial.js salen de public/ y se copian TAL CUAL:
//    el workflow de publicacion sobrescribe config.js con la URL de la API
//    (vars.ADMIN_API_URL) despues de construir, y tema-inicial.js tiene que
//    correr antes del primer pintado para no mostrar el tema claro un instante.
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
    base: "./",
    plugins: [vue()],
    build: { outDir: "dist", emptyOutDir: true, sourcemap: false },
});
