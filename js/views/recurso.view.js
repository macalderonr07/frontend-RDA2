// js/views/recurso.view.js
// VISTAS del CRUD generico: lista (busqueda, filtros, tabla, paginacion) y
// pagina de formulario. No piden datos: los reciben del controlador junto con
// las funciones a llamar en cada accion.
import { el, formato, nuevoId } from "../core/dom.js";
import { encabezado } from "./componentes.js";
import { formulario } from "./formulario.js";

/** Texto de una celda segun el tipo del campo (las claves foraneas por su nombre). */
export function valorCelda(c, fila, etiquetas) {
    const v = fila[c.nombre];
    if (c.tipo === "booleano") return formato.siNo(v);
    if (c.tipo === "seleccion") return v === null || v === undefined ? "—" : (etiquetas[c.nombre]?.get(String(v)) ?? String(v));
    if (c.tipo === "opciones") return c.opciones?.find((o) => o.valor === v)?.etiqueta ?? formato.texto(v);
    if (c.tipo === "fecha") return formato.fecha(v);
    if (c.tipo === "dinero") return formato.dinero(v);
    if (c.tipo === "cantidad" || c.tipo === "porcentaje") return formato.numero(v);
    return formato.texto(v);
}

/** Pagina de alta o edicion. */
export function vistaFormulario({ recurso, valores, esNuevo, campos, alertas, alEnviar, alCancelar }) {
    const { form } = formulario({
        campos,
        valores,
        alEnviar,
        alCancelar,
        textoEnviar: esNuevo ? `Crear ${recurso.singular}` : "Guardar cambios",
        // la clave de catalogos con codigo propio no se cambia al editar
        deshabilitados: !esNuevo && recurso.pkEditable ? [recurso.pk] : [],
    });
    return el("section", { "aria-labelledby": "tituloVista" },
        encabezado({
            titulo: esNuevo ? `Nuevo: ${recurso.singular}` : `Editar ${recurso.singular}`,
            descripcion: recurso.ayuda,
            miga: [{ texto: recurso.titulo, href: `#/r/${recurso.ruta}` }, { texto: esNuevo ? "Nuevo" : (valores.etiqueta ?? "Editar") }],
        }),
        alertas.nodo,
        el("div", { class: "card" }, el("div", { class: "card-body" }, form)));
}
