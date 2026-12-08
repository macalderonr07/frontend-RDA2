<!--
  Facturas de proveedores: las cuentas por pagar. Lo facturado, lo pagado y el
  saldo de cada una. El saldo y el permiso los vuelve a exigir la base en cada
  pago; esta pantalla solo evita el error humano (propone el saldo completo y
  muestra los pagos ya hechos para no pagar dos veces lo mismo).
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Facturas de proveedores"
            descripcion="Cuentas por pagar: lo facturado por cada proveedor, lo pagado y el saldo."
        >
            <template v-if="gestionar" #acciones>
                <button type="button" class="btn btn-primary" @click="nuevo">Registrar factura</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <Cargando v-if="cargando" texto="Cargando facturas de proveedores…" />
        <template v-else>
            <Tabla
                titulo="Facturas de proveedores"
                :columnas="columnas"
                :filas="filas"
                :orden="ordenServidor"
                vacio="No hay facturas registradas."
            >
                <template #celda-Estado="{ fila }">
                    <Insignia v-if="fila.saldo <= 0" texto="Pagada" tono="success" />
                    <Insignia v-else-if="fila.vencida" texto="Vencida" tono="danger" />
                    <Insignia v-else texto="Por pagar" tono="warning" />
                </template>
                <template v-if="puedePagar" #acciones="{ fila }">
                    <button v-if="fila.saldo > 0" type="button" class="btn btn-sm btn-outline-primary" @click="pagar(fila)">
                        Registrar pago<span class="visually-hidden"> de la factura {{ fila.numero }} de {{ fila.proveedor }}</span>
                    </button>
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
import { anunciar, el, formato, plural } from "../../core/dom.js";
import { marcarCampo } from "../../core/validacion.js";
import { sesion } from "../../core/sesion.js";
import { CompraModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { dialogo } from "../../views/componentes.js";
import { formulario } from "../../views/formulario.js";

const gestionar = sesion.puede("COMPRA_GESTIONAR");
const puedePagar = sesion.puede("PAGO_REGISTRAR");

const cargando = ref(true);
const filas = ref([]);
const metaPagina = ref(null);
const aviso = ref(null);
const proveedores = ref([]);
const metodos = ref([]);
const estado = { page: 1, orden: null, dir: "asc" };

const columnas = [
    { titulo: "Número", clave: "numero", valor: (c) => c.numero },
    { titulo: "Proveedor", clave: "proveedor", valor: (c) => c.proveedor },
    { titulo: "Emisión", clave: "emision", valor: (c) => formato.fecha(c.emision) },
    { titulo: "Vence", clave: "vencimiento", valor: (c) => formato.fecha(c.vencimiento) },
    { titulo: "Total", numerica: true, clave: "total", valor: (c) => formato.dinero(c.total) },
    { titulo: "Saldo", numerica: true, clave: "saldo", valor: (c) => formato.dinero(c.saldo) },
    { titulo: "Pagado", numerica: true, clave: "pagado", valor: (c) => formato.dinero(c.pagado) },
    { titulo: "Estado", valor: (c) => (c.saldo <= 0 ? "Pagada" : c.vencida ? "Vencida" : "Por pagar") },
];

const ordenAplicado = ref({ clave: null, dir: "asc" });
const ordenServidor = computed(() => ({
    clave: ordenAplicado.value.clave,
    dir: ordenAplicado.value.dir,
    alCambiar: async (clave, dir) => {
        Object.assign(estado, { orden: clave, dir, page: 1 });
        await cargar();
        ordenAplicado.value = { clave, dir };
    },
}));

const exito = (mensaje) => {
    aviso.value = { tipo: "success", mensaje, titulo: null };
    anunciar(mensaje);
};
const fallo = (e) => (aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" });

async function cargar(mensaje) {
    try {
        const { data, meta } = await CompraModelo.comprobantes({
            page: estado.page,
            limit: 20,
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        fallo(e);
    }
    if (mensaje) exito(mensaje);
}

async function irAPagina(n) {
    estado.page = n;
    await cargar();
}

/**
 * Pago (total o parcial) de una factura del proveedor. Se muestran los pagos ya
 * hechos para que nadie pague dos veces lo mismo mirando solo el total.
 */
async function pagar(c) {
    const hechos = await CompraModelo.pagosComprobante(c.id).catch(() => []);
    let d;
    const { form } = formulario({
        campos: [
            { nombre: "idMetodoPago", etiqueta: "Forma de pago", tipo: "seleccion", requerido: true, opciones: metodos.value },
            { nombre: "monto", etiqueta: "Monto (USD)", tipo: "dinero", requerido: true, ayuda: `Como máximo el saldo: ${formato.dinero(c.saldo)}` },
            { nombre: "referencia", etiqueta: "Referencia", tipo: "texto", patron: "texto", max: 60, ayuda: "N.º de transferencia, cheque o comprobante (opcional)" },
        ],
        // lo normal es cancelar el saldo completo: viene propuesto y se puede bajar
        valores: { monto: c.saldo, idMetodoPago: metodos.value.find((x) => /transferencia/i.test(x.etiqueta))?.valor ?? metodos.value[0]?.valor },
        textoEnviar: "Registrar pago",
        alCancelar: () => d.cerrar(),
        alEnviar: async (datos) => {
            await CompraModelo.pagarComprobante(c.id, { ...datos, idMetodoPago: Number(datos.idMetodoPago) });
            d.cerrar();
            await cargar(`Pago registrado en la factura ${c.numero}.`);
        },
    });
    const previos = hechos.length
        ? el("div", { class: "mb-3" },
            el("p", { class: "fw-semibold mb-1" }, `${hechos.length} ${plural("pago", hechos.length)} ya ${hechos.length === 1 ? "registrado" : "registrados"}`),
            el("ul", { class: "small mb-0" }, hechos.map((x) =>
                el("li", {}, `${formato.fecha(x.fecha)} · ${x.metodo} · ${formato.dinero(x.monto)}${x.referencia ? ` · ${x.referencia}` : ""}`))))
        : null;
    d = dialogo({
        titulo: `Pagar ${c.numero} — ${c.proveedor}`,
        contenido: [
            el("p", { class: "text-body-secondary" }, `Total ${formato.dinero(c.total)} · pagado ${formato.dinero(c.pagado)} · saldo ${formato.dinero(c.saldo)}.`),
            previos,
            form,
        ],
        grande: Boolean(previos),
    });
    d.abrir();
}

function nuevo() {
    let d;
    const { form } = formulario({
        campos: [
            { nombre: "idProveedor", etiqueta: "Proveedor", tipo: "seleccion", requerido: true, opciones: proveedores.value },
            {
                nombre: "tipo",
                etiqueta: "Tipo",
                tipo: "opciones",
                requerido: true,
                opciones: [
                    { valor: "01", etiqueta: "Factura" },
                    { valor: "02", etiqueta: "Nota de venta (RIMPE)" },
                    { valor: "00", etiqueta: "Recibo (sin comprobante)" },
                ],
            },
            { nombre: "numero", etiqueta: "Número", tipo: "texto", requerido: true, max: 20, ayuda: "001-001-000000123. En un recibo se genera solo (REC-000001…)." },
            { nombre: "fechaEmision", etiqueta: "Fecha de emisión", tipo: "fecha", requerido: true },
            { nombre: "fechaVencimiento", etiqueta: "Fecha de vencimiento", tipo: "fecha", requerido: true },
            { nombre: "subtotal0", etiqueta: "Subtotal 0 %", tipo: "dinero" },
            { nombre: "subtotalGravado", etiqueta: "Subtotal gravado", tipo: "dinero" },
            { nombre: "iva", etiqueta: "IVA", tipo: "dinero" },
        ],
        textoEnviar: "Registrar",
        alCancelar: () => d.cerrar(),
        alEnviar: async (datos) => {
            // recibo: el numero lo genera el servidor y no lleva IVA
            if (datos.tipo === "00") {
                delete datos.numero;
                datos.subtotalGravado = 0;
                datos.iva = 0;
            }
            await CompraModelo.registrarComprobante({ ...datos, idProveedor: Number(datos.idProveedor) });
            d.cerrar();
            await cargar(datos.tipo === "00" ? "Recibo registrado: el número se generó solo." : "Factura del proveedor registrada.");
        },
    });

    // Al elegir "Recibo": el numero pasa a automatico (solo lectura, NO
    // disabled: un disabled no se puede enfocar ni leer con lector) y no hay IVA
    const tipo = form.elements.namedItem("tipo");
    const numero = form.elements.namedItem("numero");
    const conIva = ["subtotalGravado", "iva"].map((n) => form.elements.namedItem(n));
    let numeroEscrito = "";
    tipo.addEventListener("change", () => {
        const recibo = tipo.value === "00";
        if (recibo) {
            numeroEscrito = numero.value === "Se genera al guardar" ? numeroEscrito : numero.value;
            numero.value = "Se genera al guardar";
        } else if (numero.readOnly) {
            numero.value = numeroEscrito;
        }
        numero.readOnly = recibo;
        numero.toggleAttribute("aria-required", !recibo);
        marcarCampo(numero, null);
        for (const c of conIva) {
            c.disabled = recibo;
            if (recibo) c.value = "";
        }
    });

    d = dialogo({ titulo: "Registrar factura de proveedor", contenido: form, grande: true });
    d.abrir();
}

onMounted(async () => {
    const [prov, met] = await Promise.all([RecursoModelo.opciones("proveedores"), RecursoModelo.opciones("metodos-pago")]);
    proveedores.value = prov;
    metodos.value = met;
    await cargar();
    cargando.value = false;
});
</script>
