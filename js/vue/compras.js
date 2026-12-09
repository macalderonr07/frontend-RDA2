// js/vue/compras.js
// Lo compartido entre las pantallas de compras.
import { reactive } from "vue";

/** Color de cada estado de la orden. El texto lo dice igual (WCAG 1.4.1). */
export const TONO = { BORRADOR: "secondary", EMITIDA: "primary", CERRADA: "success", ANULADA: "danger" };

/** Filtro de la lista: se conserva al entrar a una orden y volver. */
export const estadoLista = reactive({ page: 1, estado: "", orden: null, dir: "asc" });
