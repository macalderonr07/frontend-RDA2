// js/vue/montar.js
// Puente entre el router (js/core/router.js) y las pantallas, que ya son todas
// Vue. El router sigue decidiendo QUE pantalla toca; aqui se monta.
//
// Desmontar es obligatorio: si algo reemplaza el contenido sin avisarle a Vue,
// Vue se queda creyendo que sus nodos siguen en el documento. Por eso app.js
// llama a desmontarVue() en el gancho antes() de CADA navegacion.
import { createApp } from "vue";

let app = null;

export function desmontarVue() {
    if (!app) return;
    app.unmount();
    app = null;
}

/** Monta un componente en #contenido, reemplazando lo que hubiera. */
export function montarVue(componente, props = {}) {
    desmontarVue();
    const host = document.getElementById("contenido");
    host.replaceChildren();
    app = createApp(componente, props);
    app.mount(host);
    return app;
}

/**
 * Monta una pieza del MARCO (el menu lateral, la zona del usuario) en su propio
 * hueco. Son raices aparte, con su propio ciclo de vida: viven mientras hay
 * sesion y no se desmontan al navegar, a diferencia de la pantalla.
 * Devuelve una funcion para desmontarla.
 */
export function montarAparte(host, componente, props = {}) {
    if (!host) return () => {};
    const raiz = createApp(componente, props);
    host.replaceChildren();
    raiz.mount(host);
    return () => {
        raiz.unmount();
        host.replaceChildren();
    };
}
