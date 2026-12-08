<!--
  Pestañas accesibles (patrón ARIA "tabs"): agrupan la información de una ficha
  para no mostrarla toda de golpe. Lo que la hace usable sin ratón:

   - role="tablist" / "tab" / "tabpanel" con aria-controls y aria-labelledby;
   - tabindex ROVING: solo la pestaña activa está en el orden de Tab, así Tab
     salta al contenido en vez de recorrer todas las pestañas;
   - flechas izquierda y derecha, Inicio y Fin mueven entre pestañas y se llevan
     el foco, que es lo que un lector de pantalla espera de este patrón;
   - el panel es enfocable (tabindex="0") para poder leerlo con el teclado.

  El contenido de una pestaña se monta la primera vez que se abre y después
  queda: así no se piden datos de pestañas que nadie miró, pero tampoco se
  vuelven a pedir al volver.
-->
<template>
    <div class="pestanas">
        <div class="nav nav-tabs mb-3" role="tablist" :aria-label="etiqueta">
            <button
                v-for="(p, i) in paneles"
                :key="p.id"
                :ref="(el) => (botones[i] = el)"
                type="button"
                :class="['nav-link', { active: p.id === actual }]"
                role="tab"
                :id="`${base}-${p.id}-tab`"
                :aria-controls="`${base}-${p.id}`"
                :aria-selected="String(p.id === actual)"
                :tabindex="p.id === actual ? 0 : -1"
                @click="abrir(p.id)"
                @keydown="alTeclear($event, i)"
            >
                {{ p.titulo }}
            </button>
        </div>

        <div
            v-for="p in paneles"
            :key="p.id"
            role="tabpanel"
            :id="`${base}-${p.id}`"
            :aria-labelledby="`${base}-${p.id}-tab`"
            tabindex="0"
            :hidden="p.id !== actual"
        >
            <slot v-if="vistas.has(p.id)" :name="p.id" />
        </div>
    </div>
</template>

<script setup>
import { ref, watch } from "vue";
import { nuevoId } from "../../core/dom.js";

const props = defineProps({
    // [{ id, titulo }]; el contenido va en un slot con el nombre del id
    paneles: { type: Array, required: true },
    activa: { type: String, default: null },
    etiqueta: { type: String, default: "Secciones" },
});
const emit = defineEmits(["cambiar"]);

const base = nuevoId("pestana");
const botones = ref([]);
const inicial = props.paneles.some((p) => p.id === props.activa) ? props.activa : props.paneles[0].id;
const actual = ref(inicial);
const vistas = ref(new Set([inicial]));

function abrir(id, avisar = true) {
    actual.value = id;
    vistas.value.add(id);
    if (avisar) emit("cambiar", id);
}
watch(
    () => props.activa,
    (v) => {
        if (v && v !== actual.value && props.paneles.some((p) => p.id === v)) abrir(v, false);
    }
);

function alTeclear(e, i) {
    const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: props.paneles.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const j = (destino + props.paneles.length) % props.paneles.length;
    abrir(props.paneles[j].id);
    botones.value[j]?.focus();
}
</script>
