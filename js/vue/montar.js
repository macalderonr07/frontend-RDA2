// js/vue/montar.js
// Puente entre el router imperativo (js/core/router.js) y las pantallas que ya
// estan en Vue. Mientras la migracion avanza conviven las dos formas: el router
// sigue decidiendo, y una pantalla Vue se monta igual que una armada con el().
//
// Desmontar es obligatorio: si el router pinta otra pantalla con montar() sin
// avisarle a Vue, Vue se queda creyendo que sus nodos siguen en el documento.
// Por eso app.js llama a desmontarVue() en el gancho antes() de CADA navegacion.
import { createApp } from "vue";

let app = null;

export function desmontarVue() {
    if (!app) return;
    app.unmount();
    app = null;
}

/** Monta un componente Vue en #contenido, reemplazando lo que hubiera. */
export function montarVue(componente, props = {}) {
    desmontarVue();
    const host = document.getElementById("contenido");
    host.replaceChildren();
    app = createApp(componente, props);
    app.mount(host);
    return app;
}
