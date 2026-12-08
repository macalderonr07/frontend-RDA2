<!--
  Ficha de una orden de compra. Las acciones que se ofrecen dependen del estado
  y del permiso, y son las que la BASE va a aceptar:

    BORRADOR  -> emitir al proveedor, anular
    EMITIDA   -> registrar recepcion (si queda algo pendiente), cerrar, anular
    CERRADA / ANULADA -> nada (son finales)

  La recepcion se cuenta en la unidad del PROVEEDOR, no en la del inventario:
  rollos, planchas, conos, o la medida de cada banda de un paquete. Cada banda y
  cada plancha entra como su propio lote, con un codigo que genera la base.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando la orden…" />

    <template v-else-if="!oc">
        <EncabezadoVista titulo="Orden de compra" />
        <Alerta tipo="danger" titulo="No se pudo abrir la orden" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="`Orden de compra OC-${oc.idOrdenCompra}`"
            :descripcion="descripcion"
            :miga="[{ texto: 'Órdenes de compra', href: '#/compras' }, { texto: `OC-${oc.idOrdenCompra}` }]"
        >
            <template #acciones>
                <button v-if="gestionar && oc.estado === 'BORRADOR'" type="button" class="btn btn-primary" @click="emitir">
                    Emitir al proveedor
                </button>
                <!-- Solo si la API dice que la orden se puede corregir: nada
                     recibido y todavia en borrador. Lo decide el servidor. -->
                <a v-if="gestionar && oc.editable" class="btn btn-outline-primary" :href="`#/compras/${oc.idOrdenCompra}/editar`">
                    Corregir líneas
                </a>
                <button
                    v-if="puedeRecibir && oc.estado === 'EMITIDA' && pendiente"
                    type="button"
                    class="btn btn-primary"
                    @click="recibir"
                >Registrar recepción</button>
                <button v-if="gestionar && oc.estado === 'EMITIDA'" type="button" class="btn btn-outline-secondary" @click="cerrar">
                    Cerrar
                </button>
                <button
                    v-if="gestionar && ['BORRADOR', 'EMITIDA'].includes(oc.estado)"
                    type="button"
                    class="btn btn-outline-danger"
                    @click="anular"
                >Anular</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <p>
            Estado: <Insignia :texto="oc.estado" :tono="TONO[oc.estado]" />
            · Total pactado: <strong>{{ formato.dinero(oc.total) }}</strong>
        </p>
        <p v-if="oc.observacion" class="text-body-secondary">{{ oc.observacion }}</p>

        <Tabla titulo="Líneas de la orden" :columnas="columnas" :filas="oc.lineas" vacio="Esta orden no tiene líneas.">
            <template #celda-cantidad_pedida="{ fila }">
                {{ formato.numero(fila.cantidad_pedida) }} {{ fila.unidad }}
                <span v-if="fila.compra_factor" class="d-block small text-body-secondary">{{ enUnidadDeCompra(fila, fila.cantidad_pedida) }}</span>
            </template>
            <template #celda-costo_pactado="{ fila }">
                {{ formato.dinero(fila.costo_pactado) }} /{{ fila.unidad }}
                <span v-if="fila.compra_factor" class="d-block small text-body-secondary">
                    {{ formato.dinero(fila.costo_pactado * fila.compra_factor) }} por {{ plural(nombreCompra(fila.compra_descripcion), 1) }}
                </span>
            </template>
            <template #celda-cantidad_recibida="{ fila }">
                {{ formato.numero(fila.cantidad_recibida) }} {{ fila.unidad }}
                <span v-if="fila.compra_factor" class="d-block small text-body-secondary">{{ enUnidadDeCompra(fila, fila.cantidad_recibida) }}</span>
            </template>
            <template #celda-cantidad_pendiente="{ fila }">
                {{ formato.numero(fila.cantidad_pendiente) }} {{ fila.unidad }}
                <span v-if="fila.compra_factor" class="d-block small text-body-secondary">{{ enUnidadDeCompra(fila, fila.cantidad_pendiente) }}</span>
            </template>
        </Tabla>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, el, enUnidadCompra, formato, nombreCompra, plural } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { CompraModelo } from "../../models/negocio.model.js";
import { confirmar, dialogo } from "../../views/componentes.js";
import { bandasPorPaquete } from "../../views/compra.view.js";
import { formulario } from "../../views/formulario.js";
import { TONO } from "../compras.js";

const props = defineProps({ id: { type: String, required: true } });

const gestionar = sesion.puede("COMPRA_GESTIONAR");
const puedeRecibir = sesion.puede("INV_RECEPCIONAR");

const cargando = ref(true);
const oc = ref(null);
const error = ref(null);
const aviso = ref(null);

