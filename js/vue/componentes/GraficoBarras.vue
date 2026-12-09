<!--
  Barras horizontales ACCESIBLES: cada barra es un elemento de lista con su
  etiqueta y su valor EN TEXTO, asi un lector de pantalla lee "Cueros: $1.122,58"
  sin depender de la imagen. La barra en si es refuerzo visual y va aria-hidden;
  el ": " oculto separa etiqueta y valor al leerlos seguidos.
-->
<template>
    <p v-if="!lista.length" class="alert alert-light border mb-0" role="status">Sin datos en este período.</p>

    <figure v-else class="grafico mb-0">
        <figcaption class="visually-hidden">{{ titulo }}: {{ colY.titulo }} por {{ colX.titulo.toLowerCase() }}</figcaption>
        <ul class="grafico-barras">
            <li v-for="(f, i) in lista" :key="i">
                <span class="grafico-etiqueta">{{ valorPorTipo(colX.tipo, f[x], { agrupar }) }}</span>
                <span class="grafico-pista" aria-hidden="true">
                    <span class="grafico-barra" :style="{ width: `${anchoDe(f)}%` }"></span>
                </span>
                <span class="grafico-valor"><span class="visually-hidden">: </span>{{ valorPorTipo(colY.tipo, f[y]) }}</span>
            </li>
        </ul>
        <p v-if="limite && filas.length > limite" class="small text-body-secondary mt-2 mb-0">
            Se muestran los primeros {{ limite }} de {{ filas.length }}.
        </p>
    </figure>
</template>

<script setup>
import { computed } from "vue";
import { valorPorTipo } from "../reportes.js";

const props = defineProps({
    titulo: { type: String, required: true },
    filas: { type: Array, required: true },
    x: { type: String, required: true },
    y: { type: String, required: true },
    columnas: { type: Array, required: true },
    agrupar: { type: String, default: undefined },
    limite: { type: Number, default: null },
});

const colX = computed(() => props.columnas.find((c) => c.clave === props.x));
const colY = computed(() => props.columnas.find((c) => c.clave === props.y));
const lista = computed(() => (props.limite ? props.filas.slice(0, props.limite) : props.filas));
const maximo = computed(() => Math.max(...lista.value.map((f) => Math.abs(Number(f[props.y]) || 0)), 0));
// minimo 2 %: una barra de 0 px no se ve y parece un dato faltante
const anchoDe = (f) => (maximo.value ? Math.max(2, Math.round((Math.abs(Number(f[props.y]) || 0) / maximo.value) * 100)) : 0);
</script>
