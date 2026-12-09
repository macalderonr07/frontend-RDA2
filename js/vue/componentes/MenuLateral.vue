<!--
  Menu por secciones PLEGABLES (patron acordeon): solo una abierta a la vez, la
  de la pagina actual, para no poner treinta opciones juntas. Inicio y Reportes
  quedan siempre a la vista porque son los dos destinos de todos los dias.

  Accesibilidad: cada encabezado es un <button> dentro de un <h2> con
  aria-expanded y aria-controls, asi un lector de pantalla puede recorrer el
  menu por encabezados y sabe si la seccion esta abierta. El enlace de la
  pagina actual lleva aria-current="page". Con teclado basta Tab + Enter: no
  hace falta nada especial, porque son botones y enlaces de verdad.
-->
<template>
    <template v-for="(g, i) in visibles" :key="g.titulo">
        <ul v-if="g.fijo" class="menu-fijo">
            <li v-for="e in g.enlaces" :key="e.ruta">
                <a :href="`#${e.ruta}`" :data-ruta="e.ruta" :aria-current="esActual(e) ? 'page' : null">{{ e.texto }}</a>
            </li>
        </ul>

        <section v-else class="menu-grupo">
            <h2>
                <button
                    type="button"
                    class="menu-seccion"
                    :aria-expanded="String(abierta === i)"
                    :aria-controls="`${base}-${i}`"
                    @click="alternar(i)"
                >
                    <span>{{ g.titulo }}</span>
                    <span class="menu-chevron" aria-hidden="true"></span>
                </button>
            </h2>
            <ul :id="`${base}-${i}`" :hidden="abierta !== i">
                <li v-for="e in g.enlaces" :key="e.ruta">
                    <a :href="`#${e.ruta}`" :data-ruta="e.ruta" :aria-current="esActual(e) ? 'page' : null">{{ e.texto }}</a>
                </li>
            </ul>
        </section>
    </template>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { nuevoId } from "../../core/dom.js";
import { enlaceActual, rutaActual } from "../layout.js";

const props = defineProps({
    // [{ titulo, fijo?, enlaces: [{ ruta, texto }] }]
    grupos: { type: Array, required: true },
});

const base = nuevoId("menu-lista");
const visibles = computed(() => props.grupos.filter((g) => g.enlaces.length > 0));
const actual = computed(() => enlaceActual(visibles.value, rutaActual.value));
const esActual = (e) => actual.value?.ruta === e.ruta;

/** Indice de la seccion abierta, o null. Al navegar se abre la que toca. */
const abierta = ref(null);
const seccionDe = (enlace) =>
    enlace == null ? null : visibles.value.findIndex((g) => !g.fijo && g.enlaces.some((e) => e.ruta === enlace.ruta));

watch(
    actual,
    (e) => {
        const i = seccionDe(e);
        // si la pagina actual esta en una seccion, se abre; si esta en los
        // enlaces fijos (Inicio, Reportes), se deja como estaba
        if (i != null && i >= 0) abierta.value = i;
    },
    { immediate: true }
);

const alternar = (i) => (abierta.value = abierta.value === i ? null : i);
</script>
