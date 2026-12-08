<!--
  Venta de mostrador, en el orden en que se atiende:
   1. CLIENTE: se busca por nombre, cedula, RUC o telefono; si no esta, se crea
      ahi mismo (con o sin datos de facturacion) y queda elegido.
   2. ENTREGA: retira en el local (la direccion es opcional) o pedido a
      domicilio (la direccion es obligatoria; se elige o se crea).
   3. PRODUCTOS: se busca el producto y se especifica en un dialogo (varias
      bandas, varias tallas o varios cortes en un solo ingreso).
   4. REGISTRAR: la base aplica precio, oferta, volumen y reserva el stock.

  Con `id` es la CORRECCION de un pedido que todavia no se cobro. Es la misma
  pantalla porque es el mismo trabajo (elegir productos y cantidades con sus
  minimos, incrementos y disponible); al corregir, el cliente, el canal y la
  entrega ya estan decididos y no se tocan, y al guardar se reemplazan las
  lineas (PUT) en vez de crear un pedido (POST).

  El paso 2 se VE desde el inicio aunque todavia no se pueda usar: asi se sabe
  cuantos pasos hay y en cual se esta, en vez de que aparezca algo nuevo de
  golpe. Su contenido se habilita recien con el cliente elegido.
-->
<template>
    <Cargando v-if="cargando" />

    <section v-else-if="impedimento" aria-labelledby="tituloVista">
        <EncabezadoVista :titulo="tituloVista" />
        <Alerta :tipo="impedimento.tipo" :mensaje="impedimento.mensaje" />
        <p v-if="impedimento.volver">
            <a class="btn btn-outline-secondary" :href="`#/ventas/${props.id}`">Volver al pedido</a>
        </p>
    </section>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista :titulo="tituloVista" :descripcion="descripcion" :miga="miga" />

        <!-- 1 -->
        <section class="card mb-3" aria-labelledby="tituloCliente">
            <div class="card-body">
                <h2 ref="refTituloCliente" class="h5" id="tituloCliente" tabindex="-1">1. Cliente</h2>

                <div v-if="!cliente">
                    <form role="search" aria-label="Buscar cliente" class="d-flex flex-wrap gap-2 align-items-end" @submit.prevent="buscarCliente">
                        <div class="flex-grow-1">
                            <label class="form-label" :for="idBuscaCli">Buscar cliente</label>
                            <input
                                :id="idBuscaCli"
                                v-model="qCliente"
                                name="q"
                                type="search"
                                class="form-control"
                                placeholder="Nombre, cédula, RUC o teléfono"
                                autocomplete="off"
                                :aria-describedby="`${idBuscaCli}-error`"
                                :data-error="`${idBuscaCli}-error`"
                            />
                            <div :id="`${idBuscaCli}-error`" class="invalid-feedback" aria-live="polite"></div>
                        </div>
                        <button type="submit" class="btn btn-outline-primary">Buscar</button>
                        <button type="button" class="btn btn-outline-secondary" @click="abrirAlta(qCliente)">Cliente nuevo</button>
                    </form>

                    <div class="mt-2" aria-live="polite">
                        <p v-if="avisoCliente" class="text-danger-emphasis mb-0" role="status">{{ avisoCliente }}</p>
                        <Alerta v-else-if="errorCliente" tipo="danger" :mensaje="errorCliente" />
                        <ul v-else-if="clientes && clientes.length" class="list-group" :aria-label="`Clientes encontrados: ${clientes.length}`">
                            <li
                                v-for="c in clientes"
                                :key="c.idCliente"
                                class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                            >
                                <span>
                                    <span class="fw-semibold">{{ c.nombre }}</span>
                                    <span class="d-block small text-body-secondary">{{ detalleCliente(c) }}</span>
                                </span>
                                <button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Elegir a ${c.nombre}`" @click="elegirCliente(c)">
                                    Elegir
                                </button>
                            </li>
                        </ul>
                        <div v-else-if="clientes" class="alert alert-light border mb-0" role="status">
                            <p class="mb-2">No encontramos a «{{ buscado }}».</p>
                            <button type="button" class="btn btn-primary" @click="abrirAlta(buscado)">Crear este cliente</button>
                        </div>
                    </div>
                </div>

                <div v-else class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                    <div>
                        <p class="fs-5 fw-semibold mb-1">{{ cliente.nombre }}</p>
                        <p class="small mb-0">
                            {{ identificaciones.length ? `Factura a nombre de: ${identificaciones.join("; ")}` : "Sin datos de facturación todavía (se crean al emitir la factura)." }}
                        </p>
                        <p v-if="cliente.telefonos.length" class="small mb-0">Teléfono: {{ cliente.telefonos.join(", ") }}</p>
                    </div>
                    <!-- al corregir, el cliente del pedido no se cambia desde aqui -->
                    <button v-if="!editando" type="button" class="btn btn-sm btn-outline-secondary" @click="cambiarCliente">Cambiar cliente</button>
                </div>

                <hr />

                <!-- el canal de un pedido que ya existe no se cambia al corregirlo -->
                <p v-if="editando" class="small text-body-secondary">Canal: {{ pedido?.canal ?? "—" }}.</p>
                <div v-else class="grilla-form">
                    <Campo
                        v-model="canal"
                        :def="{ nombre: 'canal', etiqueta: 'Canal', tipo: 'opciones', requerido: true, opciones: CANALES_VENTA }"
                    />
                </div>

                <!-- 2. Entrega -->
                <div ref="zonaEntregaEl">
                    <p v-if="editando" class="small text-body-secondary mb-0">
                        {{ pedido?.envio ? `Entrega a domicilio: ${pedido.envio.direccion}.` : "Entrega: retira en el local." }}
                        Aquí solo se corrigen los productos.
                    </p>
                    <template v-else>
                        <fieldset class="mb-2">
                            <legend class="form-label fs-6 fw-semibold">Entrega</legend>
                            <div v-for="o in FORMAS_ENTREGA" :key="o.valor" class="form-check form-check-inline">
                                <input
                                    :id="`${idEntrega}-${o.valor}`"
                                    v-model="entrega"
                                    class="form-check-input"
                                    type="radio"
                                    name="entrega"
                                    :value="o.valor"
                                />
                                <label class="form-check-label" :for="`${idEntrega}-${o.valor}`">{{ o.texto }}</label>
                            </div>
                        </fieldset>

                        <p v-if="entrega === 'domicilio' && !cliente" class="small">Elige primero el cliente para escoger su dirección.</p>
                        <template v-else-if="entrega === 'domicilio'">
                            <div class="grilla-form">
                                <Campo v-model="idDireccion" :def="defDireccion" />
                                <Campo v-model="costoEnvio" :def="DEF_COSTO_ENVIO" />
                            </div>
                            <button type="button" class="btn btn-sm btn-outline-primary" @click="agregarDireccion">Agregar dirección</button>
                        </template>
                    </template>
                </div>
            </div>
        </section>

        <!-- 3 -->
        <section class="card mb-3" aria-labelledby="tituloProductos">
            <div class="card-body">
                <h2 class="h5" id="tituloProductos">2. Productos</h2>
                <p v-if="!cliente" class="text-body-secondary mb-0">Primero elige o crea el cliente; luego aquí agregas los productos.</p>

                <div :hidden="!cliente">
                    <form role="search" aria-label="Buscar productos para la venta" class="d-flex flex-wrap gap-2 align-items-end" @submit.prevent="buscarProductos">
                        <div class="flex-grow-1">
                            <label class="form-label" :for="idBusca">Buscar producto</label>
                            <input
                                :id="idBusca"
                                v-model="qProducto"
                                name="q"
                                type="search"
                                class="form-control"
                                placeholder="Nombre, código o categoría"
                                :aria-describedby="`${idBusca}-error`"
                                :data-error="`${idBusca}-error`"
                            />
                            <div :id="`${idBusca}-error`" class="invalid-feedback" aria-live="polite"></div>
                        </div>
                        <button type="submit" class="btn btn-outline-primary">Buscar</button>
                    </form>

                    <div class="mt-2" aria-live="polite">
                        <Alerta v-if="errorProducto" tipo="danger" :mensaje="errorProducto" />
                        <p v-else-if="productos && !productos.length" role="status">Sin resultados.</p>
                        <ul v-else-if="productos" class="list-group" :aria-label="`Productos encontrados: ${productos.length}`">
                            <li
                                v-for="x in productos"
                                :key="x.id_producto"
                                class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                            >
                                <span class="d-flex align-items-center gap-3">
                                    <!-- alt vacio: la foto no agrega nada que el nombre no diga -->
                                    <img v-if="x.imagen_url" :src="x.imagen_url" alt="" width="48" height="48" class="rounded object-fit-cover" loading="lazy" />
                                    <span>
                                        <span class="fw-semibold">{{ x.prd_nombre }}</span>
                                        <span class="d-block small text-body-secondary">{{ detalleProducto(x) }}</span>
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-primary"
                                    :disabled="x.variantes_con_stock === 0"
                                    :aria-label="x.variantes_con_stock === 0 ? `${x.prd_nombre}: agotado` : `Elegir ${x.prd_nombre}`"
                                    @click="especificar(x.id_producto)"
                                >{{ x.variantes_con_stock === 0 ? "Agotado" : "Elegir" }}</button>
                            </li>
                        </ul>
                    </div>

                    <div class="mt-3">
                        <div class="table-responsive" role="region" aria-label="Líneas de la venta (desplazable)" tabindex="0">
                            <table class="table align-middle lineas-tabla">
                                <caption class="visually-hidden">Productos de la venta</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Producto</th>
                                        <th scope="col">Precio con IVA</th>
                                        <th scope="col">Cantidad</th>
                                        <th scope="col">Acción</th>
                                    </tr>
                                </thead>
                                <tbody ref="filasEl">
                                    <tr v-for="(l, i) in lineas" :key="`${l.pres.id_presentacion}-${l.idLote ?? 0}`">
                                        <th scope="row" class="fw-normal">
                                            {{ l.pres.prd_nombre }}
                                            <span class="d-block small text-body-secondary">
                                                {{ [l.detalle, l.pres.presentacion, l.pres.var_sku].filter(Boolean).join(" · ") }}
                                            </span>
                                        </th>
                                        <td class="text-end">{{ formato.dinero(l.pres.precio_final_con_iva) }}</td>
                                        <td>
                                            <label class="visually-hidden" :for="`cant-linea-${i}`">Cantidad de {{ l.pres.prd_nombre }}</label>
                                            <input
                                                :id="`cant-linea-${i}`"
                                                v-model="l.cantidad"
                                                type="number"
                                                class="form-control"
                                                :min="l.pres.cantidad_minima"
                                                :max="l.pres.disponible"
                                                :step="l.pres.incremento"
                                                :inputmode="Number.isInteger(l.pres.incremento) ? 'numeric' : 'decimal'"
                                                :readonly="Boolean(l.idLote) || null"
                                                :aria-describedby="`cant-linea-${i}-error`"
                                                :data-error="`cant-linea-${i}-error`"
                                            />
                                            <div class="form-text">
                                                {{ l.idLote ? "Medida de la banda elegida" : `Mín. ${formato.numero(l.pres.cantidad_minima)} · disp. ${formato.numero(l.pres.disponible)}` }}
                                            </div>
                                            <div :id="`cant-linea-${i}-error`" class="invalid-feedback" aria-live="polite"></div>
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                class="btn btn-sm btn-outline-danger"
                                                :aria-label="`Quitar ${l.pres.prd_nombre} ${l.detalle ?? ''}`"
                                                @click="quitar(i)"
                                            >Quitar</button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <p class="fs-5 fw-bold" role="status" aria-live="polite">{{ textoTotal }}</p>
                </div>
            </div>
        </section>

        <!-- 4 -->
        <form ref="formEl" novalidate class="card" aria-labelledby="tituloRegistrar" @submit.prevent="registrar">
            <div class="card-body">
                <h2 class="h5" id="tituloRegistrar">3. Registrar</h2>
                <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
                <p class="small text-body-secondary">
                    Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                </p>
                <!-- la observacion es del alta: al corregir no se reescribe -->
                <Campo v-if="!editando" v-model="observacion" :def="DEF_OBSERVACION" />
                <div class="d-flex flex-wrap gap-2">
                    <button type="submit" class="btn btn-primary" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                        {{ editando ? "Guardar los cambios" : "Registrar venta" }}
                    </button>
                    <a class="btn btn-outline-secondary" :href="editando ? `#/ventas/${props.id}` : '#/ventas'">Cancelar</a>
                </div>
            </div>
        </form>
    </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Campo from "../componentes/Campo.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { anunciar, formato, nuevoId } from "../../core/dom.js";
