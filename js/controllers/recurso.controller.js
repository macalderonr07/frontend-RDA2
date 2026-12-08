// js/controllers/recurso.controller.js
// Lo que queda del CRUD generico sin migrar: la pagina de alta y edicion.
// La LISTA ya es Vue (js/vue/pantallas/RecursoLista.vue) y la descripcion de
// los recursos, el cache de opciones y el estado de las listas viven en
// js/vue/recursos.js, que es el unico lugar donde estan.
import { montar } from "../core/dom.js";
import { navegar } from "../core/router.js";
import { sesion } from "../core/sesion.js";
import { RecursoModelo } from "../models/recurso.model.js";
import { alerta, encabezado, zonaAlertas } from "../views/componentes.js";
import { vistaFormulario } from "../views/recurso.view.js";
import { camposConOpciones, limpiarOpciones, recursoPorRuta } from "../vue/recursos.js";

const contenido = () => document.getElementById("contenido");

function noEncontrado(ruta) {
    montar(contenido(), encabezado({ titulo: "Sección no encontrada" }), alerta("warning", `No existe la sección “${ruta}”.`));
}

export async function formulario({ recurso: ruta, id }) {
    const recurso = recursoPorRuta(ruta);
    if (!recurso) return noEncontrado(ruta);
    const esNuevo = id === "nuevo";
    const alertas = zonaAlertas();
    montar(contenido(), encabezado({ titulo: recurso.titulo }));
    if (!sesion.puede(recurso.permiso) || recurso.soloLectura) {
        montar(contenido(), encabezado({ titulo: recurso.titulo }), alerta("warning", "No tienes permiso para modificar este catálogo."));
        return;
    }
    limpiarOpciones();
    let valores = {};
    try {
        const campos = await camposConOpciones(recurso);
        if (!esNuevo) valores = await RecursoModelo.obtener(ruta, id);
        montar(contenido(), vistaFormulario({
            recurso,
            valores,
            esNuevo,
            campos,
            alertas,
            alCancelar: () => navegar(`/r/${ruta}`),
            alEnviar: async (datos) => {
                const guardado = esNuevo ? await RecursoModelo.crear(ruta, datos) : await RecursoModelo.actualizar(ruta, id, datos);
                sessionStorage.setItem("ce_admin_mensaje", `${esNuevo ? "Se creó" : "Se guardó"} “${guardado.etiqueta}”.`);
                navegar(`/r/${ruta}`);
            },
        }));
    } catch (error) {
        montar(contenido(), encabezado({ titulo: recurso.titulo }), alerta("danger", error.message, { titulo: "No se pudo abrir el registro" }));
    }
}
