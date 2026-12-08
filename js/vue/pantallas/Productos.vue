<!--
  Catalogo completo. Los filtros se aplican solos, sin boton "Aplicar": un paso
  menos y respuesta inmediata. La busqueda espera a que se deje de escribir.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Productos" descripcion="Catálogo completo: publicados en la tienda y en preparación.">
            <template v-if="puedeCrear" #acciones>
                <a class="btn btn-primary" href="#/productos/nuevo">Nuevo producto</a>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="error" tipo="danger" titulo="No se pudo cargar la lista de productos" :mensaje="error" />
        </div>

        <form role="search" aria-label="Buscar productos" class="barra-lista" @submit.prevent="buscar">
            <div>
                <label class="form-label" :for="idQ">Buscar por código o nombre</label>
                <input :id="idQ" v-model="q" name="q" type="search" class="form-control" autocomplete="off" @input="alEscribirBuscar" />
            </div>
            <div>
                <label class="form-label" :for="idPub">Estado en la tienda</label>
                <select :id="idPub" v-model="publicado" name="publicado" class="form-select" @change="buscar">
                    <option value="">Todos</option>
                    <option value="1">Publicados</option>
                    <option value="0">Sin publicar</option>
                </select>
            </div>
        </form>

        <Cargando v-if="cargando" texto="Cargando productos…" />
        <template v-else>
            <Tabla titulo="Lista de productos" :columnas="columnas" :filas="filas" :orden="ordenServidor" vacio="No hay productos con esos filtros.">
                <template #celda-codigo="{ fila }">
                    <a :href="`#/productos/${fila.idProducto}`">{{ fila.codigo }}</a>
                </template>
                <template #celda-nombre="{ fila }">
                    <!-- tabindex -1: el codigo de la misma fila ya lleva al producto,
                         asi Tab no pasa dos veces por el mismo destino -->
                    <a :href="`#/productos/${fila.idProducto}`" class="fw-semibold" tabindex="-1">{{ fila.nombre }}</a>
                </template>
                <template #celda-publicado="{ fila }">
                    <Insignia v-if="fila.publicado" texto="Publicado" tono="success" />
                    <Insignia v-else texto="Sin publicar" tono="secondary" />
                    <template v-if="fila.requiereCompra"> <Insignia texto="Reponer" tono="warning" /></template>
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
import { ProductoModelo } from "../../models/negocio.model.js";
import { alEscribir } from "../../views/componentes.js";
import { estadoLista as estado } from "../productos.js";

const idQ = nuevoId("q");
const idPub = nuevoId("publicado");
// crear un producto toca catalogo Y precios: pide los dos permisos
const puedeCrear = sesion.puede("CATALOGO_GESTIONAR") && sesion.puede("PRECIO_GESTIONAR");

const cargando = ref(true);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);
const q = ref(estado.q);
const publicado = ref(estado.publicado);

const columnas = [
    { titulo: "Código", clave: "codigo", valor: (p) => p.codigo },
    { titulo: "Nombre", clave: "nombre", valor: (p) => p.nombre },
    { titulo: "Categoría", clave: "categoria", valor: (p) => formato.texto(p.categoria) },
    { titulo: "Marca", clave: "marca", valor: (p) => formato.texto(p.marca) },
    { titulo: "Variantes", numerica: true, clave: "variantes", valor: (p) => p.variantes },
    { titulo: "Formas de venta", numerica: true, clave: "formasDeVenta", valor: (p) => p.formasDeVenta },
    { titulo: "Disponible", numerica: true, clave: "disponible", valor: (p) => `${formato.numero(p.disponible)} ${formato.texto(p.unidad).toLowerCase()}` },
    { titulo: "Tienda", clave: "publicado", valor: (p) => (p.publicado ? "Publicado" : "Sin publicar") },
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
        const { data, meta } = await ProductoModelo.listar({
            page: estado.page,
            limit: 20,
            q: estado.q,
            publicado: estado.publicado,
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
    if (texto === estado.q && publicado.value === estado.publicado) return;
    Object.assign(estado, { q: texto, publicado: publicado.value, page: 1 });
    await cargar();
    anunciar(`${metaPagina.value?.totalItems ?? 0} productos`);
}
const alEscribirBuscar = alEscribir(() => buscar());

async function irAPagina(n) {
    estado.page = n;
    await cargar();
}

onMounted(async () => {
    await cargar();
    cargando.value = false;
});
</script>
