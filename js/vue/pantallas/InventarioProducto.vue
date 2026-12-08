<!--
  Ficha de inventario de un producto: sus VARIANTES (maestro) y, de la elegida,
  su KARDEX y sus LOTES (detalle, en pestañas).

  Elegir una variante no recarga la pantalla: cambia la fila resaltada, el
  detalle y la URL (history.replaceState), asi el enlace se puede compartir y
  sobrevive a F5 sin volver a correr el router. Al cambiar, el foco va al titulo
  del detalle: si no, quien usa lector de pantalla no se enteraria de que
  apareció información nueva más abajo.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando el inventario del producto…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Inventario" :miga="[{ texto: 'Inventario', href: '#/inventario' }, { texto: 'Producto' }]" />
        <Alerta tipo="danger" titulo="No se pudo abrir el inventario del producto" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            :titulo="producto.nombre"
            :descripcion="`${producto.codigo} · ${producto.categoria ?? ''}${producto.marca ? ` · ${producto.marca}` : ''} · inventario en ${unidad}`"
            :miga="[{ texto: 'Inventario', href: '#/inventario' }, { texto: producto.codigo }]"
        >
            <template #acciones>
                <a class="btn btn-outline-secondary" :href="`#/productos/${producto.idProducto}`">Ficha del producto</a>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="exito" tipo="success" :mensaje="exito" />
            <Alerta v-if="errorAccion" tipo="danger" titulo="No se pudo completar la acción" :mensaje="errorAccion" />
        </div>

        <dl class="grilla-indicadores mb-4" aria-label="Totales del producto">
            <div v-for="t in totales" :key="t.titulo" class="indicador">
                <dt class="small text-body-secondary">{{ t.titulo }}</dt>
                <dd class="valor mb-0">
                    {{ formato.numero(t.valor) }}<span class="fs-6 fw-normal text-body-secondary"> {{ unidad }}</span>
                </dd>
            </div>
        </dl>

        <section class="mb-4" aria-labelledby="tituloVariantes">
            <h2 class="h5" id="tituloVariantes">Variantes ({{ variantes.length }})</h2>
            <p class="small text-body-secondary">
                Elige una variante para ver su kárdex y sus lotes. Disponible = físico − reservado por pedidos pendientes.
            </p>
            <Tabla
                titulo="Variantes del producto"
                :columnas="columnasVariantes"
                :filas="variantes"
                vacio="Este producto no tiene variantes activas."
                :clase-fila="(v) => (Number(v.id_variante) === idElegida ? 'fila-elegida' : null)"
            >
                <template #celda-var_sku="{ fila }">
                    <a
                        :href="`#/inventario/producto/${producto.idProducto}?v=${fila.id_variante}`"
                        :aria-current="Number(fila.id_variante) === idElegida ? 'true' : null"
                        @click.prevent="elegir(fila.id_variante)"
                    >{{ fila.caracteristicas || fila.var_sku }}</a>
                    <span class="d-block small text-body-secondary">{{ fila.var_sku }}</span>
                </template>
                <template #celda-stock_fisico="{ fila }">
                    {{ formato.numero(fila.stock_fisico) }}
                    <span v-if="equivalente(fila, fila.stock_fisico)" class="d-block small text-body-secondary">
                        {{ equivalente(fila, fila.stock_fisico) }}
                    </span>
                </template>
                <template #celda-disponible="{ fila }"><strong>{{ formato.numero(fila.disponible) }}</strong></template>
                <template #celda-requiere_compra="{ fila }">
                    <Insignia v-if="fila.requiere_compra" texto="Reponer" tono="warning" />
                    <Insignia v-else texto="Suficiente" tono="success" />
                </template>
            </Tabla>
        </section>

        <!-- Mientras se pide el kardex solo esta el aviso de carga: el detalle
             entero (su titulo y sus pestañas) aparece de una vez, no por partes. -->
        <Cargando v-if="elegida && cargandoDetalle" :texto="`Cargando el kárdex de ${elegida.var_sku}…`" />
        <Alerta
            v-else-if="elegida && errorDetalle"
            tipo="danger"
            :titulo="`No se pudo cargar el kárdex de ${elegida.var_sku}`"
            :mensaje="errorDetalle"
        />

        <section v-else-if="elegida" class="card" aria-labelledby="tituloDetalle" id="detalleVariante">
            <div class="card-body">
                <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                    <div>
                        <h2 ref="refTitulo" class="h5 mb-1" id="tituloDetalle" tabindex="-1">
                            {{ elegida.caracteristicas || elegida.var_sku }}
                        </h2>
                        <p class="small text-body-secondary mb-0">
                            {{ elegida.var_sku }} · disponible {{ formato.numero(elegida.disponible) }} {{ elegida.unidad }}
                            de {{ formato.numero(elegida.stock_fisico) }} físicos
                        </p>
                    </div>
                    <button v-if="puede.ajustar" type="button" class="btn btn-primary" @click="abrirAjuste">Registrar ajuste</button>
                </div>

                <Pestanas
                    :paneles="[
                        { id: 'kardex', titulo: `Kárdex (${kardex.length})` },
                        { id: 'lotes', titulo: `Lotes con saldo (${lotes.length})` },
                    ]"
                    :activa="pestana"
                    :etiqueta="`Información de ${elegida.var_sku}`"
                    @cambiar="cambiarPestana"
                >
                    <template #kardex>
                        <Tabla
                            :titulo="`Kárdex de ${elegida.var_sku}`"
                            :columnas="columnasKardex"
                            :filas="kardex"
                            vacio="Esta variante todavía no tiene movimientos."
                        >
                            <template #celda-fecha="{ fila }"><span class="fecha-celda">{{ formato.fechaHora(fila.fecha) }}</span></template>
                            <template #celda-movimiento="{ fila }">
                                {{ fila.movimiento }}
                                <span v-if="fila.documento" class="d-block small text-body-secondary">{{ fila.documento }}</span>
                            </template>
                            <template #celda-entrada="{ fila }">
                                <span v-if="fila.entrada" class="mov-entrada">+{{ formato.numero(fila.entrada) }}</span>
                            </template>
                            <template #celda-salida="{ fila }">
                                <span v-if="fila.salida" class="mov-salida">−{{ formato.numero(fila.salida) }}</span>
                            </template>
                            <template #celda-saldo="{ fila }"><strong>{{ formato.numero(fila.saldo) }}</strong></template>
                            <template #celda-usuario="{ fila }">
                                <span v-if="fila.usuario" :title="fila.usuario">{{ usuarioCorto(fila.usuario) }}</span>
                                <template v-else>—</template>
                            </template>
                        </Tabla>
                    </template>

                    <template #lotes>
                        <p class="text-body-secondary small">
                            Cada lote es una entrada de mercadería (en el cuero, una banda medida).
                            Reservado = comprometido en pedidos pendientes.
                        </p>
                        <Tabla
                            :titulo="`Lotes con saldo de ${elegida.var_sku}`"
                            :columnas="columnasLotes"
                            :filas="lotes"
                            vacio="No hay lotes con saldo."
                        >
                            <template #celda-Lote="{ fila }">
                                {{ fila.codigo ?? `#${fila.id_lote}` }}
                                <span v-if="fila.id_lote_origen" class="d-block small text-body-secondary">
                                    Cortado de #{{ fila.id_lote_origen }}
                                </span>
                            </template>
                            <template #celda-libre="{ fila }"><strong>{{ formato.numero(fila.libre) }}</strong></template>
                            <template v-if="puede.fraccionar || puede.devolver" #acciones="{ fila }">
                                <button
                                    v-if="puede.fraccionar"
                                    type="button"
                                    class="btn btn-sm btn-outline-primary"
                                    :aria-label="`Fraccionar el lote ${fila.codigo ?? fila.id_lote}`"
                                    @click="abrirFraccionar(fila)"
                                >Fraccionar</button>
                                <button
                                    v-if="puede.devolver"
                                    type="button"
                                    class="btn btn-sm btn-outline-secondary"
                                    :aria-label="`Devolver al proveedor del lote ${fila.codigo ?? fila.id_lote}`"
                                    @click="abrirDevolver(fila)"
                                >Devolver</button>
                            </template>
                        </Tabla>
                    </template>
                </Pestanas>
            </div>
        </section>
    </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Pestanas from "../componentes/Pestanas.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, formato } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { patron } from "../../core/validacion.js";
