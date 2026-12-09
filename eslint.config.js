// eslint.config.js — análisis estático del panel (npm run lint)
//
// Qué busca, y por qué estas reglas y no un preset enorme: las que atrapan
// errores de verdad en este código, sin pelear con el estilo (para eso no hay
// discusión que valga la pena automatizar aquí).
//
//  - las de `js.configs.recommended`: variables sin usar, código inalcanzable,
//    `case` sin `break`, promesas mal formadas;
//  - las de `eslint-plugin-vue` para los .vue: props sin tipo, claves `v-for`
//    que faltan, atributos duplicados, directivas mal escritas. Esto último es
//    lo que más vale: una directiva con un typo (`v-fi` en vez de `v-if`) no
//    rompe el build, se ignora en silencio.
//
// `eqeqeq` queda en "smart": permite `!= null`, que es el único caso donde la
// comparación laxa es la herramienta correcta (ni null ni undefined), y marca
// el resto.
import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import globals from "globals";

export default [
    { ignores: ["dist/**", "node_modules/**"] },

    js.configs.recommended,
    ...vue.configs["flat/recommended"],

    {
        // El panel corre en el navegador: window, document, fetch, localStorage
        files: ["js/**/*.js", "js/**/*.vue", "public/js/**/*.js"],
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: "module",
            globals: { ...globals.browser },
        },
        rules: {
            eqeqeq: ["error", "smart"],
            "no-var": "error",
            "prefer-const": "error",
            "no-console": ["error", { allow: ["error", "warn"] }],
            // El nombre de un componente de una sola palabra choca con una
            // etiqueta HTML futura; aquí todos son de una palabra a propósito
            // (Tabla, Alerta) y van siempre dentro de otro componente.
            "vue/multi-word-component-names": "off",
            // Esta aplicación arma el marcado a mano, con sus clases de
            // Bootstrap: el orden de los atributos no aporta nada.
            "vue/attributes-order": "off",
            "vue/max-attributes-per-line": "off",
            "vue/singleline-html-element-content-newline": "off",
            "vue/html-indent": "off",
            "vue/html-self-closing": "off",
            "vue/html-closing-bracket-newline": "off",
            "vue/multiline-html-element-content-newline": "off",
        },
    },

    {
        // Los guiones de verificación corren en Node, PERO llevan dentro código
        // del navegador: lo que va en un page.evaluate(() => ...) lo ejecuta
        // Chromium, así que ahí document y window existen de verdad. De ahí los
        // dos juegos de globales.
        files: ["scripts/**/*.mjs", "vite.config.js", "eslint.config.js"],
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: "module",
            globals: { ...globals.node, ...globals.browser },
        },
        rules: {
            eqeqeq: ["error", "smart"],
            "no-var": "error",
            "prefer-const": "error",
        },
    },
];
