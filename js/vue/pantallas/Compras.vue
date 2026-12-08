<!--
  Ordenes de compra. El ciclo es: borrador (se puede corregir) -> emitida (el
  proveedor ya la tiene) -> bodega recibe, y cada recepcion crea los lotes con
  su costo. El filtro de estado lleva boton «Aplicar» a proposito: es una lista
  larga y recargarla a cada tecla no aporta.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Órdenes de compra"
            descripcion="Pedido al proveedor → se emite → bodega recibe (crea los lotes con su costo)."
        >
            <template v-if="puede" #acciones>
                <a class="btn btn-primary" href="#/compras/nueva">Nueva orden de compra</a>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="error" tipo="danger" titulo="No se pudieron cargar las órdenes" :mensaje="error" />
        </div>

        <form role="search" aria-label="Filtrar órdenes" class="barra-lista" @submit.prevent="aplicar">
            <div>
                <label class="form-label" :for="idEstado">Estado</label>
                <select :id="idEstado" v-model="filtro" name="estado" class="form-select">
                    <option value="">Todos</option>
                    <option value="BORRADOR">Borrador</option>
                    <option value="EMITIDA">Emitida</option>
                    <option value="CERRADA">Cerrada</option>
                    <option value="ANULADA">Anulada</option>
                </select>
            </div>
            <div><button type="submit" class="btn btn-outline-primary w-100">Aplicar</button></div>
        </form>

        <Cargando v-if="cargando" texto="Cargando órdenes de compra…" />
        <template v-else>
            <Tabla titulo="Órdenes de compra" :columnas="columnas" :filas="filas" :orden="ordenServidor" vacio="No hay órdenes de compra.">
                <template #celda-id_orden_compra="{ fila }">
                    <a :href="`#/compras/${fila.id_orden_compra}`">OC-{{ fila.id_orden_compra }}</a>
                </template>
                <template #celda-oc_estado="{ fila }">
                    <Insignia :texto="fila.oc_estado" :tono="TONO[fila.oc_estado]" />
                    {{ formato.texto(fila.estado_recepcion) }}
                    <template v-if="fila.atrasada"> <Insignia texto="Atrasada" tono="warning" /></template>
                </template>
            </Tabla>
            <Paginacion :meta="metaPagina" @cambiar="irAPagina" />
        </template>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Paginacion from "../componentes/Paginacion.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, formato, nuevoId } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { CompraModelo } from "../../models/negocio.model.js";
import { estadoLista as estado, TONO } from "../compras.js";

const idEstado = nuevoId("estado");
const puede = sesion.puede("COMPRA_GESTIONAR");

const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);
const filtro = ref(estado.estado);

const columnas = [
    { titulo: "N.º", clave: "id_orden_compra", valor: (o) => `OC-${o.id_orden_compra}` },
    { titulo: "Proveedor", clave: "proveedor", valor: (o) => o.proveedor },
    { titulo: "Fecha", clave: "oc_fecha", valor: (o) => formato.fecha(o.oc_fecha) },
    { titulo: "Entrega esperada", clave: "oc_fecha_entrega_esperada", valor: (o) => formato.fecha(o.oc_fecha_entrega_esperada) },
    { titulo: "Valor pactado", numerica: true, clave: "valor_pactado", valor: (o) => formato.dinero(o.valor_pactado) },
    { titulo: "Estado", clave: "oc_estado", valor: (o) => `${o.oc_estado} ${formato.texto(o.estado_recepcion)}` },
];

const ordenAplicado = ref({ clave: estado.orden, dir: estado.dir });
const ordenServidor = computed(() => ({
    clave: ordenAplicado.value.clave,
    dir: ordenAplicado.value.dir,
    alCambiar: async (clave, dir) => {
        Object.assign(estado, { orden: clave, dir, page: 1 });
        await cargar();
        ordenAplicado.value = { clave, dir };
    },
}));

async function cargar() {
    error.value = null;
    try {
        const { data, meta } = await CompraModelo.ordenes({
            page: estado.page,
            limit: 20,
            estado: estado.estado,
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
}

async function aplicar() {
    Object.assign(estado, { estado: filtro.value, page: 1 });
    await cargar();
    anunciar(`${metaPagina.value?.totalItems ?? 0} órdenes`);
}

async function irAPagina(n) {
    estado.page = n;
    await cargar();
}

onMounted(async () => {
    await cargar();
    cargando.value = false;
});
</script>
