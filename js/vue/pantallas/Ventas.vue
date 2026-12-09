<!--
  Pedidos y Ventas: la misma lista con distinto filtro de estados. Separarlas
  evita que lo que falta cobrar se pierda entre lo ya entregado. El filtro
  conserva su boton «Aplicar» (lista larga, tres campos).
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista :titulo="g.titulo" :descripcion="g.descripcion">
            <template v-if="puede" #acciones>
                <a class="btn btn-primary" href="#/ventas/nueva">Nueva venta en tienda</a>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="error" tipo="danger" titulo="No se pudieron cargar los pedidos" :mensaje="error" />
        </div>

        <form role="search" aria-label="Buscar pedidos" class="barra-lista" @submit.prevent="aplicar">
            <div>
                <label class="form-label" :for="ids.q">Cliente o número</label>
                <input :id="ids.q" v-model="q" name="q" type="search" class="form-control" />
            </div>
            <div>
                <label class="form-label" :for="ids.estado">Estado</label>
                <select :id="ids.estado" v-model="filtroEstado" name="estado" class="form-select">
                    <option value="">Todos</option>
                    <option v-for="e in estadosDelGrupo" :key="e.valor" :value="e.valor">{{ e.texto }}</option>
                </select>
            </div>
            <div>
                <label class="form-label" :for="ids.canal">Canal</label>
                <select :id="ids.canal" v-model="filtroCanal" name="canal" class="form-select">
                    <option value="">Todos</option>
                    <option v-for="(texto, valor) in CANALES" :key="valor" :value="valor">{{ texto }}</option>
                </select>
            </div>
            <div><button type="submit" class="btn btn-outline-primary w-100">Aplicar</button></div>
        </form>

        <Cargando v-if="cargando" texto="Cargando pedidos…" />
        <template v-else>
            <Tabla :titulo="g.titulo" :columnas="columnas" :filas="filas" :orden="ordenServidor" vacio="No hay pedidos con esos filtros.">
                <template #celda-id_pedido="{ fila }">
                    <a :href="`#/ventas/${fila.id_pedido}`">#{{ fila.id_pedido }}</a>
                </template>
                <template #celda-estado="{ fila }">
                    <Insignia :texto="nombreEstado(fila.estado)" :tono="tonoEstado(fila.estado)" />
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
import { VentaModelo } from "../../models/negocio.model.js";
import { CANALES, ESTADOS, GRUPOS, estadoLista as estado, nombreEstado, tonoEstado } from "../ventas.js";

const props = defineProps({
    grupo: { type: String, default: "pedidos" },
    consulta: { type: Object, default: null },
});

const g = GRUPOS[props.grupo];
const puede = sesion.puede("VENTA_REGISTRAR");
const ids = { q: nuevoId("q"), estado: nuevoId("estado"), canal: nuevoId("canal") };

const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);

// al cambiar de grupo los filtros del otro no sirven: se reinician
if (estado.grupo !== props.grupo) Object.assign(estado, { grupo: props.grupo, page: 1, estado: "", q: "", canal: "" });
// #/ventas?estado=PEN llega desde el tablero
if (props.consulta?.get?.("estado")) estado.estado = props.consulta.get("estado");

const q = ref(estado.q);
const filtroEstado = ref(estado.estado);
const filtroCanal = ref(estado.canal);

const estadosDelGrupo = computed(() =>
    Object.entries(ESTADOS)
        .filter(([v]) => g.estados.includes(v))
        .map(([valor, [texto]]) => ({ valor, texto }))
);

const columnas = [
    { titulo: "N.º", clave: "id_pedido", valor: (p) => `#${p.id_pedido}` },
    { titulo: "Fecha", clave: "fecha", valor: (p) => formato.fechaHora(p.fecha) },
    { titulo: "Canal", clave: "canal", valor: (p) => CANALES[p.canal] ?? p.canal },
    { titulo: "Cliente", clave: "cliente", valor: (p) => p.cliente },
    { titulo: "Total", numerica: true, clave: "total", valor: (p) => formato.dinero(p.total) },
    { titulo: "Pagado", numerica: true, clave: "pagado", valor: (p) => formato.dinero(p.pagado) },
    { titulo: "Estado", clave: "estado", valor: (p) => nombreEstado(p.estado) },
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
        const { data, meta } = await VentaModelo.pedidos({
            page: estado.page,
            limit: 20,
            grupo: props.grupo,
            estado: estado.estado,
            canal: estado.canal,
            q: estado.q,
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
}

async function aplicar() {
    Object.assign(estado, { q: q.value.trim(), estado: filtroEstado.value, canal: filtroCanal.value, page: 1 });
    await cargar();
    anunciar(`${metaPagina.value?.totalItems ?? 0} pedidos`);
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
