// js/vue/recursos.js
// Lo que el CRUD generico necesita saber y recordar fuera de los componentes:
// la descripcion de los recursos que publica GET /meta, las opciones de las
// listas de seleccion (con cache) y el estado de cada lista.
//
// El estado vive aqui y no en el componente a proposito: al navegar a un
// registro y volver, la busqueda, los filtros y la pagina siguen puestos. Si
// viviera en el componente, Vue lo tiraria al desmontarlo.
import { reactive } from "vue";
import { RecursoModelo } from "../models/recurso.model.js";

let meta = null;
export const fijarMeta = (m) => (meta = m);
export const recursoPorRuta = (ruta) => meta?.recursos.find((r) => r.ruta === ruta) ?? null;

const cacheOpciones = new Map();
export const limpiarOpciones = () => cacheOpciones.clear();

async function opciones(ruta, filtros = {}) {
    const clave = `${ruta}?${new URLSearchParams(filtros)}`;
    if (!cacheOpciones.has(clave)) cacheOpciones.set(clave, RecursoModelo.opciones(ruta, filtros).catch(() => []));
    return cacheOpciones.get(clave);
}

/** Campos del recurso con las opciones de sus <select> ya cargadas. */
export async function camposConOpciones(recurso) {
    return Promise.all(
        recurso.campos.map(async (c) => (c.tipo === "seleccion" ? { ...c, opciones: await opciones(c.recurso) } : c))
    );
}

const estados = new Map();
export function estadoDe(ruta) {
    // reactive: la tabla y la paginacion dependen de esto, y si no Vue no se
    // entera de que cambio el orden o la pagina.
    if (!estados.has(ruta)) estados.set(ruta, reactive({ page: 1, q: "", filtros: {}, orden: null, dir: "asc" }));
    return estados.get(ruta);
}
