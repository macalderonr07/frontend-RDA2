<!--
  Un reporte dentro de un tablero: su titulo, la pregunta que responde, su
  grafico o su tabla (segun lo que diga su "visual" en los metadatos), los
  totales y el enlace al reporte completo con el mismo periodo.
-->
<template>
    <section :class="`widget widget-${ancho} card`" :aria-labelledby="idTitulo">
        <div class="card-body">
            <h3 class="h5 mb-1" :id="idTitulo">{{ r.titulo }}</h3>
            <p class="small text-body-secondary">{{ r.pregunta }}</p>

            <Tabla
                v-if="r.visual.tipo === 'tabla'"
                :titulo="r.titulo"
                :columnas="columnas"
                :filas="limite ? filas.slice(0, limite) : filas"
                vacio="Sin datos en este período."
            />
            <GraficoBarras
                v-else
                :titulo="r.titulo"
                :filas="filas"
                :x="r.visual.x"
                :y="r.visual.y[0]"
                :columnas="r.columnas"
                :agrupar="meta.parametros?.agrupar"
                :limite="limite"
            />

            <TotalesReporte :meta="meta" />
            <a class="small" :href="`#/reportes/${r.id}${periodoQuery}`">
                Ver el reporte completo<span class="visually-hidden">: {{ r.titulo }}</span>
            </a>
        </div>
    </section>
</template>

<script setup>
import { computed } from "vue";
import GraficoBarras from "./GraficoBarras.vue";
import Tabla from "./Tabla.vue";
import TotalesReporte from "./TotalesReporte.vue";
import { nuevoId } from "../../core/dom.js";
import { columnasDeReporte } from "../reportes.js";

const props = defineProps({
    meta: { type: Object, required: true },
    filas: { type: Array, required: true },
    limite: { type: Number, default: null },
    ancho: { type: String, default: "medio" },
    periodoQuery: { type: String, default: "" },
});
const idTitulo = nuevoId("widget");
const r = computed(() => props.meta.reporte);
const columnas = computed(() => columnasDeReporte(r.value.columnas, props.meta.parametros?.agrupar));
</script>
