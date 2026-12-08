<!--
  Nueva orden de compra, con la misma logica que una venta: 1. proveedor,
  2. productos (se busca el producto y se especifican sus variantes con
  cantidad y costo), 3. guardar como borrador.

  Dos cosas del negocio que explican la pantalla:

   - Se COMPRA en la unidad del proveedor (rollos, planchas, paquetes) pero se
     GUARDA en la unidad del inventario: 3 rollos de 30 m son 90 m, y el costo
     se divide por 30. La conversion se hace al enviar, y mientras se escribe se
     muestra la equivalencia para que nadie dude de que pidio.
   - Si el producto no tiene costo por variante (el cuero), el costo es uno para
     todo el producto: al escribirlo en una linea se copia a las demas de ese
     producto, en vez de obligar a repetirlo color por color.

  El dialogo que especifica las variantes es el de views/compra.view.js: sigue
  siendo imperativo (se convierte en la ultima etapa) y es el mismo que ya se
  verifica con axe.
-->
<template>
    <Cargando v-if="cargando" />

    <section v-else-if="!puede" aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Nueva orden de compra" />
        <Alerta tipo="warning" mensaje="No tienes permiso para gestionar compras." />
    </section>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Nueva orden de compra"
            descripcion="Primero el proveedor, luego los productos: cada producto se especifica por talla, color o medida."
            :miga="[{ texto: 'Órdenes de compra', href: '#/compras' }, { texto: 'Nueva' }]"
        />

        <!-- 1 -->
        <section ref="tarjetaProvEl" class="card mb-3" aria-labelledby="tituloProveedor">
            <div class="card-body">
                <h2 class="h5" id="tituloProveedor">1. Proveedor</h2>
                <div class="grilla-form">
                    <Campo v-model="idProveedor" :def="{ nombre: 'idProveedor', etiqueta: 'Proveedor', tipo: 'seleccion', requerido: true, opciones: proveedores }" />
                    <Campo v-model="fechaEntrega" :def="{ nombre: 'fechaEntregaEsperada', etiqueta: 'Entrega esperada', tipo: 'fecha' }" />
                </div>
            </div>
        </section>

        <!-- 2 -->
        <section class="card mb-3" aria-labelledby="tituloProductosOc">
            <div class="card-body">
                <h2 class="h5" id="tituloProductosOc">2. Productos</h2>

                <form
                    role="search"
                    aria-label="Buscar productos para la orden"
                    class="d-flex flex-wrap gap-2 align-items-end"
                    @submit.prevent="buscarProductos"
                >
                    <div class="flex-grow-1">
                        <label class="form-label" :for="idBusca">Buscar producto</label>
                        <input
                            :id="idBusca"
                            v-model="q"
                            name="q"
                            type="search"
                            class="form-control"
                            placeholder="Nombre, código o categoría (vacío = los que hay que reponer primero)"
                            :aria-describedby="`${idBusca}-error`"
                            :data-error="`${idBusca}-error`"
                        />
                        <div :id="`${idBusca}-error`" class="invalid-feedback" aria-live="polite"></div>
                    </div>
                    <button type="submit" class="btn btn-outline-primary">Buscar</button>
                </form>

                <!-- aria-live: los resultados llegan despues de pulsar Buscar -->
                <div class="mt-2" aria-live="polite">
                    <Alerta v-if="errorBusqueda" tipo="danger" :mensaje="errorBusqueda" />
                    <p v-else-if="encontrados && !encontrados.length" role="status">Sin resultados.</p>
                    <ul v-else-if="encontrados" class="list-group" :aria-label="`Productos encontrados: ${encontrados.length}`">
                        <li
                            v-for="x in encontrados"
                            :key="x.id_producto"
                            class="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
                        >
                            <span class="d-flex align-items-center gap-3">
                                <!-- alt vacio: la foto no agrega nada que el nombre no diga -->
                                <img
                                    v-if="x.imagen_url"
                                    :src="x.imagen_url"
                                    alt=""
                                    width="48"
                                    height="48"
                                    class="rounded object-fit-cover"
                                    loading="lazy"
                                />
                                <span>
                                    <span class="fw-semibold">{{ x.prd_nombre }}</span>
                                    <template v-if="idProveedor">
                                        <Insignia v-if="x.del_proveedor" texto="De este proveedor" tono="success" />
                                        <span v-else class="d-block small text-warning-emphasis">No registrado con este proveedor</span>
                                    </template>
                                    <span class="d-block small text-body-secondary">{{ detalleProducto(x) }}</span>
                                </span>
                            </span>
                            <button
                                type="button"
                                class="btn btn-sm btn-outline-primary"
                                :aria-label="`Elegir ${x.prd_nombre}`"
                                @click="especificar(x.id_producto)"
                            >Elegir</button>
                        </li>
                    </ul>
                </div>

                <div class="mt-3">
                    <div class="table-responsive" role="region" aria-label="Líneas de la orden (desplazable)" tabindex="0">
                        <table class="table align-middle lineas-tabla">
                            <caption class="visually-hidden">Líneas de la orden de compra</caption>
                            <thead>
                                <tr>
                                    <th scope="col">Producto</th>
                                    <th scope="col">Cantidad</th>
                                    <th scope="col">Costo sin IVA por unidad pedida (USD)</th>
                                    <th scope="col">Acción</th>
                                </tr>
                            </thead>
                            <tbody ref="filasEl">
                                <tr v-for="(l, i) in lineas" :key="l.variante.idVariante">
                                    <th scope="row" class="fw-normal">
                                        {{ l.producto }}
                                        <span class="d-block small text-body-secondary">{{ [l.detalle, l.variante.sku].filter(Boolean).join(" · ") }}</span>
                                    </th>
                                    <td>
                                        <label class="visually-hidden" :for="`cant-${l.variante.idVariante}`">
                                            Cantidad de {{ l.producto }} {{ l.detalle }}
                                        </label>
                                        <input
                                            :id="`cant-${l.variante.idVariante}`"
                                            v-model="l.cantidad"
                                            type="number"
                                            class="form-control"
                                            min="0"
                                            :step="pasoCantidad(l)"
                                            :inputmode="enUnidades(l) || l.entero ? 'numeric' : 'decimal'"
                                            :aria-describedby="`cant-${l.variante.idVariante}-ayuda cant-${l.variante.idVariante}-e`"
                                            :data-error="`cant-${l.variante.idVariante}-e`"
                                        />
                                        <div :id="`cant-${l.variante.idVariante}-ayuda`" class="form-text">{{ textoCantidad(l) }}</div>
                                        <div :id="`cant-${l.variante.idVariante}-e`" class="invalid-feedback" aria-live="polite"></div>
                                    </td>
                                    <td>
                                        <label class="visually-hidden" :for="`costo-${l.variante.idVariante}`">
                                            Costo sin IVA de {{ l.producto }} {{ l.detalle }}
                                        </label>
                                        <input
                                            :id="`costo-${l.variante.idVariante}`"
                                            :value="l.costo"
                                            type="text"
                                            class="form-control"
                                            inputmode="decimal"
                                            autocomplete="off"
                                            :aria-describedby="`costo-${l.variante.idVariante}-e`"
                                            :data-error="`costo-${l.variante.idVariante}-e`"
                                            @input="escribirCosto(l, $event.target.value)"
                                        />
                                        <div :id="`costo-${l.variante.idVariante}-e`" class="invalid-feedback" aria-live="polite"></div>
                                    </td>
                                    <td>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-danger"
                                            :aria-label="`Quitar ${l.producto} ${l.detalle}`"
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
        </section>

        <!-- 3 -->
        <form ref="formEl" novalidate class="card" aria-labelledby="tituloGuardarOc" @submit.prevent="guardar">
            <div class="card-body">
                <h2 class="h5" id="tituloGuardarOc">3. Guardar</h2>
                <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
                <p class="small text-body-secondary">
                    Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                </p>
                <Campo v-model="observacion" :def="{ nombre: 'observacion', etiqueta: 'Observación', tipo: 'textoLargo', max: 250 }" />
                <div class="d-flex flex-wrap gap-2">
                    <button type="submit" class="btn btn-primary" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                        Guardar como borrador
                    </button>
                    <a class="btn btn-outline-secondary" href="#/compras">Cancelar</a>
                </div>
            </div>
        </form>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Campo from "../componentes/Campo.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import { anunciar, formato, nuevoId, plural } from "../../core/dom.js";