import { navegar } from "../../core/router.js";
import { sesion } from "../../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen, validarValor } from "../../core/validacion.js";
import { VentaModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { dialogo } from "../../views/componentes.js";
import { dialogoProducto, formularioCliente, formularioDireccion, usarSectores } from "../../views/venta.view.js";

const props = defineProps({ id: { type: String, default: null } });

const CANALES_VENTA = [
    { valor: "TDA", etiqueta: "Tienda física" },
    { valor: "WSP", etiqueta: "WhatsApp / teléfono" },
];
const FORMAS_ENTREGA = [
    { valor: "local", texto: "Retira en el local" },
    { valor: "domicilio", texto: "Pedido a domicilio (envío)" },
];
const DEF_COSTO_ENVIO = { nombre: "costoEnvio", etiqueta: "Costo del envío (USD)", tipo: "dinero", ayuda: "Vacío = sin costo" };
const DEF_OBSERVACION = { nombre: "observacion", etiqueta: "Observación", tipo: "textoLargo", max: 250 };

const editando = computed(() => Boolean(props.id));
const tituloVista = computed(() => (editando.value ? `Corregir el pedido #${props.id}` : "Nueva venta en tienda"));

const idBuscaCli = nuevoId("busca-cliente");
const idBusca = nuevoId("busca");
const idEntrega = nuevoId("entrega");

const cargando = ref(true);
const enviando = ref(false);
const impedimento = ref(null);
const ciudades = ref([]);
const pedido = ref(null);

const cliente = ref(null);
const qCliente = ref("");
const buscado = ref("");
const clientes = ref(null);
const errorCliente = ref(null);
const avisoCliente = ref(null);

const canal = ref("TDA");
const entrega = ref("local");
const idDireccion = ref("");
const costoEnvio = ref("");

const qProducto = ref("");
const productos = ref(null);
const errorProducto = ref(null);
const lineas = ref([]);
const observacion = ref("");

const formEl = ref(null);
const resumenEl = ref(null);
const filasEl = ref(null);
const zonaEntregaEl = ref(null);
const refTituloCliente = ref(null);

const descripcion = computed(() =>
    editando.value
        ? "Se reemplazan los productos del pedido: se libera lo que tenía reservado y se vuelve a reservar con los precios y ofertas de hoy. Si el stock ya no alcanza, el pedido queda como está."
        : "Primero el cliente, luego los productos. El precio, la oferta y el descuento por volumen los aplica la base al registrar."
);
const miga = computed(() =>
    editando.value
        ? [{ texto: "Pedidos", href: "#/ventas" }, { texto: `#${props.id}`, href: `#/ventas/${props.id}` }, { texto: "Corregir" }]
        : [{ texto: "Pedidos", href: "#/ventas" }, { texto: "Nueva venta" }]
);

const direcciones = computed(() => (cliente.value?.direcciones ?? []).map((x) => ({ valor: x.id, etiqueta: x.etiqueta })));
const defDireccion = computed(() => ({
    nombre: "idDireccion",
    etiqueta: "Dirección de entrega",
    tipo: "seleccion",
    requerido: true,
    opciones: direcciones.value,
    ayuda: direcciones.value.length ? null : "El cliente no tiene direcciones: agrega una.",
}));
const identificaciones = computed(() =>
    (cliente.value?.facturacion ?? []).filter((f) => f.idTipoIdentificacion !== "07").map((f) => `${f.razonSocial} (${f.identificacion})`)
);

const detalleCliente = (c) =>
    [
        c.facturacion.filter((f) => f.idTipoIdentificacion !== "07").map((f) => f.identificacion).join(", ") || "Sin cédula ni RUC",
        c.telefonos[0],
        c.correo,
    ].filter(Boolean).join(" · ");

const detalleProducto = (x) => {
    const precio = x.precio_desde === x.precio_hasta ? formato.dinero(x.precio_desde) : `desde ${formato.dinero(x.precio_desde)}`;
    return [
        x.prd_codigo,
        x.categoria,
        precio,
        x.variantes > 1 ? `${x.variantes} variantes (${x.variantes_con_stock} con stock)` : null,
        x.formas > 1 ? `${x.formas} formas de venta` : null,
    ].filter(Boolean).join(" · ");
};

const textoTotal = computed(() => {
    if (!lineas.value.length) return "Agrega productos a la venta.";
    const t = lineas.value.reduce((s, l) => s + (Number(l.cantidad) || 0) * l.pres.precio_final_con_iva, 0);
    return `Total referencial con IVA: ${formato.dinero(t)} (la base aplica descuentos por volumen al registrar)`;
});

// ---------------------------------------------------------------- Cliente
async function buscarCliente() {
    const q = qCliente.value.trim();
    avisoCliente.value = null;
    errorCliente.value = null;
    // menos de 2 caracteres traeria media base: se pide algo mas concreto
    if (q.length < 2) {
        clientes.value = null;
        avisoCliente.value = "Escribe al menos 2 letras o números.";
        return;
    }
    buscado.value = q;
    try {
        clientes.value = await VentaModelo.clientes(q);
    } catch (e) {
        clientes.value = null;
        errorCliente.value = e?.message ?? String(e);
    }
}

async function elegirCliente(c) {
    cliente.value = c;
    const buscaCli = document.getElementById(idBuscaCli);
    if (buscaCli) marcarCampo(buscaCli, null);
    if (direcciones.value.length) idDireccion.value = direcciones.value[0].valor;
    // el foco va al titulo del paso 1: se acaba de reemplazar su contenido
    await nextTick();
    refTituloCliente.value?.focus();
}

function cambiarCliente() {
    cliente.value = null;
    clientes.value = null;
    nextTick(() => document.getElementById(idBuscaCli)?.focus());
}

function abrirAlta(sugerido = "") {
    let d;
    const form = formularioCliente({
        ciudades: ciudades.value,
        sugerido,
        requiereDireccion: entrega.value === "domicilio",
        alGuardar: async (datos) => {
            const ficha = await VentaModelo.crearCliente(datos);
            d.cerrar();
            await elegirCliente(ficha);
            anunciar(`Cliente ${ficha.nombre} creado y elegido`);
        },
    });
    d = dialogo({ titulo: "Cliente nuevo", contenido: form, grande: true });
    d.abrir();
}

function agregarDireccion() {
    let d;
    const f = formularioDireccion({
        ciudades: ciudades.value,
        alGuardar: async (datos) => {
            const r = await VentaModelo.agregarDireccion(cliente.value.idCliente, datos);
            cliente.value = r.cliente;
            d.cerrar();
            idDireccion.value = r.idDireccion;
            anunciar("Dirección agregada y elegida");
        },
    });
    d = dialogo({ titulo: `Dirección de ${cliente.value.nombre}`, contenido: f, grande: true });
    d.abrir();
}

// ---------------------------------------------------------------- Productos
async function buscarProductos() {
    errorProducto.value = null;
    try {
        productos.value = await VentaModelo.productos(qProducto.value.trim());
    } catch (e) {
        productos.value = null;
        errorProducto.value = e?.message ?? String(e);
    }
}

async function especificar(idProducto) {
    try {
        const p = await VentaModelo.producto(idProducto);
        dialogoProducto({
            p,
            alAgregar: (nuevas) => {
                for (const n of nuevas) {
                    const igual = lineas.value.find(
                        (l) => l.pres.id_presentacion === n.forma.idPresentacion && (l.idLote ?? null) === (n.idLote ?? null)
                    );
                    if (igual && !n.idLote) {
                        igual.cantidad = Number(igual.cantidad) + n.cantidad;
                        continue;
                    }
                    if (igual) continue; // la misma banda no se agrega dos veces
                    lineas.value.push({
                        idLote: n.idLote,
                        cantidad: n.cantidad,
                        detalle: n.detalle,
                        pres: {
                            id_presentacion: n.forma.idPresentacion,
                            prd_nombre: p.nombre,
                            var_sku: n.variante.sku,
                            presentacion: n.forma.descripcion,
                            precio_final_con_iva: n.forma.precio,
                            cantidad_minima: n.forma.cantidadMinima,
                            incremento: n.forma.incremento,
                            disponible: n.forma.disponible,
                        },
                    });
                }
            },
        }).abrir();
    } catch (e) {
        errorProducto.value = e?.message ?? String(e);
    }
}

function quitar(i) {
    lineas.value.splice(i, 1);
    anunciar("Línea quitada");
}

// ---------------------------------------------------------------- Registrar
async function registrar() {
    const errores = [];

    const buscaCli = document.getElementById(idBuscaCli);
    if (buscaCli) marcarCampo(buscaCli, cliente.value ? null : "Elige o crea el cliente.");
    if (!cliente.value) errores.push({ control: buscaCli, mensaje: "Elige o crea el cliente." });

    let envio = null;
    if (cliente.value && entrega.value === "domicilio") {
        const dir = zonaEntregaEl.value?.querySelector("[name=idDireccion]");
        const costo = zonaEntregaEl.value?.querySelector("[name=costoEnvio]");
        const m1 = idDireccion.value ? null : "Elige o agrega la dirección de entrega (es un pedido a domicilio).";
        const m2 = costoEnvio.value ? validarValor(String(costoEnvio.value), { etiqueta: "Costo del envío", patron: "dinero" }) : null;
        if (dir) marcarCampo(dir, m1);
        if (costo) marcarCampo(costo, m2);
        if (m1) errores.push({ control: dir, mensaje: m1 });
        if (m2) errores.push({ control: costo, mensaje: m2 });
        if (!m1 && !m2) envio = { idDireccion: Number(idDireccion.value), ...(costoEnvio.value ? { costo: Number(costoEnvio.value) } : {}) };
    }

    const buscaProd = document.getElementById(idBusca);
    if (cliente.value && buscaProd) marcarCampo(buscaProd, lineas.value.length ? null : "Agrega al menos un producto.");
    if (cliente.value && lineas.value.length === 0) errores.push({ control: buscaProd, mensaje: "Agrega al menos un producto." });

    const filas = [...(filasEl.value?.children ?? [])];
    lineas.value.forEach((l, i) => {
        if (l.idLote) return; // la medida de la banda ya viene fijada
        const control = filas[i]?.querySelector("input[type=number]");
        let msg = validarValor(String(l.cantidad), { etiqueta: `Cantidad de ${l.pres.prd_nombre}`, requerido: true, patron: "cantidad" });
        const c = Number(l.cantidad);
        if (!msg && c < l.pres.cantidad_minima) msg = `${l.pres.prd_nombre}: la compra mínima es ${l.pres.cantidad_minima}.`;
        if (!msg && Math.abs(c / l.pres.incremento - Math.round(c / l.pres.incremento)) > 1e-9) {
            msg = `${l.pres.prd_nombre}: se vende de ${l.pres.incremento} en ${l.pres.incremento}.`;
        }
        if (!msg && c > l.pres.disponible) msg = `${l.pres.prd_nombre}: solo hay ${l.pres.disponible} disponibles.`;
        if (control) marcarCampo(control, msg);
        if (msg) errores.push({ control, mensaje: msg });
    });

    if (errores.length) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);

    const comoLinea = (l) => ({
        idPresentacion: l.pres.id_presentacion,
        cantidad: Number(l.cantidad),
        ...(l.idLote ? { idLote: l.idLote } : {}),
    });
    enviando.value = true;
    try {
        if (editando.value) {
            const v = await VentaModelo.editarLineas(props.id, { lineas: lineas.value.map(comoLinea) });
            sessionStorage.setItem("ce_admin_mensaje", `Pedido #${props.id} corregido: ahora son ${formato.dinero(v.total)}.`);
            navegar(`/ventas/${props.id}`);
            return;
        }
        const v = await VentaModelo.crearPedido({
            idCliente: cliente.value.idCliente,
            canal: canal.value,
            lineas: lineas.value.map(comoLinea),
            ...(envio ? { envio } : {}),
            ...(observacion.value.trim() ? { observacion: observacion.value.trim() } : {}),
        });
        sessionStorage.setItem(
            "ce_admin_mensaje",
            `Venta #${v.id_pedido} registrada por ${formato.dinero(v.total)}. Registra el pago y emite el comprobante.`
        );
        navegar(`/ventas/${v.id_pedido}`);
    } catch (e) {
        aplicarErroresApi(formEl.value, resumenEl.value, e);
    } finally {
        enviando.value = false;
    }
}