import { InventarioModelo, ProductoModelo } from "../../models/negocio.model.js";
import { dialogoFormulario } from "../dialogos.js";
import { equivalente, usuarioCorto } from "../inventario.js";

const props = defineProps({
    id: { type: String, required: true },
    consulta: { type: Object, default: null },
});

const puede = {
    ajustar: sesion.puede("INV_AJUSTAR"),
    fraccionar: sesion.puede("INV_FRACCIONAR"),
    devolver: sesion.puede("COMPRA_GESTIONAR"),
};

const cargando = ref(true);
const error = ref(null);
const exito = ref(null);
const errorAccion = ref(null);
const producto = ref(null);
const variantes = ref([]);
const idElegida = ref(Number(props.consulta?.get?.("v")) || null);
const pestana = ref(props.consulta?.get?.("pestana") === "lotes" ? "lotes" : "kardex");
const cargandoDetalle = ref(false);
const errorDetalle = ref(null);
const lotes = ref([]);
const kardex = ref([]);
const refTitulo = ref(null);

const elegida = computed(() => variantes.value.find((v) => Number(v.id_variante) === idElegida.value) ?? null);
const unidad = computed(() => variantes.value[0]?.unidad ?? (producto.value?.unidad ?? "").toLowerCase());
const suma = (k) => variantes.value.reduce((t, v) => t + Number(v[k] ?? 0), 0);
const totales = computed(() => [
    { titulo: "Físico", valor: suma("stock_fisico") },
    { titulo: "Reservado", valor: suma("reservado") },
    { titulo: "Disponible", valor: suma("disponible") },
    { titulo: "En camino", valor: suma("en_camino") },
]);

