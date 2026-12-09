<!--
  KPI con su variacion EN TEXTO. El color no alcanza (WCAG 1.4.1): dice
  "Subió"/"Bajó", y si eso es favorable o no va en texto solo para lectores,
  porque "subió" puede ser bueno (ventas) o malo (deuda) segun el indicador.
-->
<template>
    <article class="indicador">
        <h3 class="h6 text-body-secondary mb-1">{{ k.titulo }}</h3>
        <p class="valor mb-1">{{ valorPorTipo(k.tipo, k.valor) }}</p>

        <template v-if="k.anterior !== null">
            <p v-if="k.variacion === null" class="small mb-1 text-body-secondary">Sin datos en el período anterior para comparar.</p>
            <p v-else-if="k.variacion === 0" class="small mb-1">Igual que en el período anterior.</p>
            <p v-else :class="['small mb-1 variacion', bueno ? 'buena' : 'mala']">
                <span aria-hidden="true">{{ sube ? "▲ " : "▼ " }}</span>
                {{ sube ? "Subió" : "Bajó" }} {{ formato.numero(Math.abs(k.variacion)) }} % frente al período anterior
                <span class="visually-hidden">{{ bueno ? " (favorable)" : " (desfavorable)" }}</span>
            </p>
        </template>

        <p v-if="k.ayuda" class="small mb-1 text-body-secondary">{{ k.ayuda }}</p>
        <a v-if="k.enlace" :href="`#${k.enlace}`" class="small">
            Ver detalle<span class="visually-hidden">: {{ k.titulo }}</span>
        </a>
    </article>
</template>

<script setup>
import { computed } from "vue";
import { formato } from "../../core/dom.js";
import { valorPorTipo } from "../reportes.js";

const props = defineProps({ k: { type: Object, required: true } });
const sube = computed(() => props.k.variacion > 0);
const bueno = computed(() => sube.value === (props.k.mejorSi === "sube"));
</script>
