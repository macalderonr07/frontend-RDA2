<!--
  Descuentos por volumen y ofertas. Los dos los aplica la BASE al vender (en la
  tienda y en el mostrador): aqui solo se ven, y se administran en su pantalla.
-->
<template>
    <section class="mb-4" aria-labelledby="tituloDescuentos">
        <h2 class="h5" id="tituloDescuentos">Descuentos por volumen y ofertas</h2>

        <ul v-if="producto.descuentosVolumen.length">
            <li v-for="d in producto.descuentosVolumen" :key="`${d.cantidadMinima}-${d.porcentaje}`">
                {{ d.porcentaje }} % desde {{ formato.numero(d.cantidadMinima) }} {{ unidad }}
                <Insignia v-if="d.activo" texto="Activo" tono="success" />
                <Insignia v-else texto="Inactivo" tono="secondary" />
            </li>
        </ul>
        <p v-else>Sin descuentos por volumen.</p>

        <p>
            <a :href="`#/r/descuentos-volumen?idProducto=${producto.idProducto}`">Administrar descuentos por volumen</a>
            ·
            <a href="#/ofertas">Administrar ofertas</a>
        </p>

        <Tabla
            v-if="producto.ofertas.length"
            titulo="Ofertas del producto"
            :columnas="columnas"
            :filas="producto.ofertas"
        />
    </section>
</template>

<script setup>
import Insignia from "../../componentes/Insignia.vue";
import Tabla from "../../componentes/Tabla.vue";
import { formato } from "../../../core/dom.js";

defineProps({
    producto: { type: Object, required: true },
    unidad: { type: String, required: true },
});

const columnas = [
    { titulo: "Descuento", valor: (o) => `${o.porcentaje} %` },
    { titulo: "Desde", clave: "desde", valor: (o) => formato.fecha(o.desde) },
    { titulo: "Hasta", clave: "hasta", valor: (o) => formato.fecha(o.hasta) },
    { titulo: "Estado", clave: "estado", valor: (o) => o.estado },
];
</script>
