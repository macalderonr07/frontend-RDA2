// js/vue/dialogos.js
// Puente a los dialogos de views/componentes.js mientras la migracion avanza.
//
// Por que no son Vue todavia: dialogo() y confirmar() crean su DOM en
// document.body —fuera del arbol de Vue— y usan el modal de Bootstrap, que ya
// atrapa el foco, cierra con Esc y devuelve el foco a quien lo abrio. Eso
// funciona igual llamado desde un componente, y convertirlo pide Teleport mas
// interoperar con Bootstrap: es un cambio delicado que conviene hacer de una
// sola vez, cuando todas las pantallas sean Vue (etapa final).
import { dialogo } from "../views/componentes.js";
import { el } from "../core/dom.js";
import { formulario } from "../views/formulario.js";

/**
 * Dialogo con un formulario armado desde la descripcion de sus campos (la
 * misma forma que usa el CRUD generico). Resuelve cuando se guarda bien.
 */
export function dialogoFormulario({ titulo, campos, valores = {}, textoEnviar, alEnviar, ayuda = null }) {
    let d;
    const { form } = formulario({
        campos,
        valores,
        textoEnviar,
        alCancelar: () => d.cerrar(),
        alEnviar: async (datos) => {
            await alEnviar(datos);
            d.cerrar();
        },
    });
    d = dialogo({ titulo, contenido: [ayuda ? el("p", { class: "text-body-secondary" }, ayuda) : null, form] });
    d.abrir();
    return d;
}
