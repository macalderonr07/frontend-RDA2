<!-- Ruta que no existe: se dice cual era y se ofrece la salida. -->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Página no encontrada" />
        <Alerta tipo="warning" :mensaje="`No existe la sección “${ruta}”.`" />
        <p><a class="btn btn-primary" href="#/">Ir al inicio</a></p>
    </section>
</template>

<script setup>
import Alerta from "../componentes/Alerta.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";

defineProps({ ruta: { type: String, required: true } });
</script>
