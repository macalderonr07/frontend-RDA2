<!--
  Inventario por PRODUCTO (no por SKU suelto): nadie quiere recorrer 245 filas
  de variantes para encontrar algo. Se elige un producto y ahi se ven sus
  variantes, su kardex y sus lotes.

  Los filtros se aplican solos, sin boton: la busqueda espera a que se deje de
  escribir (alEscribir) y el interruptor aplica al cambiar. Y como Vue repinta
  sobre los mismos nodos, el foco y el cursor se quedan donde estaban mientras
  se escribe; en la version anterior habia que devolverlos a mano
  (conservandoFoco).
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Inventario"
            descripcion="Elige un producto para ver sus variantes, el kárdex y los lotes de cada una."
        />
        <div class="zona-alertas">
            <Alerta v-if="error" tipo="danger" titulo="No se pudo cargar el inventario" :mensaje="error" />
        </div>

        <form role="search" aria-label="Buscar en el inventario" class="barra-lista" @submit.prevent="buscar">
            <div>
                <label class="form-label" :for="idQ">Buscar producto</label>
                <input
                    :id="idQ"
                    v-model="q"
                    name="q"
                    type="search"
                    class="form-control"
                    autocomplete="off"
                    :aria-describedby="`${idQ}-ayuda`"
                    @input="alEscribirBuscar"
                />
                <div :id="`${idQ}-ayuda`" class="form-text">Por código o nombre. La lista se actualiza mientras escribes.</div>
            </div>
            <div class="form-check form-switch align-self-center">
                <input
                    :id="idReponer"
                    v-model="reponer"
                    name="reponer"
                    type="checkbox"
                    role="switch"
                    class="form-check-input"
                    :aria-describedby="`${idReponer}-ayuda`"
                    @change="buscar"
                />
                <label class="form-check-label" :for="idReponer">Solo los que hay que reponer</label>
                <div :id="`${idReponer}-ayuda`" class="form-text">
                    «Reponer»: lo disponible más lo que viene en camino llegó a la existencia mínima de la variante
                    (se define en la ficha del producto).
                </div>
            </div>
        </form>

        <Cargando v-if="cargando" texto="Cargando el inventario…" />
        <template v-else>
            <Tabla
                titulo="Productos en inventario"
                :columnas="columnas"
                :filas="filas"
                :orden="ordenServidor"
                :vacio="estado.reponer ? 'Ningún producto necesita reposición con esa búsqueda.' : 'No hay productos con esa búsqueda.'"
            >
                <template #celda-nombre="{ fila }">
                    <a :href="`#/inventario/producto/${fila.idProducto}`" class="fw-semibold">{{ fila.nombre }}</a>
                    <span class="d-block small text-body-secondary">{{ [fila.categoria, fila.marca].filter(Boolean).join(" · ") }}</span>
                </template>
                <template #celda-requiereCompra="{ fila }">
                    <Insignia v-if="fila.requiereCompra" texto="Reponer" tono="warning" />
                    <Insignia v-else texto="Suficiente" tono="success" />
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
import { ProductoModelo } from "../../models/negocio.model.js";
import { alEscribir } from "../../views/componentes.js";
import { estadoLista as estado } from "../inventario.js";

const props = defineProps({ consulta: { type: Object, default: null } });

const idQ = nuevoId("q");
const idReponer = nuevoId("reponer");
const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);
const q = ref(estado.q);
const reponer = ref(estado.reponer);

const columnas = computed(() => [
    { titulo: "Código", clave: "codigo", valor: (p) => p.codigo },
    { titulo: "Producto", clave: "nombre", valor: (p) => p.nombre },
    { titulo: "Variantes", numerica: true, clave: "variantes", valor: (p) => formato.numero(p.variantes) },
    { titulo: "Disponible", numerica: true, clave: "disponible", valor: (p) => `${formato.numero(p.disponible)} ${(p.unidad ?? "").toLowerCase()}` },
    { titulo: "Estado", clave: "requiereCompra", valor: (p) => (p.requiereCompra ? "Reponer" : "Suficiente") },
]);

const ordenAplicado = ref({ clave: estado.orden ?? null, dir: estado.dir ?? "asc" });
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
        const { data, meta } = await ProductoModelo.listar({
            page: estado.page,
            limit: 25,
            q: estado.q,
            requiereCompra: estado.reponer ? 1 : "",
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
}

async function buscar() {
    const texto = q.value.trim();
    if (texto === estado.q && reponer.value === estado.reponer) return;
    Object.assign(estado, { q: texto, reponer: reponer.value, page: 1 });
    await cargar();
    anunciar(`${metaPagina.value?.totalItems ?? 0} productos`);
}
const alEscribirBuscar = alEscribir(() => buscar());

async function irAPagina(n) {
    estado.page = n;
    await cargar();
}

onMounted(async () => {
    // #/inventario?reponer=1 llega desde el tablero
    if (props.consulta?.get?.("reponer") === "1") {
        Object.assign(estado, { reponer: true, page: 1 });
        reponer.value = true;
    }
    await cargar();
    cargando.value = false;
});
</script>
