// js/vue/layout.js
// Estado del marco: la ruta actual, para que el menu sepa que resaltar.
//
// Por que un ref y no preguntarle al router: el menu se monta UNA vez y vive
// mientras haya sesion, asi que necesita enterarse de cada navegacion sin
// volver a montarse. app.js actualiza este ref cuando el router avisa.
import { ref } from "vue";

export const rutaActual = ref("/");

/**
 * Direccion de la tienda (e-commerce). window.TIENDA_URL (js/config.js) manda;
 * en localhost, la tienda de desarrollo (puerto 8080); publicado, la de Pages.
 */
export function urlTienda() {
    if (window.TIENDA_URL) return String(window.TIENDA_URL);
    const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
    return local
        ? `${window.location.protocol}//${window.location.hostname}:8080/`
        : "https://macalderonr07.github.io/frontend-e-commerce-RDA2/";
}

/**
 * El enlace del menu que corresponde a una ruta: el mas ESPECIFICO que
 * coincida, para que /ventas/cobros resalte Cobros y no Pedidos.
 */
export function enlaceActual(grupos, ruta) {
    let mejor = null;
    for (const g of grupos) {
        for (const e of g.enlaces) {
            const coincide = e.ruta === "/" ? ruta === "/" : ruta === e.ruta || ruta.startsWith(`${e.ruta}/`);
            if (coincide && (!mejor || e.ruta.length > mejor.ruta.length)) mejor = e;
        }
    }
    return mejor;
}