const columnasVariantes = [
    { titulo: "Variante", clave: "var_sku", valor: (v) => v.caracteristicas || v.var_sku },
    { titulo: "Físico", numerica: true, clave: "stock_fisico", valor: (v) => formato.numero(v.stock_fisico) },
    { titulo: "Reservado", numerica: true, clave: "reservado", valor: (v) => formato.numero(v.reservado) },
    { titulo: "Disponible", numerica: true, clave: "disponible", valor: (v) => formato.numero(v.disponible) },
    { titulo: "En camino", numerica: true, clave: "en_camino", valor: (v) => formato.numero(v.en_camino) },
    { titulo: "Mínimo", numerica: true, clave: "stock_minimo", valor: (v) => formato.numero(v.stock_minimo) },
    { titulo: "Estado", clave: "requiere_compra", valor: (v) => (v.requiere_compra ? "Reponer" : "Suficiente") },
];
const columnasKardex = computed(() => [
    { titulo: "Fecha", clave: "fecha", valor: (k) => formato.fechaHora(k.fecha) },
    { titulo: "Movimiento", clave: "movimiento", valor: (k) => k.movimiento },
    { titulo: "Entrada", numerica: true, clave: "entrada", valor: (k) => (k.entrada ? `+${formato.numero(k.entrada)}` : "") },
    { titulo: "Salida", numerica: true, clave: "salida", valor: (k) => (k.salida ? `−${formato.numero(k.salida)}` : "") },
    { titulo: `Saldo (${elegida.value?.unidad ?? ""})`, numerica: true, clave: "saldo", valor: (k) => formato.numero(k.saldo) },
    { titulo: "Valor del saldo", numerica: true, clave: "saldo_valorizado", valor: (k) => formato.dinero(k.saldo_valorizado) },
    { titulo: "Usuario", clave: "usuario", valor: (k) => usuarioCorto(k.usuario) },
]);
const columnasLotes = [
    { titulo: "Lote", valor: (l) => l.codigo ?? `#${l.id_lote}` },
    { titulo: "Saldo", numerica: true, clave: "saldo", valor: (l) => formato.numero(l.saldo) },
    { titulo: "Reservado", numerica: true, clave: "reservado", valor: (l) => formato.numero(l.reservado) },
    { titulo: "Libre", numerica: true, clave: "libre", valor: (l) => formato.numero(l.libre) },
    { titulo: "Costo sin IVA", numerica: true, clave: "costo_unitario", valor: (l) => formato.dinero(l.costo_unitario) },
    { titulo: "Ingreso", clave: "fecha_ingreso", valor: (l) => formato.fecha(l.fecha_ingreso) },
];

