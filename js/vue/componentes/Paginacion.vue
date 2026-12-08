<!--
  Paginacion accesible: <nav aria-label>, la pagina actual con aria-current y
  los botones con aria-label propio ("Página anterior" dice mas que "Anterior"
  leido suelto). Con una sola pagina no hay navegacion, solo el total; sin meta
  no se renderiza nada.
-->
<template>
    <template v-if="meta">
        <p v-if="meta.totalPages <= 1" class="text-body-secondary small">
            {{ meta.totalItems }} registro{{ meta.totalItems === 1 ? "" : "s" }}
        </p>
        <nav v-else aria-label="Páginas" class="d-flex flex-wrap align-items-center gap-3">
            <ul class="pagination mb-0">
                <li :class="['page-item', { disabled: meta.page <= 1 }]">
                    <button class="page-link" type="button" :disabled="meta.page <= 1" aria-label="Página anterior" @click="$emit('cambiar', meta.page - 1)">
                        Anterior
                    </button>
                </li>
                <li class="page-item active" aria-current="page">
                    <span class="page-link">{{ meta.page }} de {{ meta.totalPages }}</span>
                </li>
                <li :class="['page-item', { disabled: meta.page >= meta.totalPages }]">
                    <button class="page-link" type="button" :disabled="meta.page >= meta.totalPages" aria-label="Página siguiente" @click="$emit('cambiar', meta.page + 1)">
                        Siguiente
                    </button>
                </li>
            </ul>
            <p class="text-body-secondary small mb-0">{{ meta.totalItems }} registros</p>
        </nav>
    </template>
</template>

<script setup>
defineProps({ meta: { type: Object, default: null } });
defineEmits(["cambiar"]);
</script>
