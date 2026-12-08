<!--
  Ficha del producto, en PESTAÑAS: antes eran cuatro bloques largos uno debajo
  del otro y habia que recorrer todo para llegar a los proveedores. Con
  pestañas se ve una cosa a la vez y el resto queda a un clic (divulgacion
  progresiva), sin esconder nada.

  Esta pantalla es la VISTA: carga el producto, lo reparte entre los cinco
  paneles y muestra el resultado de cada accion. Las ACCIONES (publicar,
  precios, proveedores, variantes) estan en vue/producto-acciones.js, que es el
  controlador de la pantalla.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando el producto…" />

    <template v-else-if="!producto">
        <EncabezadoVista titulo="Producto" />
        <Alerta tipo="danger" titulo="No se pudo abrir el producto" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="`${producto.codigo} · ${producto.nombre}`"
            :descripcion="descripcion"
            :miga="[{ texto: 'Productos', href: '#/productos' }, { texto: producto.codigo }]"
        >
            <template v-if="puede.catalogo" #acciones>
                <button
                    type="button"
                    :class="`btn ${producto.publicado ? 'btn-outline-secondary' : 'btn-primary'}`"
                    @click="acciones.alternarPublicado"
                >{{ producto.publicado ? "Quitar de la tienda" : "Publicar en la tienda" }}</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <p>
            <Insignia v-if="producto.publicado" texto="Publicado en la tienda" tono="success" />
            <Insignia v-else texto="Sin publicar" tono="secondary" />
            <template v-if="producto.ventaPorPieza"> <Insignia texto="Se vende por pieza" tono="info" /></template>
            <template v-if="producto.cortesEstandar"> <Insignia texto="Cortes estándar" tono="info" /></template>
            <template v-if="producto.precioPorVariante"> <Insignia texto="Precio por color o talla" tono="info" /></template>
        </p>

        <Pestanas :paneles="paneles" :activa="pestana" :etiqueta="`Secciones de ${producto.codigo}`" @cambiar="pestana = $event">
            <template #variantes>
                <PanelVariantes :producto="producto" :unidad="unidad" :puede="puede" :acciones="acciones" />
            </template>
            <template #formas>
                <PanelFormas :formas="formas" :unidad="unidad" :puede="puede" :acciones="acciones" />
            </template>
            <template #proveedores>
                <PanelProveedores :producto="producto" :puede="puede" :acciones="acciones" />
            </template>
            <template #descuentos>
                <PanelDescuentos :producto="producto" :unidad="unidad" />
            </template>
            <template #general>
                <PanelGeneral :producto="producto" :puede="puede" :opciones="opciones" :acciones="acciones" />
            </template>
        </Pestanas>
    </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Pestanas from "../componentes/Pestanas.vue";
import PanelDescuentos from "./producto/PanelDescuentos.vue";
import PanelFormas from "./producto/PanelFormas.vue";
import PanelGeneral from "./producto/PanelGeneral.vue";
import PanelProveedores from "./producto/PanelProveedores.vue";
import PanelVariantes from "./producto/PanelVariantes.vue";
import { anunciar } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { ProductoModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { usarAccionesProducto } from "../producto-acciones.js";
import { formasDeVenta } from "../productos.js";

const props = defineProps({ id: { type: String, required: true } });

const puede = { catalogo: sesion.puede("CATALOGO_GESTIONAR"), precios: sesion.puede("PRECIO_GESTIONAR") };

const cargando = ref(true);
const producto = ref(null);
const error = ref(null);
const aviso = ref(null);
const pestana = ref("variantes");
const opciones = reactive({ categorias: [], tarifas: [], marcas: [] });

const unidad = computed(() => (producto.value?.unidad ?? "").toLowerCase());
const formas = computed(() => (producto.value ? formasDeVenta(producto.value) : []));
const descripcion = computed(() => {
    const p = producto.value;
    return `${p.categoria}${p.marca ? ` · ${p.marca}` : ""} · inventario en ${unidad.value} · ${p.tarifaIva}`;
});
const paneles = computed(() => [
    { id: "variantes", titulo: `Variantes (${producto.value.variantes.length})` },
    { id: "formas", titulo: `Formas de venta y precios (${formas.value.length})` },
    { id: "proveedores", titulo: `Proveedores (${(producto.value.proveedores ?? []).length})` },
    { id: "descuentos", titulo: "Descuentos y ofertas" },
    { id: "general", titulo: "Datos generales" },
]);

// Una sola alerta a la vez, como la zona de alertas de la version anterior
const avisar = {
    exito(mensaje) {
        aviso.value = { tipo: "success", mensaje, titulo: null };
        anunciar(mensaje);
    },
    error(e, titulo = "No se pudo completar la acción") {
        aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo };
    },
    info(mensaje) {
        aviso.value = { tipo: "info", mensaje, titulo: null };
    },
};

const acciones = usarAccionesProducto({
    producto,
    avisar,
    // la accion ya reemplazo el producto: aqui solo se muestra el resultado.
    // La pestaña NO se toca, asi se sigue viendo lo que se estaba mirando.
    refrescar: async (mensaje) => {
        if (mensaje) avisar.exito(mensaje);
    },
});

onMounted(async () => {
    const [categorias, tarifas, marcas] = await Promise.all(
        ["categorias", "tarifas-iva", "marcas"].map((r) => RecursoModelo.opciones(r).catch(() => []))
    );
    Object.assign(opciones, { categorias, tarifas, marcas });
    try {
        producto.value = await ProductoModelo.obtener(props.id);
        // el alta deja aqui el mensaje de "se creó ..."
        const mensaje = sessionStorage.getItem("ce_admin_mensaje");
        sessionStorage.removeItem("ce_admin_mensaje");
        if (mensaje) avisar.exito(mensaje);
    } catch (e) {
        error.value = e?.message ?? String(e);
    } finally {
        cargando.value = false;
    }
});
</script>
