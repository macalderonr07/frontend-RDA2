<!--
  Periodo del reporte: atajos ("Últimos 30 días", "Este mes"…) o fechas a mano.
  Las fechas solo aparecen con «Otras fechas…»: con un atajo no sirven de nada y
  serian dos campos de ruido.

  La validacion no usa la del navegador (cada uno la muestra distinto y en su
  idioma): el error va en texto junto al filtro, en una region aria-live, el
  campo culpable queda aria-invalid y recibe el foco.
-->
<template>
    <form class="barra-lista filtro-periodo" aria-label="Período del reporte" @submit.prevent="aplicar">
        <div>
            <label class="form-label" :for="ids.atajo">Período</label>
            <select :id="ids.atajo" v-model="atajo" class="form-select" @change="alCambiarAtajo">
                <option v-for="(a, k) in atajos" :key="k" :value="k">{{ a.texto }}</option>
                <option value="otro">Otras fechas…</option>
            </select>
        </div>

        <!-- cada fecha en su propia celda: un contenedor d-flex ignoraria "hidden" -->
        <div :hidden="atajo !== 'otro'">
            <label class="form-label" :for="ids.desde">Desde</label>
            <input :id="ids.desde" ref="refDesde" v-model="desde" type="date" class="form-control" :aria-describedby="ids.error" :aria-invalid="culpable === 'desde' ? 'true' : null" />
        </div>
        <div :hidden="atajo !== 'otro'">
            <label class="form-label" :for="ids.hasta">Hasta</label>
            <input :id="ids.hasta" ref="refHasta" v-model="hasta" type="date" class="form-control" :aria-describedby="ids.error" :aria-invalid="culpable === 'hasta' ? 'true' : null" />
        </div>

        <div v-if="conAgrupar">
            <label class="form-label" :for="ids.agrupar">Agrupar por</label>
            <select :id="ids.agrupar" v-model="agrupar" class="form-select">
                <option value="dia">Día</option>
                <option value="semana">Semana</option>
                <option value="mes">Mes</option>
            </select>
        </div>

        <div><button type="submit" class="btn btn-outline-primary w-100">Aplicar</button></div>
        <p :id="ids.error" class="text-danger-emphasis small mb-0 w-100" aria-live="polite">{{ error }}</p>
    </form>
</template>

<script setup>
import { nextTick, ref } from "vue";
import { nuevoId } from "../../core/dom.js";
import { atajosPeriodo } from "../reportes.js";

const props = defineProps({
    periodo: { type: Object, required: true },
    conAgrupar: { type: Boolean, default: false },
});
const emit = defineEmits(["aplicar"]);

const atajos = atajosPeriodo();
const ids = {
    atajo: nuevoId("atajo"),
    desde: nuevoId("desde"),
    hasta: nuevoId("hasta"),
    agrupar: nuevoId("agrupar"),
    error: nuevoId("error-periodo"),
};

const desde = ref(props.periodo.desde);
const hasta = ref(props.periodo.hasta);
const agrupar = ref(props.periodo.agrupar ?? "dia");
const error = ref("");
const culpable = ref(null);
const refDesde = ref(null);
const refHasta = ref(null);
// si el periodo coincide con un atajo se muestra ese; si no, "Otras fechas…"
const atajo = ref(Object.entries(atajos).find(([, a]) => a.desde === desde.value && a.hasta === hasta.value)?.[0] ?? "otro");

function alCambiarAtajo() {
    if (atajo.value === "otro") return;
    desde.value = atajos[atajo.value].desde;
    hasta.value = atajos[atajo.value].hasta;
}

async function aplicar() {
    error.value = "";
    culpable.value = null;
    if (!desde.value || !hasta.value) {
        error.value = "Elige las dos fechas.";
        culpable.value = desde.value ? "hasta" : "desde";
        await nextTick();
        (culpable.value === "desde" ? refDesde : refHasta).value?.focus();
        return;
    }
    if (desde.value > hasta.value) {
        error.value = "«Desde» debe ser anterior o igual a «Hasta».";
        culpable.value = "desde";
        await nextTick();
        refDesde.value?.focus();
        return;
    }
    emit("aplicar", { desde: desde.value, hasta: hasta.value, agrupar: props.conAgrupar ? agrupar.value : undefined });
}
</script>
