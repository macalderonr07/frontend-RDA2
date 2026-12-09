<!--
  Etiqueta de estado. El TEXTO dice el estado y el color solo lo refuerza
  (WCAG 1.4.1): "Reponer" se entiende sin ver que es amarillo, y quien no
  distingue colores lee lo mismo.
-->
<template>
    <span :class="`badge text-bg-${tono}`">{{ texto }}</span>
</template>

<script setup>
defineProps({ texto: { type: String, required: true }, tono: { type: String, default: "secondary" } });
</script>
