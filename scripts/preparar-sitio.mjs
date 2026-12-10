// Escribe en dist/ la configuración del despliegue: la URL de la API de
// administración (y, si se define, la de la tienda). Lo usan el workflow de
// GitHub Pages y Netlify (ver netlify.toml), así que los dos publican
// exactamente lo mismo.
//
// POR QUÉ ESTO ES UN ARCHIVO Y NO UN `node -e` EN EL COMANDO DEL BUILD: lo
// intenté así y Netlify falló. El JavaScript llevaba comillas invertidas
// dentro de un `node -e "..."`, y la shell las interpreta como sustitución de
// comandos: intentaba ejecutar `fs` como si fuera un programa. En un archivo no
// hay dos niveles de comillas que negociar, y además se puede probar.
import { readFileSync, writeFileSync } from "node:fs";

const CONFIG = "dist/js/config.js";

// Se lee directamente en vez de preguntar si existe y leer después: son dos
// operaciones donde cabe una, y el error cubre también el caso de que exista y
// no se pueda leer.
let base;
try {
    base = readFileSync(CONFIG, "utf8");
} catch (error) {
    throw new Error(`No se pudo leer ${CONFIG}: corre primero "npm run build"`, { cause: error });
}

const urlValida = (nombre, valor) => {
    if (!/^https:\/\/[^\s"'<>]+$/.test(valor)) {
        throw new Error(`${nombre} debe ser una URL https sin comillas ni espacios`);
    }
    return valor;
};

// Sin ADMIN_API_URL el panel no falla en silencio: la pantalla de ingreso avisa
// que falta configurar la API.
const API = (process.env.ADMIN_API_URL ?? "").trim();
// Opcional: el enlace "Ir a la tienda en línea" del menú.
const TIENDA = (process.env.TIENDA_URL ?? "").trim();

const lineas = [base.trimEnd(), ""];

if (API) {
    lineas.push(`window.ADMIN_API_URL = ${JSON.stringify(urlValida("ADMIN_API_URL", API))};`);
    console.log(`✔ API configurada: ${API}`);
} else {
    console.log("• Sin ADMIN_API_URL: el ingreso avisará que falta configurar la API");
}

if (TIENDA) {
    lineas.push(`window.TIENDA_URL = ${JSON.stringify(urlValida("TIENDA_URL", TIENDA))};`);
    console.log(`✔ Tienda: ${TIENDA}`);
}

writeFileSync(CONFIG, `${lineas.join("\n")}\n`);
console.log(`✔ ${CONFIG} listo`);
