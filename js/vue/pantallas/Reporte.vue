<!--
  Un reporte: su periodo, totales, grafico (si su "visual" no es tabla), tabla
  ordenable y descarga CSV. Todo sale de los metadatos que manda la API, asi que
  un reporte nuevo en la base aparece aca sin tocar esta pantalla.

  El grafico solo se dibuja si hay datos: una figura vacia no informa nada.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando el reporte…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Reporte" :miga="[{ texto: 'Reportes', href: '#/reportes' }, { texto: 'Reporte' }]" />
        <Alerta tipo="danger" titulo="No se pudo cargar el reporte" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista :titulo="r.titulo" :descripcion="r.pregunta" :miga="[{ texto: 'Reportes', href: '#/reportes' }, { texto: r.titulo }]">
            <template v-if="filas.length" #acciones>
                <button type="button" class="btn btn-outline-primary" @click="descargar">Descargar CSV (Excel)</button>
            </template>
        </EncabezadoVista>

        <FiltroPeriodo
            v-if="r.parametros.includes('periodo')"
            :periodo="{ ...periodo, agrupar }"
            :con-agrupar="r.parametros.includes('agrupar')"
            @aplicar="(p) => navegar(`/reportes/${r.id}${aQuery(p)}`)"
        />
        <p v-else class="small text-body-secondary">Este reporte muestra la situación de hoy (no depende de un período).</p>

        <p class="small text-body-secondary">
            {{ filas.length }} fila{{ filas.length === 1 ? "" : "s" }} · generado {{ generado }}
        </p>

        <TotalesReporte :meta="meta" />

        <section v-if="conGrafico && filas.length" class="card mb-3" aria-labelledby="tituloGrafico">
            <div class="card-body">
                <h2 class="h6" id="tituloGrafico">Gráfico: {{ tituloY }} por {{ tituloX }}</h2>
                <GraficoBarras
                    :titulo="r.titulo"
                    :filas="filas"
                    :x="r.visual.x"
                    :y="r.visual.y[0]"
                    :columnas="r.columnas"
                    :agrupar="agrupar"
                    :limite="25"
                />
            </div>
        </section>

        <h2 class="h6">Datos</h2>
        <Tabla :titulo="r.titulo" :columnas="columnas" :filas="filas" vacio="Sin datos en este período." />
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import FiltroPeriodo from "../componentes/FiltroPeriodo.vue";
import GraficoBarras from "../componentes/GraficoBarras.vue";
import Tabla from "../componentes/Tabla.vue";
import TotalesReporte from "../componentes/TotalesReporte.vue";
import { anunciar } from "../../core/dom.js";
import { navegar } from "../../core/router.js";
import { ReporteModelo } from "../../models/negocio.model.js";
import { aQuery, columnasDeReporte, descargarCsv, periodoDeUrl } from "../reportes.js";

const props = defineProps({
    nombre: { type: String, required: true },
    consulta: { type: Object, default: null },
});
const periodo = periodoDeUrl(props.consulta);

const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const meta = ref(null);

const r = computed(() => meta.value?.reporte ?? null);
const agrupar = computed(() => meta.value?.parametros?.agrupar);
const conGrafico = computed(() => r.value && r.value.visual.tipo !== "tabla");
const columnas = computed(() => (r.value ? columnasDeReporte(r.value.columnas, agrupar.value) : []));
const tituloY = computed(() => r.value.columnas.find((c) => c.clave === r.value.visual.y[0]).titulo);
const tituloX = computed(() => r.value.columnas.find((c) => c.clave === r.value.visual.x).titulo.toLowerCase());
const generado = computed(() => (meta.value ? new Date(meta.value.generado).toLocaleString("es-EC") : ""));

function descargar() {
    descargarCsv(r.value.id, r.value.columnas, filas.value);
    anunciar("Se descargó el archivo CSV");
}

onMounted(async () => {
    try {
        const resultado = await ReporteModelo.ejecutar(props.nombre, periodo);
        filas.value = resultado.data;
        meta.value = resultado.meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
    } finally {
        cargando.value = false;
    }
});
</script>
