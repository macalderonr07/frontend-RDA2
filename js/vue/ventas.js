// js/vue/ventas.js
// Vocabulario compartido de ventas. Los estados y canales llegan de la API como
// codigos de tres letras (PEN, FAC, TDA): aqui se traducen una sola vez.
import { reactive } from "vue";

export const ESTADOS = {
    PEN: ["Pendiente de pago", "warning"],
    PAG: ["Pagado", "info"],
    FAC: ["Facturado", "primary"],
    DES: ["Despachado", "primary"],
    ENT: ["Entregado", "success"],
    CAN: ["Cancelado", "danger"],
};

export const CANALES = { TDA: "Tienda", WEB: "E-commerce", WSP: "WhatsApp" };

export const nombreEstado = (e) => ESTADOS[e]?.[0] ?? e;
export const tonoEstado = (e) => ESTADOS[e]?.[1] ?? "secondary";

/**
 * Pedidos (en curso o cancelados) y Ventas (concluidas) son la misma lista con
 * distinto filtro de estados: separarlas evita que lo que falta cobrar se
 * pierda entre lo ya entregado.
 */
export const GRUPOS = {
    pedidos: {
        titulo: "Pedidos",
        descripcion: "Pedidos en curso: por pagar, pagados o en despacho (y los cancelados). Los de la tienda en línea llegan primero como cotizaciones.",
        estados: ["PEN", "PAG", "DES", "CAN"],
    },
    ventas: {
        titulo: "Ventas",
        descripcion: "Ventas concluidas: facturadas o entregadas.",
        estados: ["FAC", "ENT"],
    },
};

/** Filtros de la lista; se reinician al cambiar de grupo. */
export const estadoLista = reactive({ grupo: null, page: 1, estado: "", canal: "", q: "", orden: null, dir: "asc" });
