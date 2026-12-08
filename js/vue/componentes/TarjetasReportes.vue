<!--
  Catalogo de reportes: cada tarjeta lleva el titulo enlazado y LA PREGUNTA que
  responde, que es lo que de verdad ayuda a elegir. El enlace usa
  stretched-link (toda la tarjeta es clicable) pero el nombre accesible sigue
  siendo el titulo, no la tarjeta entera.
  El nivel del encabezado se pasa por prop: dentro del tablero va h4 (esta bajo
  un h3) y en la pantalla de categoria va h3. Saltarse niveles rompe el indice
  que usa un lector de pantalla para navegar.
-->
<template>
    <ul class="grilla-reportes">
        <li v-for="r in lista" :key="r.id" class="card">
            <div class="card-body">
                <component :is="nivel" class="h6 mb-1">
                    <a :href="enlaceDe(r)" class="stretched-link">{{ r.titulo }}</a>
                </component>
                <p class="small mb-0 text-body-secondary">{{ r.pregunta }}</p>
            </div>
        </li>
    </ul>
</template>

<script setup>
import { aQuery } from "../reportes.js";

const props = defineProps({
    lista: { type: Array, required: true },
    periodo: { type: Object, required: true },
    nivel: { type: String, default: "h3" },
});
const enlaceDe = (r) =>
    `#/reportes/${r.id}${r.parametros.includes("periodo") ? aQuery({ desde: props.periodo.desde, hasta: props.periodo.hasta }) : ""}`;
</script>