/** URL compartible y que sobrevive a F5, sin volver a correr el router. */
function recordarEnUrl() {
    const q = new URLSearchParams();
    if (idElegida.value) q.set("v", idElegida.value);
    if (pestana.value !== "kardex") q.set("pestana", pestana.value);
    window.history.replaceState(null, "", `#/inventario/producto/${props.id}${q.size ? `?${q}` : ""}`);
}
function cambiarPestana(p) {
    pestana.value = p;
    recordarEnUrl();
}

async function cargarVariantes() {
    const { data } = await InventarioModelo.stock({ idProducto: props.id, limit: 100, orden: "var_sku", dir: "asc" });
    variantes.value = data;
}

async function cargarDetalle({ enfocar = false } = {}) {
    if (!elegida.value) return;
    cargandoDetalle.value = true;
    errorDetalle.value = null;
    try {
        const [l, k] = await Promise.all([InventarioModelo.lotes(elegida.value.id_variante), InventarioModelo.kardex(elegida.value.id_variante)]);
        lotes.value = l;
        kardex.value = k;
    } catch (e) {
        errorDetalle.value = e?.message ?? String(e);
    } finally {
        cargandoDetalle.value = false;
    }
    if (enfocar) {
        await nextTick();
        refTitulo.value?.focus();
    }
}

function elegir(idVariante) {
    idElegida.value = Number(idVariante);
    recordarEnUrl();
    cargarDetalle({ enfocar: true });
}

/** Tras un movimiento cambian los totales y el kardex: se recargan los dos. */
async function refrescar(mensaje) {
    await cargarVariantes();
    await cargarDetalle();
    exito.value = mensaje;
    anunciar(mensaje);
}

function abrirAjuste() {
    const v = elegida.value;
    const unidadTexto = v.unidad ? ` (${v.unidad})` : " (unidad base)";
    dialogoFormulario({
        titulo: `Registrar ajuste · ${v.caracteristicas || v.var_sku}`,
        ayuda: `Stock físico actual: ${v.stock_fisico}${unidadTexto}. El ajuste queda en el kárdex con tu usuario y el motivo. Una salida no puede dejar el stock en negativo.`,
        textoEnviar: "Registrar ajuste",
        campos: [
            {
                nombre: "tipo", etiqueta: "¿Qué pasó?", tipo: "opciones", requerido: true,
                opciones: [
                    { valor: "AJN", etiqueta: "En el conteo hay menos de lo registrado (salida)" },
                    { valor: "AJP", etiqueta: "En el conteo hay más de lo registrado (entrada)" },
                    { valor: "MER", etiqueta: "Se dañó o se perdió mercadería (salida por merma)" },
                    { valor: "INI", etiqueta: "Cargo el inventario inicial (entrada)" },
                ],
            },
            { nombre: "cantidad", etiqueta: `Cantidad${unidadTexto}`, tipo: "cantidad", paso: v.paso ?? 1, requerido: true },
            { nombre: "costoUnitario", etiqueta: "Costo unitario sin IVA (solo entradas)", tipo: "cantidad", patron: "costo", ayuda: "Inventario inicial: obligatorio. Sobrante: si se deja vacío, se usa el último costo." },
            { nombre: "motivo", etiqueta: "Motivo", tipo: "texto", patron: "texto", max: 200, requerido: true, ayuda: "Ej. Conteo del 22/11: 3 pares más" },
        ],
        valores: { tipo: "AJN" },
        alEnviar: async (datos) => {
            await InventarioModelo.ajustar({ ...datos, idVariante: Number(v.id_variante) });
            await refrescar(`Ajuste registrado en el kárdex de ${v.var_sku}.`);
        },
    });
}

