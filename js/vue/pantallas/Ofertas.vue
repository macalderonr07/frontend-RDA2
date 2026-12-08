<!--
  Ofertas: un descuento temporal de un producto. No se aplica aqui: la BASE lo
  aplica sola al vender (en la tienda y en el mostrador), asi que esta pantalla
  solo registra desde cuando y hasta cuando vale.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Ofertas"
            descripcion="Descuento temporal de un producto. La base lo aplica sola en la tienda y en el mostrador."
        >
            <template v-if="puede" #acciones>
                <button type="button" class="btn btn-primary" @click="nueva">Nueva oferta</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <Cargando v-if="cargando" texto="Cargando ofertas…" />
        <Tabla v-else titulo="Ofertas registradas" :columnas="columnas" :filas="filas" vacio="No hay ofertas registradas.">
            <template #celda-estado="{ fila }">
                <Insignia :texto="fila.estado" :tono="fila.estado === 'VIGENTE' ? 'success' : 'secondary'" />
            </template>
            <template v-if="puede" #acciones="{ fila }">
                <button
                    v-if="['VIGENTE', 'PROGRAMADA'].includes(fila.estado)"
                    type="button"
                    class="btn btn-sm btn-outline-secondary"
                    :aria-label="`Pausar la oferta de ${fila.prd_codigo}`"
                    @click="cambiar(fila, false)"
                >Pausar</button>
                <button
                    v-else-if="fila.estado === 'PAUSADA'"
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    :aria-label="`Reactivar la oferta de ${fila.prd_codigo}`"
                    @click="cambiar(fila, true)"
                >Reactivar</button>
            </template>
        </Tabla>
    </section>
</template>

<script setup>
import { onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, formato } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { ProductoModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { dialogoFormulario } from "../dialogos.js";

const puede = sesion.puede("PRECIO_GESTIONAR");
const cargando = ref(true);
const filas = ref([]);
const aviso = ref(null);
const productos = ref([]);

const columnas = [
    { titulo: "Producto", valor: (o) => `${o.prd_codigo} · ${o.prd_nombre}` },
    { titulo: "Descuento", numerica: true, valor: (o) => `${o.porcentaje} %` },
    { titulo: "Desde", clave: "desde", valor: (o) => formato.fecha(o.desde) },
    { titulo: "Hasta", clave: "hasta", valor: (o) => formato.fecha(o.hasta) },
    { titulo: "Estado", clave: "estado", valor: (o) => o.estado },
    { titulo: "Líneas vendidas", numerica: true, clave: "lineas_vendidas", valor: (o) => o.lineas_vendidas },
];

const exito = (mensaje) => {
    aviso.value = { tipo: "success", mensaje, titulo: null };
    anunciar(mensaje);
};
const fallo = (e) => (aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" });

async function cargar(mensaje) {
    try {
        filas.value = await ProductoModelo.ofertas();
    } catch (e) {
        fallo(e);
    }
    if (mensaje) exito(mensaje);
}

async function cambiar(o, activa) {
    try {
        await ProductoModelo.cambiarOferta(o.id_oferta, { activa });
        await cargar(activa ? "Oferta reactivada." : "Oferta pausada.");
    } catch (e) {
        fallo(e);
    }
}

function nueva() {
    dialogoFormulario({
        titulo: "Nueva oferta",
        textoEnviar: "Registrar oferta",
        campos: [
            { nombre: "idProducto", etiqueta: "Producto", tipo: "seleccion", requerido: true, opciones: productos.value },
            { nombre: "porcentaje", etiqueta: "Descuento (%)", tipo: "porcentaje", requerido: true },
            { nombre: "desde", etiqueta: "Desde", tipo: "fecha", ayuda: "Vacío = desde hoy" },
            { nombre: "hasta", etiqueta: "Hasta", tipo: "fecha", ayuda: "Vacío = sin fecha de fin" },
            { nombre: "descripcion", etiqueta: "Descripción", tipo: "texto", patron: "nombre", max: 100 },
        ],
        alEnviar: async (datos) => {
            await ProductoModelo.crearOferta({ ...datos, idProducto: Number(datos.idProducto) });
            await cargar("Oferta registrada.");
        },
    });
}

onMounted(async () => {
    productos.value = await RecursoModelo.opciones("productos").catch(() => []);
    await cargar();
    cargando.value = false;
});
</script>
