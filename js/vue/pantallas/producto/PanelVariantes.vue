<!-- Variantes del producto: cada combinacion de valores de atributo, con su stock. -->
<template>
    <section class="mb-4" aria-labelledby="tituloVariantes">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <h2 class="h5 mb-0" id="tituloVariantes">Variantes</h2>
            <button v-if="puede.catalogo" type="button" class="btn btn-sm btn-outline-primary" @click="acciones.nuevaVariante">
                Agregar variante
            </button>
        </div>
        <Tabla titulo="Variantes del producto" :columnas="columnas" :filas="producto.variantes" vacio="Este producto no tiene variantes.">
            <template #celda-Estado="{ fila }">
                <Insignia v-if="fila.activa" texto="Activa" tono="success" />
                <Insignia v-else texto="Inactiva" tono="secondary" />
                <template v-if="fila.stock.requiere_compra"> <Insignia texto="Reponer" tono="warning" /></template>
            </template>
            <template #acciones="{ fila }">
                <a
                    class="btn btn-sm btn-outline-primary"
                    :href="`#/inventario/producto/${producto.idProducto}?v=${fila.idVariante}`"
                    :aria-label="`Kárdex de ${fila.sku}`"
                >Kárdex</a>
                <button
                    v-if="puede.catalogo"
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    :aria-label="`Editar ${fila.sku}`"
                    @click="acciones.editarVariante(fila)"
                >Editar</button>
            </template>
        </Tabla>
    </section>
</template>

<script setup>
import { computed } from "vue";
import Insignia from "../../componentes/Insignia.vue";
import Tabla from "../../componentes/Tabla.vue";
import { formato } from "../../../core/dom.js";

const props = defineProps({
    producto: { type: Object, required: true },
    unidad: { type: String, required: true },
    puede: { type: Object, required: true },
    acciones: { type: Object, required: true },
});

const columnas = computed(() => [
    { titulo: "SKU", clave: "sku", valor: (v) => v.sku },
    { titulo: "Características", valor: (v) => Object.entries(v.caracteristicas).map(([k, x]) => `${k}: ${x}`).join(" · ") || "—" },
    { titulo: `Disponible (${props.unidad})`, numerica: true, valor: (v) => formato.numero(v.stock.disponible) },
    { titulo: "Existencia mínima", numerica: true, clave: "stockMinimo", valor: (v) => formato.numero(v.stockMinimo) },
    { titulo: "Estado", valor: (v) => (v.activa ? "Activa" : "Inactiva") },
]);
</script>
