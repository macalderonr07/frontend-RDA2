<!--
  Ficha de un pedido: lo que se vendio, lo que se cobro, los comprobantes y las
  deudas que dejo. Las acciones que se ofrecen son las que la BASE va a aceptar
  en ese estado y con esos permisos, para no ofrecer algo que va a fallar:

    PEN (pendiente) -> cobrar, corregir productos (solo si no entro dinero ni
                       hay comprobante), facturar a credito, cancelar
    PAG (pagado)    -> emitir comprobante, cobrar lo que falte, cancelar
    FAC (facturado) -> despachar, entregar, cobrar el saldo si quedo a credito
    DES             -> entregar
    CAN             -> nada

  Las reglas (precio vigente, oferta, volumen, stock, reserva de bandas,
  estados) las aplica la base: aqui solo se guia y se muestran sus mensajes.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando el pedido…" />

    <template v-else-if="!p">
        <EncabezadoVista titulo="Pedido" />
        <Alerta tipo="danger" titulo="No se pudo abrir el pedido" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="`Pedido #${p.id_pedido}`"
            :descripcion="descripcion"
            :miga="[{ texto: 'Pedidos', href: '#/ventas' }, { texto: `#${p.id_pedido}` }]"
        >
            <template #acciones>
                <button v-if="puede.pago && ['PEN', 'PAG', 'FAC'].includes(p.estado) && saldo > 0" type="button" class="btn btn-primary" @click="acciones.pagar(p, saldo)">
                    Registrar pago
                </button>
                <!-- corregir los productos solo mientras no haya entrado dinero -->
                <a
                    v-if="puede.venta && p.estado === 'PEN' && Number(p.pagado) === 0 && p.comprobantes.length === 0"
                    class="btn btn-outline-primary"
                    :href="`#/ventas/${p.id_pedido}/editar`"
                >Corregir productos</a>
                <button v-if="puede.facturar && p.estado === 'PAG' && p.comprobantes.length === 0" type="button" class="btn btn-primary" @click="acciones.facturar(p, false)">
                    Emitir comprobante
                </button>
                <!-- venta a credito: se factura sin estar pagado y el saldo queda como cuenta por cobrar -->
                <button
                    v-if="puede.facturar && puede.credito && p.estado === 'PEN' && saldo > 0 && p.comprobantes.length === 0"
                    type="button"
                    class="btn btn-outline-primary"
                    @click="acciones.facturar(p, true)"
                >Facturar a crédito</button>
                <button v-if="puede.credito && p.estado !== 'CAN'" type="button" class="btn btn-outline-secondary" @click="acciones.avance(p)">
                    Avance de dinero
                </button>
                <button v-if="puede.despachar && p.estado === 'FAC'" type="button" class="btn btn-outline-primary" @click="acciones.cambiar('DES', 'Marcar despachado')">
                    Marcar despachado
                </button>
                <button v-if="puede.despachar && ['FAC', 'DES'].includes(p.estado)" type="button" class="btn btn-outline-primary" @click="acciones.cambiar('ENT', 'Marcar entregado')">
                    Marcar entregado
                </button>
                <button v-if="puede.venta && ['PEN', 'PAG'].includes(p.estado)" type="button" class="btn btn-outline-danger" @click="acciones.cambiar('CAN', 'Cancelar pedido')">
                    Cancelar pedido
                </button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <p>
            Estado: <Insignia :texto="nombreEstado(p.estado)" :tono="tonoEstado(p.estado)" />
            <template v-if="saldo > 0"> · Saldo por cobrar: <strong>{{ formato.dinero(saldo) }}</strong></template>
        </p>
        <p v-if="p.observacion" class="text-body-secondary">{{ p.observacion }}</p>
        <p>
            <span class="fw-semibold">Entrega: </span>
            <template v-if="p.envio">
                a domicilio, {{ p.envio.direccion }}{{ p.envio.costo ? ` (envío ${formato.dinero(p.envio.costo)})` : "" }}
            </template>
            <template v-else>retira en el local</template>
        </p>

        <Tabla titulo="Líneas del pedido" :columnas="columnas" :filas="p.lineas" vacio="Este pedido no tiene líneas.">
            <template #celda-Producto="{ fila }">
                {{ fila.prd_nombre }}
                <span class="d-block small text-body-secondary">{{ fila.var_sku }}{{ fila.pieza ? ` · banda ${fila.pieza}` : "" }}</span>
            </template>
        </Tabla>

        <dl class="row mb-4">
            <template v-for="t in totales" :key="t.titulo">
                <dt class="col-6 col-sm-3">{{ t.titulo }}</dt>
                <dd class="col-6 col-sm-3 text-end">{{ formato.dinero(t.valor) }}</dd>
            </template>
        </dl>

        <div class="grilla-form">
            <section aria-labelledby="tituloPagos">
                <h2 class="h5" id="tituloPagos">Pagos</h2>
                <Tabla titulo="Pagos del pedido" :columnas="columnasPagos" :filas="p.pagos" vacio="Sin pagos." />
            </section>
            <section aria-labelledby="tituloHistorial">
                <h2 class="h5" id="tituloHistorial">Historial</h2>
                <ol class="list-group list-group-numbered">
                    <li v-for="(h, i) in p.historial" :key="i" class="list-group-item">
                        {{ h.estado }} · {{ formato.fechaHora(h.fecha) }}{{ h.observacion ? ` · ${h.observacion}` : "" }}
                    </li>
                </ol>
            </section>
        </div>

        <section v-if="p.cuentas.length" class="mt-4" aria-labelledby="tituloCuentas">
            <h2 class="h5" id="tituloCuentas">Cuentas por cobrar de este pedido</h2>
            <Tabla titulo="Cuentas por cobrar del pedido" :columnas="columnasCuentas" :filas="p.cuentas" />
            <p class="small"><a href="#/ventas/cobros">Registrar un abono en Cuentas por cobrar</a></p>
        </section>

        <section v-if="p.comprobantes.length" class="mt-4" aria-labelledby="tituloComprobantes">
            <h2 class="h5" id="tituloComprobantes">Comprobantes</h2>
            <Tabla titulo="Comprobantes" :columnas="columnasComprobantes" :filas="p.comprobantes" />
        </section>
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
import { VentaModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { usarAccionesPedido } from "../venta-acciones.js";
import { CANALES, nombreEstado, tonoEstado } from "../ventas.js";

const props = defineProps({ id: { type: String, required: true } });

const puede = {
    pago: sesion.puede("PAGO_REGISTRAR"),
    venta: sesion.puede("VENTA_REGISTRAR"),
    facturar: sesion.puede("VENTA_FACTURAR"),
    credito: sesion.puede("CREDITO_OTORGAR"),
    despachar: sesion.puede("PEDIDO_DESPACHAR"),
};

const cargando = ref(true);
const p = ref(null);
const error = ref(null);
const aviso = ref(null);
const opciones = { metodos: [], puntos: [], motivos: [] };

const saldo = computed(() => Math.round((p.value.total - p.value.cubierto) * 100) / 100);
const descripcion = computed(() => {
    const x = p.value;
    return `${CANALES[x.canal] ?? x.canal} · ${formato.fechaHora(x.fecha)} · ${x.cliente}${x.vendedor ? ` · vendió ${x.vendedor}` : ""}`;
});
const totales = computed(() => [
    { titulo: "Subtotal 0 %", valor: p.value.subtotal_0 },
    { titulo: "Subtotal gravado", valor: p.value.subtotal_gravado },
    { titulo: "Descuento", valor: p.value.descuento },
    { titulo: "IVA", valor: p.value.iva },
    { titulo: "Total", valor: p.value.total },
    { titulo: "Pagado", valor: p.value.pagado },
]);

const columnas = [
    { titulo: "Producto", valor: (l) => l.prd_nombre },
    { titulo: "Forma de venta", clave: "presentacion", valor: (l) => l.presentacion },
    { titulo: "Cantidad", numerica: true, clave: "cantidad", valor: (l) => formato.numero(l.cantidad) },
    { titulo: "Precio con IVA", numerica: true, clave: "precio_con_iva", valor: (l) => formato.dinero(l.precio_con_iva) },
    {
        titulo: "Descuentos",
        valor: (l) => [l.pct_oferta ? `Oferta ${l.pct_oferta} %` : null, l.pct_volumen ? `Volumen ${l.pct_volumen} %` : null].filter(Boolean).join(" · ") || "—",
    },
    { titulo: "Total con IVA", numerica: true, clave: "total_con_iva", valor: (l) => formato.dinero(l.total_con_iva) },
];
const columnasPagos = [
    { titulo: "Fecha", clave: "fecha", valor: (x) => formato.fechaHora(x.fecha) },
    { titulo: "Método", clave: "metodo", valor: (x) => x.metodo },
    { titulo: "Monto", numerica: true, clave: "monto", valor: (x) => formato.dinero(x.monto) },
    { titulo: "Estado", clave: "estado", valor: (x) => x.estado },
];
const columnasCuentas = [
    { titulo: "Tipo", clave: "tipo", valor: (c) => (c.tipo === "AVANCE" ? `Avance de dinero${c.motivo ? ` (${c.motivo})` : ""}` : "Venta a crédito") },
    { titulo: "Concepto", clave: "concepto", valor: (c) => c.concepto },
    { titulo: "Vence", clave: "vencimiento", valor: (c) => formato.fecha(c.vencimiento) },
    { titulo: "Monto", numerica: true, clave: "monto", valor: (c) => formato.dinero(c.monto) },
    { titulo: "Saldo", numerica: true, clave: "saldo", valor: (c) => formato.dinero(c.saldo) },
];
const columnasComprobantes = [
    { titulo: "Tipo", clave: "tipo_comprobante", valor: (c) => c.tipo_comprobante },
    { titulo: "Número", clave: "numero", valor: (c) => c.numero },
    { titulo: "A nombre de", clave: "razon_social", valor: (c) => c.razon_social },
    { titulo: "Total", numerica: true, clave: "total", valor: (c) => formato.dinero(c.total) },
    { titulo: "SRI", clave: "estado_sri", valor: (c) => formato.texto(c.estado_sri) },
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

async function cargar(mensaje) {
    try {
        p.value = await VentaModelo.pedido(props.id);
    } catch (e) {
        error.value = e?.message ?? String(e);
        p.value = null;
        return;
    }
    if (mensaje) avisar.exito(mensaje);
}

const acciones = usarAccionesPedido({ id: props.id, recargar: cargar, avisar, opciones });

onMounted(async () => {
    const [metodos, puntos, motivos] = await Promise.all(
        ["metodos-pago", "puntos-emision", "motivos-avance"].map((r) => RecursoModelo.opciones(r))
    );
    Object.assign(opciones, { metodos, puntos, motivos });
    await cargar();
    const mensaje = sessionStorage.getItem("ce_admin_mensaje");
    sessionStorage.removeItem("ce_admin_mensaje");
    if (mensaje && p.value) avisar.exito(mensaje);
    cargando.value = false;
});
</script>
