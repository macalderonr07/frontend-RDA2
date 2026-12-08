<!--
  Ruta vieja /inventario/:idVariante: existen enlaces guardados y compartidos
  que apuntan ahi. En vez de un 404 lleva a la ficha de inventario de SU
  producto, con la variante ya elegida. Se usa location.replace para no dejar
  la ruta vieja en el historial (el boton Atras volveria a redirigir).
-->
<template>
    <Cargando v-if="cargando" texto="Abriendo el inventario…" />
    <template v-else>
        <EncabezadoVista titulo="Inventario" />
        <Alerta v-if="error" tipo="danger" titulo="No se pudo abrir el inventario" :mensaje="error" />
        <template v-else>
            <Alerta tipo="warning" mensaje="No se encontró esa variante (o está inactiva)." />
            <a href="#/inventario" class="btn btn-primary">Ir al inventario</a>
        </template>
    </template>
</template>

<script setup>
import { onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { InventarioModelo } from "../../models/negocio.model.js";

const props = defineProps({ idVariante: { type: String, required: true } });
const cargando = ref(true);
const error = ref(null);

onMounted(async () => {
    try {
        const { data } = await InventarioModelo.stock({ idVariante: props.idVariante, limit: 1 });
        if (data[0]) {
            window.location.replace(`#/inventario/producto/${data[0].id_producto}?v=${props.idVariante}`);
            return;
        }
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
    cargando.value = false;
});
</script>
