<!-- Los reportes de una categoria. Si no hay, es por permisos del rol: se dice. -->
<template>
    <Cargando v-if="cargando" texto="Cargando reportes…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Reportes" />
        <Alerta tipo="danger" titulo="No se pudieron cargar los reportes" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="`Reportes de ${categoria.toLowerCase()}`"
            descripcion="Elige la pregunta que quieres responder."
            :miga="[{ texto: 'Reportes', href: '#/reportes' }, { texto: categoria }]"
        />
        <TarjetasReportes v-if="lista.length" :lista="lista" :periodo="periodo" />
        <Alerta
            v-else
            tipo="info"
            mensaje="No tienes reportes disponibles en esta categoría (dependen de los permisos de tu rol)."
        />
    </section>
</template>

<script setup>
import { onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import TarjetasReportes from "../componentes/TarjetasReportes.vue";
import { ReporteModelo } from "../../models/negocio.model.js";
import { periodoDeUrl } from "../reportes.js";

const props = defineProps({
    categoria: { type: String, required: true },
    consulta: { type: Object, default: null },
});
const periodo = periodoDeUrl(props.consulta);
const cargando = ref(true);
const error = ref(null);
const lista = ref([]);

onMounted(async () => {
    try {
        const { data } = await ReporteModelo.catalogo();
        lista.value = data.filter((r) => r.categoria === props.categoria);
    } catch (e) {
        error.value = e?.message ?? String(e);
    } finally {
        cargando.value = false;
    }
});
</script>