const pendiente = computed(() => oc.value.lineas.some((l) => l.cantidad_pendiente > 0));
const descripcion = computed(() => {
    const o = oc.value;
    return `${o.proveedor?.nombre ?? ""} · ${formato.fecha(o.fecha)}${o.fechaEntregaEsperada ? ` · entrega esperada ${formato.fecha(o.fechaEntregaEsperada)}` : ""}`;
});

const enUnidadDeCompra = (l, base) =>
    enUnidadCompra(base, { descripcion: l.compra_descripcion, factor: l.compra_factor, unidad: l.unidad });

const columnas = [
    { titulo: "SKU", clave: "var_sku", valor: (l) => l.var_sku },
    { titulo: "Producto", clave: "prd_nombre", valor: (l) => l.prd_nombre },
    { titulo: "Pedido", numerica: true, clave: "cantidad_pedida", valor: (l) => `${formato.numero(l.cantidad_pedida)} ${l.unidad}` },
    { titulo: "Costo sin IVA", numerica: true, clave: "costo_pactado", valor: (l) => formato.dinero(l.costo_pactado) },
    { titulo: "Recibido", numerica: true, clave: "cantidad_recibida", valor: (l) => `${formato.numero(l.cantidad_recibida)} ${l.unidad}` },
    { titulo: "Pendiente", numerica: true, clave: "cantidad_pendiente", valor: (l) => `${formato.numero(l.cantidad_pendiente)} ${l.unidad}` },
];

