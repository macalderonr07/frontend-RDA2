<!--
  Cotizaciones de la tienda en linea: ventas por confirmar. NO reservan stock,
  asi que lo que hoy esta disponible puede no estarlo manana; por eso la ficha
  muestra el disponible de hoy y avisa si ya no alcanza. Vencen a los 14 dias y
  la base elimina las que nadie confirmo.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Cotizaciones"
            descripcion="Lo que los clientes envían desde la tienda en línea. No reservan stock: revísalas, ajústalas y confírmalas como pedido. Si nadie las confirma, vencen a los 14 días."
        />

        <div class="zona-alertas">
            <Alerta v-if="error" tipo="danger" titulo="No se pudieron cargar las cotizaciones" :mensaje="error" />
        </div>

        <form role="search" aria-label="Buscar cotizaciones" class="barra-lista" @submit.prevent="aplicar">
            <div>
                <label class="form-label" :for="idQ">Cliente o número</label>
                <input :id="idQ" v-model="q" name="q" type="search" class="form-control" placeholder="Ej. COT-000012" />
            </div>
            <div>
                <label class="form-label" :for="idEstado">Mostrar</label>
                <select :id="idEstado" v-model="filtroEstado" name="estado" class="form-select">
                    <option value="PENDIENTE">Por confirmar</option>
                    <option value="CONFIRMADA">Confirmadas (ya son pedidos)</option>
                </select>
            </div>
            <div><button type="submit" class="btn btn-outline-primary w-100">Aplicar</button></div>
        </form>

        <Cargando v-if="cargando" texto="Cargando cotizaciones…" />
        <template v-else>
            <Tabla :titulo="titulo" :columnas="columnas" :filas="filas" :vacio="vacio">
                <template #celda-id="{ fila }">
                    <a :href="`#/ventas/cotizaciones/${fila.id}`">{{ fila.numero }}</a>
                </template>
                <template #celda-Estado="{ fila }">
                    <Insignia v-if="fila.estado === 'PENDIENTE'" v-bind="vencimiento(fila.vence)" />
                    <a v-else :href="`#/ventas/${fila.id_pedido}`">Pedido #{{ fila.id_pedido }}</a>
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
import { CotizacionModelo } from "../../models/negocio.model.js";
import { vencimiento } from "../cotizacion-acciones.js";

const idQ = nuevoId("q");
const idEstado = nuevoId("estado");

const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);
const q = ref("");
const filtroEstado = ref("PENDIENTE");
const estado = { page: 1, q: "", estado: "PENDIENTE" };

const titulo = computed(() => (estado.estado === "PENDIENTE" ? "Cotizaciones por confirmar" : "Cotizaciones confirmadas"));
const vacio = computed(() => (estado.estado === "PENDIENTE" ? "No hay cotizaciones por confirmar." : "Sin cotizaciones confirmadas."));

const columnas = [
    { titulo: "Número", clave: "id", valor: (c) => c.numero },
    { titulo: "Cliente", clave: "cliente", valor: (c) => c.cliente },
    { titulo: "Recibida", clave: "fecha", valor: (c) => formato.fecha(c.fecha) },
    { titulo: "Productos", numerica: true, clave: "lineas", valor: (c) => c.lineas },
    { titulo: "Total estimado", numerica: true, clave: "total_estimado", valor: (c) => formato.dinero(c.total_estimado ?? 0) },
    { titulo: "Estado", valor: (c) => (c.estado === "PENDIENTE" ? vencimiento(c.vence).texto : `Pedido #${c.id_pedido}`) },
];

async function cargar() {
    error.value = null;
    try {
        const { data, meta } = await CotizacionModelo.listar({ page: estado.page, limit: 20, q: estado.q, estado: estado.estado });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
}

async function aplicar() {
    Object.assign(estado, { q: q.value.trim(), estado: filtroEstado.value, page: 1 });
    await cargar();
    anunciar(`${filas.value.length} cotizaciones`);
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
