<!--
  Titulo de la vista: el mismo contrato que encabezado() de views/componentes.js.
  Tres cosas que la suite comprueba y no pueden cambiar:
   - el <h1> es #tituloVista con tabindex="-1" y RECIBE EL FOCO al navegar, que
     es lo que le dice a un lector de pantalla que cambio de pantalla;
   - salvo que el foco este en un buscador vivo de la propia vista, para no
     arrancarselo a quien esta escribiendo;
   - document.title acompaña al titulo.
-->
<template>
    <header class="encabezado-vista mb-4">
        <nav v-if="miga.length" aria-label="Ruta de navegación">
            <ol class="breadcrumb mb-2">
                <li
                    v-for="(m, i) in miga"
                    :key="m.texto"
                    :class="['breadcrumb-item', { active: i === miga.length - 1 }]"
                    :aria-current="i === miga.length - 1 ? 'page' : null"
                >
                    <a v-if="m.href && i < miga.length - 1" :href="m.href">{{ m.texto }}</a>
                    <template v-else>{{ m.texto }}</template>
                </li>
            </ol>
        </nav>
        <div class="d-flex flex-wrap align-items-start justify-content-between gap-3">
            <div>
                <h1 id="tituloVista" ref="h1" class="h3 mb-1" tabindex="-1">{{ titulo }}</h1>
                <p v-if="descripcion" class="text-body-secondary mb-0">{{ descripcion }}</p>
            </div>
            <div v-if="$slots.acciones" class="d-flex flex-wrap gap-2"><slot name="acciones" /></div>
        </div>
    </header>
</template>

<script setup>
import { onMounted, ref, watch } from "vue";

const props = defineProps({
    titulo: { type: String, required: true },
    descripcion: { type: String, default: null },
    miga: { type: Array, default: () => [] },
});

const h1 = ref(null);

function enfocar() {
    document.title = `${props.titulo} — Administración Comercial Elite`;
    window.requestAnimationFrame(() => {
        const a = document.activeElement;
        if (a && a !== document.body && a.isConnected && a.closest("#contenido form[role=search]")) return;
        h1.value?.focus();
    });
}

onMounted(enfocar);
// el titulo puede llegar despues (se carga el nombre, el numero del pedido...)
watch(() => props.titulo, enfocar);
</script>