onMounted(async () => {
    if (!sesion.puede("VENTA_REGISTRAR")) {
        impedimento.value = { tipo: "warning", mensaje: "No tienes permiso para registrar ventas." };
        cargando.value = false;
        return;
    }
    if (!sesion.usuario.esEmpleado) {
        impedimento.value = {
            tipo: "warning",
            mensaje: "Para registrar ventas tu usuario necesita su ficha de empleado (Talento humano › Empleados).",
        };
        cargando.value = false;
        return;
    }

    ciudades.value = await RecursoModelo.opciones("ciudades");
    usarSectores(VentaModelo.sectores);

    // Modo correccion: se precarga lo que el pedido tiene hoy
    if (editando.value) {
        try {
            pedido.value = await VentaModelo.pedido(props.id);
        } catch (e) {
            impedimento.value = { tipo: "danger", mensaje: e?.message ?? "No se pudo cargar el pedido.", volver: true };
            cargando.value = false;
            return;
        }
        const ped = pedido.value;
        if (ped.estado !== "PEN" || Number(ped.pagado) > 0) {
            impedimento.value = {
                tipo: "warning",
                volver: true,
                mensaje: `Solo se corrige un pedido pendiente y sin pagos. El #${props.id} está ${ped.estado_nombre?.toLowerCase() ?? ped.estado}${Number(ped.pagado) > 0 ? ` y ya tiene ${formato.dinero(ped.pagado)} pagado` : ""}.`,
            };
            cargando.value = false;
            return;
        }
        cliente.value = await VentaModelo.cliente(ped.id_cliente).catch(() => null);
        lineas.value = ped.lineas.map((l) => ({
            idLote: l.id_lote_reservado ?? null,
            cantidad: l.cantidad,
            detalle: l.pieza ? `pieza ${l.pieza}` : null,
            pres: {
                id_presentacion: l.id_presentacion,
                prd_nombre: l.prd_nombre,
                var_sku: l.var_sku,
                presentacion: l.presentacion,
                precio_final_con_iva: l.precio_final_con_iva ?? l.precio_con_iva,
                cantidad_minima: l.cantidad_minima,
                incremento: l.incremento,
                // lo que el pedido ya tiene reservado NO cuenta como ocupado para
                // si mismo: si no, dejar la cantidad como esta fallaria
                disponible: Number(l.disponible ?? 0) + Number(l.cantidad),
            },
        }));
    }

    cargando.value = false;
});
</script>
