<!--
  Ficha de una cotizacion. Mientras esta PENDIENTE se puede ajustar (cambiar
  cantidades, quitar o agregar productos) y despues confirmarse como pedido;
  una vez confirmada ya es un pedido y aqui solo se consulta. Quien manda es
  cot.editable, que lo decide el servidor: el boton no aparece si la API dice
  que no se puede.

  Los precios y el disponible son los de HOY: la cotizacion no reserva nada. Al
  confirmar, el pedido se calcula de nuevo con los precios y ofertas vigentes.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando la cotización…" />

    <template v-else-if="!cot">
        <Alerta tipo="danger" :mensaje="error" />
        <p><a href="#/ventas/cotizaciones">Volver a las cotizaciones</a></p>
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="`Cotización ${cot.numero}`"
            :descripcion="`${cot.cliente} · recibida el ${formato.fecha(cot.fecha)} · ${cot.canal === 'WEB' ? 'tienda en línea' : cot.canal}`"
            :miga="[{ texto: 'Cotizaciones', href: '#/ventas/cotizaciones' }, { texto: cot.numero }]"
        >
            <template v-if="editable" #acciones>
                <button type="button" class="btn btn-primary" @click="acciones.confirmar">Confirmar como pedido</button>
                <button type="button" class="btn btn-outline-danger" @click="acciones.descartar">Descartar</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <p>
            <Insignia v-if="cot.editable" v-bind="vencimiento(cot.vence)" />
            <template v-else>
                <Insignia texto="Confirmada" tono="success" />
                <a :href="`#/ventas/${cot.id_pedido}`">Ver el pedido #{{ cot.id_pedido }}</a>
            </template>
        </p>

        <dl class="row small">
            <dt class="col-sm-2">Contacto</dt>
            <dd class="col-sm-10">{{ [cot.correo, cot.telefono].filter(Boolean).join(" · ") || "—" }}</dd>
            <template v-if="cot.observacion">
                <dt class="col-sm-2">Mensaje</dt>
                <dd class="col-sm-10">{{ cot.observacion }}</dd>
            </template>
        </dl>

        <Tabla titulo="Productos de la cotización" :columnas="columnas" :filas="cot.lineas" vacio="Esta cotización no tiene productos.">
            <template #celda-Producto="{ fila }">
                <span class="fw-semibold">{{ fila.prd_nombre }}</span>
                <span class="d-block small text-body-secondary">
                    {{ fila.var_sku }} · {{ fila.presentacion }}{{ fila.pieza ? ` · pieza ${fila.pieza}` : "" }}
                </span>
            </template>
            <template #celda-Cantidad="{ fila }">
                <!-- Se guarda al SALIR del campo (change), no en cada tecla: una
                     llamada por cambio, no una por digito. -->
                <label class="visually-hidden" :for="`cant-${fila.id_cotizacion_linea}`">
                    Cantidad de {{ fila.prd_nombre }} {{ fila.presentacion }}
                </label>
                <input
                    :id="`cant-${fila.id_cotizacion_linea}`"
                    type="number"
                    class="form-control form-control-sm"
                    style="max-width: 7rem"
                    :value="fila.cantidad"
                    :min="fila.cantidad_minima ?? 0"
                    :step="fila.incremento ?? 1"
                    :inputmode="Number.isInteger(Number(fila.incremento)) ? 'numeric' : 'decimal'"
                    :disabled="!editable"
                    @change="acciones.cambiarCantidad(fila, Number($event.target.value))"
                />
            </template>
            <template #celda-disponible="{ fila }">
                {{ formato.numero(fila.disponible ?? 0) }}
                <template v-if="fila.falta"> <Insignia texto="No alcanza" tono="warning" /></template>
            </template>
            <template v-if="editable" #acciones="{ fila }">
                <button
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    :aria-label="`Quitar ${fila.prd_nombre}`"
                    @click="acciones.quitarLinea(fila)"
                >Quitar</button>
            </template>
        </Tabla>

        <p class="fs-5">
            Total estimado (IVA incluido): <strong>{{ formato.dinero(cot.totalEstimado) }}</strong>
            <span class="d-block small text-body-secondary">
                Con los precios de hoy. Al confirmar, el pedido se calcula con los precios y ofertas vigentes.
            </span>
        </p>

        <button v-if="editable" type="button" class="btn btn-outline-primary" @click="acciones.agregarProducto">
            Agregar producto
        </button>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, formato } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { CotizacionModelo } from "../../models/negocio.model.js";
import { usarAccionesCotizacion, vencimiento } from "../cotizacion-acciones.js";

const props = defineProps({ id: { type: String, required: true } });

const puede = sesion.puede("VENTA_REGISTRAR");
const cargando = ref(true);
const cot = ref(null);
const error = ref(null);
const aviso = ref(null);

const editable = computed(() => Boolean(cot.value?.editable) && puede);

const columnas = [
    { titulo: "Producto", valor: (l) => l.prd_nombre },
    { titulo: "Cantidad", valor: (l) => formato.numero(l.cantidad) },
    { titulo: "Precio actual", numerica: true, valor: (l) => (l.precio != null ? formato.dinero(l.precio) : "Ya no se vende") },
    { titulo: "Subtotal", numerica: true, valor: (l) => (l.subtotal != null ? formato.dinero(l.subtotal) : "—") },
    { titulo: "Disponible hoy", numerica: true, clave: "disponible", valor: (l) => formato.numero(l.disponible ?? 0) },
];

const avisar = {
    exito(mensaje) {
        aviso.value = { tipo: "success", mensaje, titulo: null };
        anunciar(mensaje);
    },
    error(e, titulo = "No se pudo completar la acción") {
        aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo };
    },
};

const acciones = usarAccionesCotizacion({
    cot,
    avisar,
    refrescar: async (mensaje) => {
        if (mensaje) avisar.exito(mensaje);
    },
});

onMounted(async () => {
    try {
        cot.value = await CotizacionModelo.obtener(props.id);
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