import { navegar } from "../../core/router.js";
import { sesion } from "../../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen, validarValor } from "../../core/validacion.js";
import { CompraModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { aNumero, dialogoCompra } from "../../views/compra.view.js";

const puede = sesion.puede("COMPRA_GESTIONAR");
const idBusca = nuevoId("busca");

const cargando = ref(true);
const enviando = ref(false);
const proveedores = ref([]);
const idProveedor = ref("");
const fechaEntrega = ref("");
const observacion = ref("");
const q = ref("");
const encontrados = ref(null);
const errorBusqueda = ref(null);
const lineas = ref([]);
const formEl = ref(null);
const resumenEl = ref(null);
const filasEl = ref(null);
const tarjetaProvEl = ref(null);

/** Se pide en la unidad del proveedor (rollos, planchas), no en la del inventario. */
const enUnidades = (l) => l.factor > 1 || Boolean(l.unidadCompra);
const pasoCantidad = (l) => (l.entero || enUnidades(l) ? "1" : "0.01");
const textoCantidad = (l) =>
    enUnidades(l)
        ? `${plural(l.unidadCompra)} de ${formato.numero(l.factor)} ${l.unidad} (= ${formato.numero((Number(l.cantidad) || 0) * l.factor)} ${l.unidad})`
        : l.unidad;

const detalleProducto = (x) =>
    [x.prd_codigo, x.categoria, `en ${x.unidad}`, x.variantes > 1 ? `${x.variantes} variantes` : null, x.a_reponer ? `${x.a_reponer} bajo el mínimo` : null]
        .filter(Boolean)
        .join(" · ");

const textoTotal = computed(() => {
    if (!lineas.value.length) return "Agrega productos a la orden.";
    const t = lineas.value.reduce((s, l) => s + (Number(l.cantidad) || 0) * (aNumero(l.costo) || 0), 0);
    return `Total pactado: ${formato.dinero(t)} sin IVA`;
});

/** Sin costo por variante el costo es uno por producto: se copia a sus lineas. */
function escribirCosto(l, valor) {
    l.costo = valor;
    if (!l.costoPorVariante) {
        for (const otra of lineas.value) if (otra !== l && otra.idProducto === l.idProducto) otra.costo = valor;
    }
}

function quitar(i) {
    lineas.value.splice(i, 1);
    anunciar("Línea quitada");
}

async function buscarProductos() {
    errorBusqueda.value = null;
    try {
        encontrados.value = await CompraModelo.productos(q.value.trim(), Number(idProveedor.value) || null);
    } catch (e) {
        encontrados.value = null;
        errorBusqueda.value = e?.message ?? String(e);
    }
}

async function especificar(idProducto) {
    try {
        const p = await CompraModelo.producto(idProducto);
        dialogoCompra({
            p,
            alAgregar: (nuevas) => {
                for (const n of nuevas) {
                    const igual = lineas.value.find((l) => l.variante.idVariante === n.variante.idVariante);
                    if (igual) {
                        igual.cantidad = Number(igual.cantidad) + n.cantidad;
                        igual.costo = n.costo;
                    } else {
                        if (!p.costoPorVariante) for (const otra of lineas.value) if (otra.idProducto === p.idProducto) otra.costo = n.costo;
                        lineas.value.push({
                            ...n,
                            producto: p.nombre,
                            idProducto: p.idProducto,
                            costoPorVariante: p.costoPorVariante,
                            unidad: p.unidad,
                            entero: p.entero,
                        });
                    }
                }
            },
        }).abrir();
    } catch (e) {
        errorBusqueda.value = e?.message ?? String(e);
    }
}

async function guardar() {
    const errores = [];

    const prov = tarjetaProvEl.value.querySelector("[name=idProveedor]");
    const mProv = idProveedor.value ? null : "Elige el proveedor.";
    marcarCampo(prov, mProv);
    if (mProv) errores.push({ control: prov, mensaje: mProv });

    const obs = formEl.value.elements.namedItem("observacion");
    const mObs = validarValor(observacion.value, { etiqueta: "Observación", patron: "texto", max: 250 });
    marcarCampo(obs, mObs);
    if (mObs) errores.push({ control: obs, mensaje: mObs });

    const buscaProd = document.getElementById(idBusca);
    if (buscaProd) marcarCampo(buscaProd, lineas.value.length ? null : "Agrega al menos un producto.");
    if (lineas.value.length === 0) errores.push({ control: buscaProd, mensaje: "Agrega al menos un producto." });

    const filas = [...(filasEl.value?.children ?? [])];
    lineas.value.forEach((l, i) => {
        const control = filas[i]?.querySelector("input[type=number]");
        const controlCosto = filas[i]?.querySelector("input[type=text]");
        const c = Number(l.cantidad);
        const k = aNumero(l.costo);
        const m1 = !(c > 0)
            ? "La cantidad debe ser mayor que 0."
            : (l.entero || l.factor > 1) && !Number.isInteger(c)
              ? `Se compra en ${l.unidadCompra ? plural(l.unidadCompra) : l.unidad} enteros.`
              : null;
        const m2 = !(k > 0) ? (Number.isNaN(k) && l.costo !== "" ? "Escribe el costo con números (ej. 1,15)." : "Escribe el costo sin IVA.") : null;
        marcarCampo(control, m1);
        marcarCampo(controlCosto, m2);
        if (m1) errores.push({ control, mensaje: `${l.producto} ${l.detalle}: ${m1}` });
        if (m2) errores.push({ control: controlCosto, mensaje: `${l.producto} ${l.detalle}: ${m2}` });
    });

    if (errores.length) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);

    enviando.value = true;
    try {
        const oc = await CompraModelo.crearOrden({
            idProveedor: Number(idProveedor.value),
            ...(fechaEntrega.value ? { fechaEntregaEsperada: fechaEntrega.value } : {}),
            ...(observacion.value.trim() ? { observacion: observacion.value.trim() } : {}),
            // la orden se guarda en la unidad del inventario: 3 rollos de 30 m = 90 m a costo/30
            lineas: lineas.value.map((l) => ({
                idVariante: l.variante.idVariante,
                cantidad: Math.round(Number(l.cantidad) * (l.factor ?? 1) * 1000) / 1000,
                costoUnitario: Math.round((aNumero(l.costo) / (l.factor ?? 1)) * 10000) / 10000,
            })),
        });
        sessionStorage.setItem("ce_admin_mensaje", `Se guardó la OC-${oc.idOrdenCompra} como borrador. Revísala y emítela al proveedor.`);
        navegar(`/compras/${oc.idOrdenCompra}`);
    } catch (e) {
        aplicarErroresApi(formEl.value, resumenEl.value, e);
    } finally {
        enviando.value = false;
    }
}

onMounted(async () => {
    if (!puede) {
        cargando.value = false;
        return;
    }
    proveedores.value = await RecursoModelo.opciones("proveedores");
    cargando.value = false;
});
</script>
