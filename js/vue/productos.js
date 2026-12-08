// js/vue/productos.js
// Reglas del dominio de productos que las pantallas comparten. Estan aqui y no
// dentro de un .vue porque no dibujan nada: son del MODELO del negocio (un
// producto tiene VARIANTES —una por combinacion de valores de atributo— y cada
// variante se vende en FORMAS DE VENTA con su contenido en la unidad base, su
// compra minima, su incremento y su precio).
import { reactive } from "vue";

/** Como se puede pedir una forma de venta (su incremento). */
export const INCREMENTOS = [
    { valor: 1, etiqueta: "Solo enteros (1, 2, 3…)" },
    { valor: 0.5, etiqueta: "Medios (0,5)" },
    { valor: 0.25, etiqueta: "Cuartos (0,25)" },
    { valor: 0.1, etiqueta: "Décimas (0,1)" },
    { valor: 0.01, etiqueta: "Cualquier decimal" },
];

/** Las opciones de arriba mas el incremento guardado, si fuera uno raro. */
export function opcionesIncremento(actual) {
    const v = Number(actual ?? 1);
    return INCREMENTOS.some((o) => o.valor === v) ? INCREMENTOS : [...INCREMENTOS, { valor: v, etiqueta: `De a ${String(v).replace(".", ",")}` }];
}

/** Producto cartesiano de listas: [[a,b],[c]] -> [[a,c],[b,c]]. */
export const combinaciones = (listas) => listas.reduce((acc, l) => acc.flatMap((x) => l.map((y) => [...x, y])), [[]]);

/**
 * Formas de venta distintas del producto. Son las mismas en todas las
 * variantes, pero el PRECIO puede variar entre ellas (ciertas suelas): por eso
 * se juntan los precios en un Set y la ficha avisa "varía por variante".
 */
export function formasDeVenta(producto) {
    const mapa = new Map();
    for (const v of producto.variantes) {
        for (const p of v.presentaciones) {
            if (!mapa.has(p.descripcion)) mapa.set(p.descripcion, { ...p, precios: new Set(), preciosConIva: new Set() });
            const f = mapa.get(p.descripcion);
            if (p.precio !== null) f.precios.add(p.precio);
            if (p.precioConIva !== null && p.precioConIva !== undefined) f.preciosConIva.add(p.precioConIva);
            if (p.activa) f.activa = true;
        }
    }
    return [...mapa.values()].sort((a, b) => a.factor - b.factor);
}

/** Filtros de la lista: se conservan al entrar a un producto y volver. */
export const estadoLista = reactive({ page: 1, q: "", publicado: "", orden: null, dir: "asc" });
