<!--
  Cuentas por cobrar: ventas a credito y avances de dinero con saldo. Un abono
  se aplica primero a lo que vence antes, y eso lo decide la BASE: aqui solo se
  registra el cliente, el monto y como pago.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Cuentas por cobrar"
            descripcion="Ventas a crédito y avances con saldo. Un abono se aplica primero a lo que vence antes."
        >
            <template v-if="puede" #acciones>
                <button type="button" class="btn btn-primary" @click="abonar">Registrar abono</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <Cargando v-if="cargando" texto="Cargando cuentas por cobrar…" />
        <Tabla v-else titulo="Cuentas por cobrar con saldo" :columnas="columnas" :filas="filas" vacio="No hay cuentas por cobrar con saldo.">
            <template #celda-Estado="{ fila }">
                <Insignia v-if="fila.dias_vencida > 0" :texto="`Vencida ${fila.dias_vencida} días`" tono="danger" />
                <Insignia v-else texto="Al día" tono="success" />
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
import { VentaModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { dialogoFormulario } from "../dialogos.js";

const puede = sesion.puede("PAGO_REGISTRAR");
const cargando = ref(true);
const filas = ref([]);
const aviso = ref(null);
const clientes = ref([]);
const metodos = ref([]);

const columnas = [
    { titulo: "Cliente", clave: "cliente", valor: (c) => c.cliente },
    { titulo: "Concepto", valor: (c) => formato.texto(c.concepto ?? c.tipo) },
    { titulo: "Vence", clave: "vencimiento", valor: (c) => formato.fecha(c.vencimiento) },
    { titulo: "Monto", numerica: true, clave: "monto", valor: (c) => formato.dinero(c.monto) },
    { titulo: "Saldo", numerica: true, clave: "saldo", valor: (c) => formato.dinero(c.saldo) },
    { titulo: "Estado", valor: (c) => (c.dias_vencida > 0 ? `Vencida ${c.dias_vencida} días` : "Al día") },
];

const exito = (mensaje) => {
    aviso.value = { tipo: "success", mensaje, titulo: null };
    anunciar(mensaje);
};

async function cargar(mensaje) {
    try {
        filas.value = await VentaModelo.cuentasPorCobrar();
    } catch (e) {
        aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" };
    }
    if (mensaje) exito(mensaje);
}

const abonar = () =>
    dialogoFormulario({
        titulo: "Registrar abono",
        textoEnviar: "Registrar abono",
        campos: [
            { nombre: "idCliente", etiqueta: "Cliente", tipo: "seleccion", requerido: true, opciones: clientes.value },
            { nombre: "monto", etiqueta: "Monto (USD)", tipo: "dinero", requerido: true },
            { nombre: "idMetodoPago", etiqueta: "Método de pago", tipo: "seleccion", requerido: true, opciones: metodos.value },
            { nombre: "referencia", etiqueta: "Referencia", tipo: "texto", patron: "texto", max: 60 },
        ],
        alEnviar: async (d) => {
            await VentaModelo.abonar({ ...d, idCliente: Number(d.idCliente), idMetodoPago: Number(d.idMetodoPago) });
            await cargar("Abono registrado.");
        },
    });

onMounted(async () => {
    const [cli, met] = await Promise.all([RecursoModelo.opciones("clientes"), RecursoModelo.opciones("metodos-pago")]);
    clientes.value = cli;
    metodos.value = met;
    await cargar();
    cargando.value = false;
});
</script>