function abrirFraccionar(lote) {
    const v = elegida.value;
    const p = patron("cantidad");
    dialogoFormulario({
        titulo: `Fraccionar el lote ${lote.codigo ?? lote.id_lote}`,
        ayuda: `Corta la pieza en paquetes medidos. Saldo libre: ${lote.libre}. Lo que no se corta queda en la pieza original.`,
        textoEnviar: "Fraccionar",
        campos: [
            { nombre: "piezas", etiqueta: "Medidas de los paquetes", tipo: "texto", requerido: true, max: 200, ayuda: `Separadas por coma, en ${v.unidad}. Ej. 11.2, 11.2` },
            { nombre: "motivo", etiqueta: "Motivo", tipo: "texto", patron: "texto", max: 200 },
        ],
        alEnviar: async (datos) => {
            const piezas = datos.piezas.split(",").map((x) => x.trim()).filter(Boolean);
            const malas = piezas.filter((x) => !p?.regex.test(x) || Number(x) <= 0);
            if (piezas.length === 0 || malas.length) {
                // el detalle por campo hace que el mensaje aparezca EN el campo
                const error = new Error("Escribe medidas positivas separadas por coma (ej. 11.2, 11.2).");
                error.detalles = [{ campo: "piezas", mensaje: "Escribe medidas positivas separadas por coma (ej. 11.2, 11.2)." }];
                throw error;
            }
            const r = await InventarioModelo.fraccionar(lote.id_lote, piezas.map(Number), datos.motivo);
            await refrescar(`Se crearon ${r.paquetes.length} paquete(s).`);
        },
    });
}

function abrirDevolver(lote) {
    const v = elegida.value;
    dialogoFormulario({
        titulo: `Devolver al proveedor · lote ${lote.codigo ?? lote.id_lote}`,
        ayuda: `Saldo libre del lote: ${lote.libre} ${v.unidad}.`,
        textoEnviar: "Registrar devolución",
        campos: [
            { nombre: "cantidad", etiqueta: `Cantidad a devolver (${v.unidad})`, tipo: "cantidad", paso: v.paso ?? 1, requerido: true },
            { nombre: "motivo", etiqueta: "Motivo", tipo: "texto", patron: "texto", max: 200, requerido: true },
        ],
        alEnviar: async ({ cantidad, motivo }) => {
            await InventarioModelo.devolver(lote.id_lote, cantidad, motivo);
            await refrescar("Devolución al proveedor registrada.");
        },
    });
}

onMounted(async () => {
    try {
        const [p] = await Promise.all([ProductoModelo.obtener(props.id), cargarVariantes()]);
        producto.value = p;
    } catch (e) {
        error.value = e?.message ?? String(e);
        cargando.value = false;
        return;
    }
    // Sin variante en la URL se abre la primera que hay que reponer o, si no, la primera
    if (!variantes.value.some((x) => Number(x.id_variante) === idElegida.value)) {
        idElegida.value = Number((variantes.value.find((x) => x.requiere_compra) ?? variantes.value[0])?.id_variante) || null;
    }
    cargando.value = false;
    await cargarDetalle();
});
</script>
