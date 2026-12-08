// js/vue/inventario.js
// Estado y ayudantes del inventario. El estado de la lista vive aqui y no en el
// componente: al entrar a un producto y volver, la busqueda y el filtro siguen
// puestos (Vue los tiraria al desmontar la pantalla).
import { reactive } from "vue";
import { enUnidadCompra } from "../core/dom.js";

export const estadoLista = reactive({ page: 1, q: "", reponer: false, orden: null, dir: "asc" });

/**
 * Equivalencia bajo la cantidad: "12 rollos + 15 m" o "8 piezas". Solo si el
 * producto tiene unidad de compra o se vende por pieza; si no, null.
 */
export function equivalente(s, base) {
    if (s.compra_descripcion) {
        return enUnidadCompra(base, { descripcion: s.compra_descripcion, factor: s.compra_factor, unidad: s.unidad, piezas: s.piezas });
    }
    if (s.venta_por_pieza) return `${s.piezas} ${s.piezas === 1 ? "pieza" : "piezas"}`;
    return null;
}

/** Usuario corto: "inventario@comercialelite.local" -> "inventario". */
export const usuarioCorto = (u) => (u ? String(u).split("@")[0] : "—");
