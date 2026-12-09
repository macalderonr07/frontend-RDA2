<!-- Totales en texto ("Totales: Vendido: $340,26 · Pedidos: 22"), con role=status. -->
<template>
    <p v-if="columnas.length" class="totales-reporte" role="status">
        <span class="fw-semibold">Totales: </span>{{ texto }}
    </p>
</template>

<script setup>
import { computed } from "vue";
import { valorPorTipo } from "../reportes.js";

const props = defineProps({ meta: { type: Object, required: true } });
const columnas = computed(() => props.meta.reporte.columnas.filter((c) => c.clave in (props.meta.totales ?? {})));
const texto = computed(() => columnas.value.map((c) => `${c.titulo}: ${valorPorTipo(c.tipo, props.meta.totales[c.clave])}`).join(" · "));
</script>
