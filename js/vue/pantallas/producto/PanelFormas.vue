<!--
  Formas de venta y precios. El precio se muestra CON IVA porque es lo que paga
  el cliente; la base guarda la base sin IVA en centavos. Si el producto tiene
  precio por variante, una misma forma puede tener varios precios: se listan y
  se dice que varía, en vez de mostrar uno y mentir.
-->
<template>
    <section class="mb-4" aria-labelledby="tituloFormas">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h2 class="h5 mb-0" id="tituloFormas">Formas de venta y precios</h2>
            <div class="d-flex flex-wrap gap-2">
                <button
                    v-if="puede.precios && puede.catalogo"
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    @click="acciones.nuevaForma"
                >Agregar forma de venta</button>
                <button type="button" class="btn btn-sm btn-outline-secondary" @click="acciones.historial">Historial de precios</button>
            </div>
        </div>
        <Tabla titulo="Formas de venta" :columnas="columnas" :filas="formas" vacio="Este producto no tiene formas de venta.">
            <template #celda-Estado="{ fila }">
                <Insignia v-if="fila.activa" texto="Activa" tono="success" />
                <Insignia v-else texto="Inactiva" tono="secondary" />
            </template>
            <template #acciones="{ fila }">
                <button
                    v-if="puede.precios"
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    :aria-label="`Cambiar precio de ${fila.descripcion}`"
                    @click="acciones.cambiarPrecio(fila)"
                >Cambiar precio</button>
                <button
                    v-if="puede.catalogo"
                    type="button"
                    class="btn btn-sm btn-outline-secondary"
                    :aria-label="`${fila.activa ? 'Desactivar' : 'Activar'} ${fila.descripcion}`"
                    @click="acciones.alternarForma(fila)"
                >{{ fila.activa ? "Desactivar" : "Activar" }}</button>
            </template>
        </Tabla>
    </section>
</template>

<script setup>
import { computed } from "vue";
import Insignia from "../../componentes/Insignia.vue";
import Tabla from "../../componentes/Tabla.vue";
import { formato } from "../../../core/dom.js";
import { opcionesIncremento } from "../../productos.js";

const props = defineProps({
    formas: { type: Array, required: true },
    unidad: { type: String, required: true },
    puede: { type: Object, required: true },
    acciones: { type: Object, required: true },
});

const columnas = computed(() => [
    { titulo: "Forma de venta", clave: "descripcion", valor: (f) => f.descripcion },
    { titulo: `Contenido (${props.unidad})`, numerica: true, clave: "factor", valor: (f) => formato.numero(f.factor) },
    { titulo: "Compra mínima", numerica: true, clave: "cantidadMinima", valor: (f) => formato.numero(f.cantidadMinima) },
    { titulo: "Cómo se pide", clave: "incremento", valor: (f) => opcionesIncremento(f.incremento).find((o) => o.valor === Number(f.incremento))?.etiqueta },
    {
        titulo: "Precio con IVA",
        numerica: true,
        valor: (f) =>
            f.preciosConIva.size > 1
                ? `${[...f.preciosConIva].map(formato.dinero).join(" / ")} (varía por variante)`
                : formato.dinero([...f.preciosConIva][0]),
    },
    { titulo: "Estado", valor: (f) => (f.activa ? "Activa" : "Inactiva") },
]);
</script>