const exito = (mensaje) => {
    aviso.value = { tipo: "success", mensaje, titulo: null };
    anunciar(mensaje);
};
const fallo = (e) => (aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" });

async function cargar(mensaje) {
    try {
        oc.value = await CompraModelo.orden(props.id);
    } catch (e) {
        error.value = e?.message ?? String(e);
        oc.value = null;
        return;
    }
    if (mensaje) exito(mensaje);
}

async function cambiar(nuevo, titulo, mensaje) {
    if (!(await confirmar({ titulo, mensaje: `${mensaje} ¿Continuar?`, textoConfirmar: titulo, peligro: nuevo === "ANULADA" }))) return;
    try {
        await CompraModelo.cambiarEstado(props.id, nuevo);
        await cargar(`La orden quedó ${nuevo.toLowerCase()}.`);
    } catch (e) {
        fallo(e);
    }
}
const emitir = () => cambiar("EMITIDA", "Emitir al proveedor", "La orden queda emitida y bodega podrá recibirla.");
const cerrar = () => cambiar("CERRADA", "Cerrar la orden", "No se recibirá lo pendiente.");
const anular = () => cambiar("ANULADA", "Anular la orden", "La anulación no se puede deshacer.");

/**
 * Dialogo de recepcion. Sigue siendo el formulario imperativo porque
 * bandasPorPaquete() necesita el <form> y sus reglas para ir agregando un
 * campo por banda mientras se escribe cuantas llegaron, y porque es lo que ya
 * se verifica con axe. Se convierte en la ultima etapa.
 */
function recibir() {
    const pendientes = oc.value.lineas.filter((l) => l.cantidad_pendiente > 0);
    // Cada linea se recibe en SU unidad de compra:
    //  - rollos, conos, galones (contenido fijo): se cuentan; entra la cantidad x contenido;
    //  - planchas (contenido fijo, cada una es una pieza): se cuentan; entra un lote por plancha;
    //  - paquete de bandas (cada pieza mide distinto): se escribe la medida de cada banda;
    //  - sin unidad de compra: la cantidad en la unidad del inventario.
    const modo = (l) => (l.compra_descripcion && l.compra_factor ? (l.por_pieza ? "piezasFijas" : "unidades") : l.por_pieza ? "medidas" : "base");
    const nombre = (l) => nombreCompra(l.compra_descripcion);
    const pendienteTexto = (l) =>
        `Pendiente: ${formato.numero(l.cantidad_pendiente)} ${l.unidad}${l.compra_factor ? ` (${enUnidadDeCompra(l, l.cantidad_pendiente)})` : ""}.`;

    // El codigo de cada lote lo genera la base (OC<orden>-<n>): no se escribe.
    const campos = pendientes.map((l) => {
        const id = l.id_detalle_orden_compra;
        const m = modo(l);
        if (m === "medidas") {
            return {
                nombre: `b${id}`,
                etiqueta: `${l.var_sku}: ${l.compra_descripcion ? "bandas que llegaron en el paquete" : "piezas que llegaron"}`,
                tipo: "entero",
                paso: 1,
                ayuda: `${pendienteTexto(l)} Escribe cuántas y después la medida de cada una. Vacío o 0 = no llegó.`,
            };
        }
        if (m === "base") {
            return {
                nombre: `c${id}`,
                etiqueta: `${l.var_sku}: cantidad recibida (${l.unidad})`,
                tipo: "cantidad",
                paso: l.paso ?? 1,
                ayuda: `${pendienteTexto(l)} Vacío o 0 = no llegó.`,
            };
        }
        return {
            nombre: `u${id}`,
            etiqueta: `${l.var_sku}: ${plural(nombre(l))} recibidos (de ${formato.numero(l.compra_factor)} ${l.unidad})`,
            tipo: "entero",
            paso: 1,
            ayuda: `${pendienteTexto(l)}${m === "piezasFijas" ? ` Cada ${plural(nombre(l), 1)} entra como su propio lote.` : ""} Vacío o 0 = no llegó.`,
        };
    });

    const valores = Object.fromEntries(
        pendientes.flatMap((l) => {
            const m = modo(l);
            if (m === "base") return [[`c${l.id_detalle_orden_compra}`, l.cantidad_pendiente]];
            if (m === "unidades" || m === "piezasFijas") return [[`u${l.id_detalle_orden_compra}`, Math.floor((l.cantidad_pendiente + 1e-9) / l.compra_factor)]];
            return [];
        })
    );

    let d;
    const bandas = new Map(); // id de linea -> medidas() de sus bandas
    const { form, reglas } = formulario({
        campos,
        valores,
        textoEnviar: "Registrar recepción",
        alCancelar: () => d.cerrar(),
        alEnviar: async (datos) => {
            const lineas = pendientes
                .flatMap((l) => {
                    const id = l.id_detalle_orden_compra;
                    const m = modo(l);
                    if (m === "base") return [{ idDetalleOrdenCompra: id, cantidad: Number(datos[`c${id}`] ?? 0) }];
                    if (m === "unidades") return [{ idDetalleOrdenCompra: id, cantidad: Math.round(Number(datos[`u${id}`] ?? 0) * l.compra_factor * 1000) / 1000 }];
                    // piezas: una linea (un lote) por plancha o por banda
                    const medidas = m === "piezasFijas"
                        ? Array.from({ length: Number(datos[`u${id}`] ?? 0) }, () => l.compra_factor)
                        : bandas.get(id).medidas();
                    return medidas.map((cantidad) => ({ idDetalleOrdenCompra: id, cantidad }));
                })
                .filter((l) => l.cantidad > 0);

            if (lineas.length === 0) {
                const e = new Error("Indica la cantidad recibida de al menos un producto.");
                e.detalles = [];
                throw e;
            }
            // las bandas de un paquete no pueden sumar mas de lo pendiente
            for (const l of pendientes.filter((x) => modo(x) === "medidas")) {
                const total = bandas.get(l.id_detalle_orden_compra).medidas().reduce((s, x) => s + x, 0);
                if (total > l.cantidad_pendiente + 1e-9) {
                    const e = new Error(
                        `${l.var_sku}: las bandas suman ${formato.numero(total)} ${l.unidad} y solo quedan ${formato.numero(l.cantidad_pendiente)} pendientes.`
                    );
                    e.detalles = [{ campo: `b${l.id_detalle_orden_compra}`, mensaje: "Las bandas suman más de lo pendiente." }];
                    throw e;
                }
            }
            await CompraModelo.recepcionar(oc.value.idOrdenCompra, { lineas });
            d.cerrar();
            await cargar("Recepción registrada: los lotes entraron al inventario con su costo.");
        },
    });

    for (const l of pendientes.filter((x) => modo(x) === "medidas")) {
        bandas.set(
            l.id_detalle_orden_compra,
            bandasPorPaquete({ form, reglas, id: l.id_detalle_orden_compra, unidad: l.unidad, pendiente: l.cantidad_pendiente })
        );
    }

    d = dialogo({
        titulo: `Recepción de la OC-${oc.value.idOrdenCompra}`,
        contenido: [
            el(
                "p",
                { class: "text-body-secondary" },
                "Cuenta lo que llegó en la unidad del proveedor: rollos, planchas, conos… En un paquete de bandas indica cuántas llegaron y la medida de cada una. Cada banda y cada plancha entra como su propio lote, con un código que se genera solo (por ejemplo, OC21-1)."
            ),
            form,
        ],
        grande: true,
    });
    d.abrir();
}

onMounted(async () => {
    await cargar();
    const mensaje = sessionStorage.getItem("ce_admin_mensaje");
    sessionStorage.removeItem("ce_admin_mensaje");
    if (mensaje && oc.value) exito(mensaje);
    cargando.value = false;
});
</script>
