<!-- Espera con role="status": el lector de pantalla la anuncia sin interrumpir. -->
<template>
    <div class="d-flex align-items-center gap-2 my-4" role="status">
        <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
        <span>{{ texto }}</span>
    </div>
</template>

<script setup>
defineProps({ texto: { type: String, default: "Cargando…" } });
</script>
