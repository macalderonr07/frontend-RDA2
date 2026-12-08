<!--
  Alerta. Los errores y avisos llevan role="alert" (se leen enseguida); los
  exitos e informativos, role="status". Mismo contrato que alerta() de
  views/componentes.js.
-->
<template>
    <div :class="`alert alert-${tipo}`" :role="tipo === 'danger' || tipo === 'warning' ? 'alert' : 'status'">
        <p v-if="titulo" class="fw-bold mb-1">{{ titulo }}</p>
        <p class="mb-0">{{ mensaje }}</p>
    </div>
</template>

<script setup>
defineProps({
    tipo: { type: String, required: true },
    mensaje: { type: String, required: true },
    titulo: { type: String, default: null },
});
</script>
