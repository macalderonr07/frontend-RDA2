<!--
  Reportes y tableros: indicadores del periodo, el tablero general (los widgets
  que la API describe en /reportes/tableros) y el catalogo de reportes por
  categoria.

  Cada widget pide SU reporte por separado y a proposito: si uno falla, los
  demas se siguen mostrando con su propio aviso en lugar de tumbar la pantalla.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando reportes y tableros…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Reportes y tableros" />
        <Alerta tipo="danger" titulo="No se pudieron cargar los reportes" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Reportes y tableros"
            descripcion="Cómo va el negocio y las respuestas a las preguntas de todos los días. Los calcula la base de datos."
        />
        <FiltroPeriodo :periodo="periodo" @aplicar="(p) => navegar(`/reportes${aQuery({ desde: p.desde, hasta: p.hasta })}`)" />

        <section class="mb-4" aria-labelledby="tituloIndicadores">
            <h2 class="h5" id="tituloIndicadores">Indicadores del período</h2>
            <div class="grilla-indicadores">
                <TarjetaIndicador v-for="k in kpis" :key="k.titulo" :k="k" />
            </div>
        </section>

        <section v-if="tablero" class="mb-4" aria-labelledby="tituloTablero">
            <h2 class="h5 mb-1" id="tituloTablero">{{ tablero.titulo }}</h2>
            <p class="text-body-secondary">{{ tablero.descripcion }}</p>
            <div class="grilla-widgets">
                <template v-for="w in widgets" :key="w.reporte">
                    <WidgetReporte
                        v-if="w.estado === 'listo'"
                        :meta="w.meta"
                        :filas="w.filas"
                        :limite="w.limite"
                        :ancho="w.ancho ?? 'medio'"
                        :periodo-query="aQuery({ desde: periodo.desde, hasta: periodo.hasta })"
                    />
                    <div v-else :class="`widget widget-${w.ancho ?? 'medio'} card`">
                        <div class="card-body">
                            <p v-if="w.estado === 'cargando'" class="mb-0">Cargando…</p>
                            <Alerta v-else tipo="danger" :titulo="`No se pudo cargar ${w.reporte}`" :mensaje="w.error" />
                        </div>
                    </div>
                </template>
            </div>
        </section>

        <section aria-labelledby="tituloCatalogo">
            <h2 class="h5" id="tituloCatalogo">Todos los reportes</h2>
            <section v-for="c in categoriasConReportes" :key="c" class="mb-3" :aria-labelledby="`cat-${c}`">
                <h3 class="h6 text-uppercase text-body-secondary" :id="`cat-${c}`">{{ c }}</h3>
                <TarjetasReportes :lista="catalogo.filter((r) => r.categoria === c)" :periodo="periodo" nivel="h4" />
            </section>
        </section>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import FiltroPeriodo from "../componentes/FiltroPeriodo.vue";
import TarjetaIndicador from "../componentes/TarjetaIndicador.vue";
import TarjetasReportes from "../componentes/TarjetasReportes.vue";
import WidgetReporte from "../componentes/WidgetReporte.vue";
import { navegar } from "../../core/router.js";
import { ReporteModelo } from "../../models/negocio.model.js";
import { aQuery, periodoDeUrl } from "../reportes.js";

const props = defineProps({ consulta: { type: Object, default: null } });
const periodo = periodoDeUrl(props.consulta);

const cargando = ref(true);
const error = ref(null);
const catalogo = ref([]);
const categorias = ref([]);
const tablero = ref(null);
const kpis = ref([]);
const widgets = ref([]);

const categoriasConReportes = computed(() => categorias.value.filter((c) => catalogo.value.some((r) => r.categoria === c)));

onMounted(async () => {
    try {
        const [cat, tabs, ind] = await Promise.all([
            ReporteModelo.catalogo(),
            ReporteModelo.tableros(),
            ReporteModelo.indicadores(periodo),
        ]);
        catalogo.value = cat.data;
        categorias.value = cat.meta.categorias;
        tablero.value = tabs[0] ?? null;
        kpis.value = ind;
    } catch (e) {
        error.value = e?.message ?? String(e);
        cargando.value = false;
        return;
    }
    widgets.value = (tablero.value?.widgets ?? [])
        .filter((w) => w.tipo === "reporte")
        .map((w) => ({ ...w, estado: "cargando", meta: null, filas: [], error: null }));
    cargando.value = false;
    // cada widget por su cuenta: uno que falle no se lleva a los demas
    widgets.value.forEach((w, i) => {
        ReporteModelo.ejecutar(w.reporte, { ...periodo, agrupar: periodo.agrupar })
            .then(({ data, meta }) => Object.assign(widgets.value[i], { estado: "listo", filas: data, meta }))
            .catch((e) => Object.assign(widgets.value[i], { estado: "error", error: e?.message ?? String(e) }));
    });
});
</script>
