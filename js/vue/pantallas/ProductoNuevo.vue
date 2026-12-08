<!--
  Alta de un producto en TRES PASOS, en un solo formulario (no un wizard que
  esconde pasos: asi se puede revisar todo antes de enviar y el resumen de
  errores puede llevar el foco a cualquier campo, este donde este).

  Los tres pasos siguen el modelo del negocio:
   1. datos generales (incluidos los proveedores: un producto tiene al menos uno)
   2. VARIANTES: cada combinacion de valores de atributo (Negro × 38) es una
      variante con su propio stock. Los atributos dependen de la CATEGORIA,
      porque la base solo acepta los definidos para ella o su linea.
   3. FORMAS DE VENTA: como se vende cada variante, con su contenido en la
      unidad del inventario, su compra minima, su incremento y su precio.

  La validacion es la de core/validacion.js, sin tocarla: trabaja sobre el
  <form> y los data-error de cada control. Ahi vive el comportamiento que mide
  la suite —aria-invalid por campo, el mensaje enlazado, el resumen enfocable
  con un enlace por error— y las mismas regex que el servidor.
-->
<template>
    <Cargando v-if="cargando" />

    <section v-else-if="!puede" aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Nuevo producto" />
        <Alerta tipo="warning" mensaje="Crear productos requiere los permisos de catálogo y de precios." />
    </section>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Nuevo producto"
            descripcion="Tres pasos: datos generales, variantes y formas de venta con precio."
            :miga="[{ texto: 'Productos', href: '#/productos' }, { texto: 'Nuevo' }]"
        />
        <div class="zona-alertas"></div>

        <form ref="formEl" novalidate class="pasos" @submit.prevent="enviar">
            <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
            <p class="small text-body-secondary">
                Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
            </p>

            <!-- ---------------------------------------------- Paso 1 -->
            <section class="paso" aria-labelledby="paso1">
                <h2 class="h5" id="paso1">Datos generales</h2>
                <div class="grilla-form">
                    <Campo :def="DEF.codigo" model-value="Se genera al crear" />
                    <Campo v-model="valores.nombre" :def="DEF.nombre" />
                    <Campo v-model="valores.idCategoria" :def="{ ...DEF.idCategoria, opciones: opciones.categorias }" />
                    <Campo v-model="valores.idUnidadMedida" :def="{ ...DEF.idUnidadMedida, opciones: opciones.unidades }" />
                    <Campo v-model="valores.idTarifaIva" :def="{ ...DEF.idTarifaIva, opciones: opciones.tarifas }" />
                    <Campo v-model="valores.idMarca" :def="{ ...DEF.idMarca, opciones: opciones.marcas }" />

                    <!-- tabindex -1: el resumen de errores necesita poder llevar
                         el foco al grupo cuando no se marco ningun proveedor -->
                    <fieldset class="ancho-completo mb-3" id="grupoProveedores" aria-describedby="proveedoresAyuda" tabindex="-1">
                        <legend class="form-label fs-6 mb-1">
                            Proveedores <span class="text-danger" aria-hidden="true">*</span>
                        </legend>
                        <div id="proveedoresAyuda" class="form-text mb-1">
                            Quién vende este producto. Marca al menos uno; en la orden de compra aparecerá primero con ellos.
                        </div>
                        <div class="d-flex flex-wrap gap-3">
                            <div v-for="pv in opciones.proveedores ?? []" :key="pv.valor" class="form-check">
                                <input
                                    :id="`prov-${pv.valor}`"
                                    v-model="idsProveedores"
                                    class="form-check-input"
                                    type="checkbox"
                                    name="idsProveedores"
                                    :value="Number(pv.valor)"
                                />
                                <label class="form-check-label" :for="`prov-${pv.valor}`">{{ pv.etiqueta }}</label>
                            </div>
                        </div>
                    </fieldset>

                    <Campo v-model="valores.uso" :def="DEF.uso" />
                    <Campo v-model="valores.imagenUrl" :def="DEF.imagenUrl" />
                    <div class="ancho-completo"><Campo v-model="valores.descripcion" :def="DEF.descripcion" /></div>
                    <Campo v-model="valores.ventaPorPieza" :def="DEF.ventaPorPieza" />
                    <Campo v-model="valores.cortesEstandar" :def="DEF.cortesEstandar" />
                    <Campo v-model="valores.compraDescripcion" :def="DEF.compraDescripcion" />
                    <Campo v-model="valores.compraFactor" :def="DEF.compraFactor" />
                    <Campo v-model="valores.precioPorVariante" :def="DEF.precioPorVariante" />
                    <Campo v-model="valores.publicado" :def="DEF.publicado" />
                </div>
            </section>

            <!-- ---------------------------------------------- Paso 2 -->
            <section class="paso" aria-labelledby="paso2">
                <h2 class="h5" id="paso2">Variantes</h2>
                <p class="text-body-secondary">
                    Cada combinación de valores es una variante con su propio stock (por ejemplo, Negro talla 38).
                    Si el producto no tiene variantes, no marques nada.
                </p>

                <!-- aria-live: la lista cambia al elegir categoria, sin que el
                     usuario haya tocado nada de esta zona -->
                <div aria-live="polite">
                    <p v-if="!valores.idCategoria" class="text-body-secondary mb-0">
                        Elige primero la categoría (paso 1) para ver sus atributos.
                    </p>
                    <p v-else-if="cargandoAtributos" class="mb-0">Cargando los atributos de la categoría…</p>
                    <p v-else-if="errorAtributos" class="text-danger-emphasis mb-0" role="alert">
                        No se pudieron cargar los atributos: {{ errorAtributos }}
                    </p>
                    <template v-else>
                        <fieldset>
                            <legend class="h6">Atributos de esta categoría</legend>
                            <p v-if="!atributos.propios.length" class="text-body-secondary mb-0">
                                Esta categoría todavía no tiene atributos.
                            </p>
                            <div v-for="a in atributos.propios" :key="a.idAtributo" class="form-check form-check-inline">
                                <input
                                    :id="`atributo-${a.idAtributo}`"
                                    class="form-check-input"
                                    type="checkbox"
                                    :checked="estaElegido(a.idAtributo)"
                                    @change="alternarAtributo(a, false, $event.target.checked)"
                                />
                                <label class="form-check-label" :for="`atributo-${a.idAtributo}`">{{ a.nombre }}</label>
                            </div>
                        </fieldset>

                        <details v-if="atributos.otros.length" class="mt-3">
                            <summary>Otros atributos ({{ atributos.otros.length }})</summary>
                            <fieldset class="mt-2" aria-describedby="otrosAyuda">
                                <legend class="visually-hidden">Otros atributos</legend>
                                <p class="form-text mt-0" id="otrosAyuda">
                                    No están definidos para esta categoría. Si usas uno, se le agregará a la categoría al crear el producto.
                                </p>
                                <div v-for="a in atributos.otros" :key="a.idAtributo" class="form-check form-check-inline">
                                    <input
                                        :id="`atributo-${a.idAtributo}`"
                                        class="form-check-input"
                                        type="checkbox"
                                        :checked="estaElegido(a.idAtributo)"
                                        @change="alternarAtributo(a, true, $event.target.checked)"
                                    />
                                    <label class="form-check-label" :for="`atributo-${a.idAtributo}`">{{ a.nombre }}</label>
                                </div>
                            </fieldset>
                        </details>
                    </template>
                </div>

                <div class="d-grid gap-3 mt-3">
                    <fieldset v-for="g in elegidos" :key="g.idAtributo" class="border rounded p-3" :aria-describedby="`leyenda-${g.idAtributo}`">
                        <legend class="float-none w-auto px-2 mb-0">Valores de {{ g.nombre }}</legend>
                        <p class="form-text mt-0" :id="`leyenda-${g.idAtributo}`">Marca los que tendrá este producto.</p>
                        <div class="d-flex flex-wrap gap-3">
                            <div v-for="v in g.disponibles" :key="v.idValorAtributo" class="form-check">
                                <input
                                    :id="`valor-${v.idValorAtributo}`"
                                    v-model="g.valores"
                                    class="form-check-input"
                                    type="checkbox"
                                    :value="v.idValorAtributo"
                                />
                                <label class="form-check-label" :for="`valor-${v.idValorAtributo}`">{{ v.valor }}</label>
                            </div>
                        </div>
                        <p v-if="!g.disponibles.length" class="text-warning-emphasis mb-0">
                            Este atributo no tiene valores: agrégalos en Productos › Valores de atributo.
                        </p>
                    </fieldset>
                </div>

                <div class="alert alert-light border mt-3 mb-0">
                    <p class="mb-0 fw-semibold" role="status" aria-live="polite">{{ vistaPrevia }}</p>
                </div>
            </section>

            <!-- ---------------------------------------------- Paso 3 -->
            <section class="paso" aria-labelledby="paso3">
                <h2 class="h5" id="paso3">Formas de venta y precios</h2>
                <p class="text-body-secondary">
                    Cómo se vende cada variante. El contenido va en la unidad del inventario: una docena = 12 unidades;
                    un rollo de 25 m = 25; el pie² de cuero = 1 (y se pide con «Cualquier decimal»).
                    El precio es CON IVA: lo que paga el cliente.
                </p>
                <!-- .table-responsive enfocable: en una pantalla angosta la tabla se
                     desplaza DENTRO de su region en vez de empujar la pagina, y con
                     tabindex se puede llegar a ella con el teclado.
                     Esta tabla no lleva el menu «Ordenar por» que si tienen las de
                     solo lectura: son filas que se estan llenando, reordenarlas
                     mientras se escribe desubica mas de lo que ayuda. -->
                <div class="table-responsive" role="region" aria-label="Formas de venta (desplazable)" tabindex="0">
                    <table class="table align-middle lineas-tabla">
                        <caption class="visually-hidden">Formas de venta del producto</caption>
                        <thead>
                            <tr>
                                <th scope="col">Nombre</th>
                                <th scope="col">Contenido (unidad base)</th>
                                <th scope="col">Compra mínima</th>
                                <th scope="col">Cómo se pide</th>
                                <th scope="col">Precio con IVA (USD)</th>
                                <th scope="col">Acción</th>
                            </tr>
                        </thead>
                        <tbody ref="filasEl">
                            <tr v-for="(f, i) in formas" :key="f.clave">
                                <td v-for="c in CELDAS" :key="c.nombre">
                                    <!-- la etiqueta de cada celda nombra la fila: un lector
                                         de pantalla dice "Contenido de la forma de venta 2" -->
                                    <label class="visually-hidden" :for="`f${f.clave}-${c.nombre}`">
                                        {{ c.etiqueta }} de la forma de venta {{ i + 1 }}
                                    </label>
                                    <select
                                        v-if="c.nombre === 'incremento'"
                                        :id="`f${f.clave}-${c.nombre}`"
                                        v-model="f.incremento"
                                        name="forma_incremento"
                                        class="form-select"
                                        :aria-describedby="`f${f.clave}-${c.nombre}-error`"
                                        :data-error="`f${f.clave}-${c.nombre}-error`"
                                    >
                                        <option v-for="o in opcionesIncremento(f.incremento)" :key="o.valor" :value="o.valor">
                                            {{ o.etiqueta }}
                                        </option>
                                    </select>
                                    <input
                                        v-else
                                        :id="`f${f.clave}-${c.nombre}`"
                                        v-model="f[c.nombre]"
                                        :name="`forma_${c.nombre}`"
                                        class="form-control"
                                        :inputmode="c.nombre === 'descripcion' ? null : 'decimal'"
                                        :aria-describedby="`f${f.clave}-${c.nombre}-error`"
                                        :data-error="`f${f.clave}-${c.nombre}-error`"
                                    />
                                    <div :id="`f${f.clave}-${c.nombre}-error`" class="invalid-feedback" aria-live="polite"></div>
                                </td>
                                <td>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        :aria-label="`Quitar la forma de venta ${i + 1}`"
                                        @click="quitarForma(i)"
                                    >Quitar</button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <button type="button" class="btn btn-outline-primary" @click="agregarForma">Agregar forma de venta</button>
            </section>

            <div class="d-flex flex-wrap gap-2">
                <button type="submit" class="btn btn-primary btn-lg" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                    Crear producto
                </button>
                <a class="btn btn-outline-secondary btn-lg" href="#/productos">Cancelar</a>
            </div>
        </form>
    </section>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Campo from "../componentes/Campo.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { anunciar } from "../../core/dom.js";
import { navegar } from "../../core/router.js";
import { sesion } from "../../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen, validarFormulario, validarValor } from "../../core/validacion.js";
import { ProductoModelo } from "../../models/negocio.model.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { combinaciones, opcionesIncremento } from "../productos.js";

const puede = sesion.puede("CATALOGO_GESTIONAR") && sesion.puede("PRECIO_GESTIONAR");

// Descripcion de los campos del paso 1. Es la misma forma que publica /meta,
// asi Campo.vue y reglaDeCampo() los entienden sin traducir nada.
const DEF = {
    codigo: { nombre: "codigo", etiqueta: "Código", lectura: true, tipo: "texto", ayuda: "Automático: CE- y el número que sigue en la línea (suelas 3xxx, cueros 1xxx…)." },
    nombre: { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", patron: "nombre", max: 150, requerido: true },
    idCategoria: { nombre: "idCategoria", etiqueta: "Categoría", tipo: "seleccion", requerido: true },
    idUnidadMedida: { nombre: "idUnidadMedida", etiqueta: "Unidad de medida del inventario", tipo: "seleccion", requerido: true, ayuda: "En qué se cuenta el stock: pie², metro, par, unidad…" },
    idTarifaIva: { nombre: "idTarifaIva", etiqueta: "Tarifa de IVA", tipo: "seleccion", requerido: true },
    idMarca: { nombre: "idMarca", etiqueta: "Marca", tipo: "seleccion", ayuda: "Opcional" },
    uso: { nombre: "uso", etiqueta: "Uso típico", tipo: "texto", patron: "texto", max: 200, ayuda: "Ej. Calzado formal y marroquinería" },
    imagenUrl: { nombre: "imagenUrl", etiqueta: "Imagen (URL)", tipo: "url", max: 500, ayuda: "Dirección https de la foto" },
    descripcion: { nombre: "descripcion", etiqueta: "Descripción", tipo: "textoLargo", patron: "texto", max: 300 },
    ventaPorPieza: { nombre: "ventaPorPieza", etiqueta: "Se vende por pieza (cuero en bandas)", tipo: "booleano", ayuda: "Cada lote es una pieza física medida; una venta sale de una sola pieza." },
    cortesEstandar: { nombre: "cortesEstandar", etiqueta: "Cortes estándar (fibra en planchas)", tipo: "booleano", ayuda: "Cada forma de venta es un corte fijo (plancha, 1/2, 1/4, 2 pies…). La base corta la plancha al vender. Implica venta por pieza." },
    compraDescripcion: { nombre: "compraDescripcion", etiqueta: "Se compra en", tipo: "texto", patron: "texto", max: 40, ayuda: "La unidad del proveedor, ej. Rollo × 30 m, Plancha, Paquete de bandas, Caja × 100 u. Vacío = en la unidad del inventario." },
    compraFactor: { nombre: "compraFactor", etiqueta: "Contenido de esa unidad (en la unidad del inventario)", tipo: "cantidad", ayuda: "Ej. 30 para un rollo de 30 m. Vacío si cada pieza mide distinto (bandas de cuero: se miden al recibir)." },
    precioPorVariante: { nombre: "precioPorVariante", etiqueta: "Precio y costo distinto por color o talla", tipo: "booleano", ayuda: "Solo para casos como ciertas suelas, donde un color vale distinto. Si no se marca, todas las variantes valen lo mismo (como el cuero)." },
    publicado: { nombre: "publicado", etiqueta: "Publicar en la tienda al crear", tipo: "booleano" },
};

const CELDAS = [
    { nombre: "descripcion", etiqueta: "Nombre" },
    { nombre: "factor", etiqueta: "Contenido en unidad base" },
    { nombre: "cantidadMinima", etiqueta: "Compra mínima" },
    { nombre: "incremento", etiqueta: "Cómo se pide" },
    { nombre: "precio", etiqueta: "Precio con IVA" },
];

// Reglas del paso 1. Son las mismas regex que usa el servidor: si aqui pasa,
// la API no lo rechaza por formato.
const REGLAS = new Map([
    ["nombre", { etiqueta: "Nombre", requerido: true, patron: "nombre", max: 150 }],
    ["idCategoria", { etiqueta: "Categoría", requerido: true }],
    ["idUnidadMedida", { etiqueta: "Unidad de medida", requerido: true }],
    ["idTarifaIva", { etiqueta: "Tarifa de IVA", requerido: true }],
    ["uso", { etiqueta: "Uso típico", patron: "texto", max: 200 }],
    ["descripcion", { etiqueta: "Descripción", patron: "texto", max: 300 }],
    ["imagenUrl", { etiqueta: "Imagen (URL)", patron: "url", max: 500 }],
    ["compraDescripcion", { etiqueta: "Se compra en", patron: "texto", max: 40 }],
    ["compraFactor", { etiqueta: "Contenido de la unidad de compra", patron: "cantidad", validar: (v) => (Number(v) > 0 ? null : "El contenido debe ser mayor que 0.") }],
]);

const cargando = ref(true);
const enviando = ref(false);
const formEl = ref(null);
const resumenEl = ref(null);
const filasEl = ref(null);
const opciones = reactive({ categorias: [], unidades: [], tarifas: [], marcas: [], proveedores: [] });
const valores = reactive({ nombre: "", idCategoria: "", idUnidadMedida: "", idTarifaIva: "", idMarca: "", uso: "", imagenUrl: "", descripcion: "", compraDescripcion: "", compraFactor: "", ventaPorPieza: 0, cortesEstandar: 0, precioPorVariante: 0, publicado: 0 });
const idsProveedores = ref([]);

// ---------------------------------------------------------------- Paso 2
const atributos = reactive({ propios: [], otros: [] });
const cargandoAtributos = ref(false);
const errorAtributos = ref(null);
const elegidos = ref([]);
const estaElegido = (id) => elegidos.value.some((g) => g.idAtributo === id);

function alternarAtributo(a, nuevo, marcado) {
    if (marcado) elegidos.value.push({ idAtributo: a.idAtributo, nombre: a.nombre, nuevo, disponibles: a.valores, valores: [] });
    else elegidos.value = elegidos.value.filter((g) => g.idAtributo !== a.idAtributo);
}

const vistaPrevia = computed(() => {
    const listas = elegidos.value.filter((g) => g.valores.length).map((g) => g.valores.map((id) => g.disponibles.find((v) => v.idValorAtributo === id)?.valor ?? ""));
    const nuevos = elegidos.value.filter((g) => g.nuevo).map((g) => g.nombre);
    const base = listas.length
        ? (() => {
              const todas = combinaciones(listas);
              const muestra = todas.slice(0, 6).map((c) => c.join(" · ")).join(", ");
              return `Se crearán ${todas.length} variante${todas.length === 1 ? "" : "s"}: ${muestra}${todas.length > 6 ? "…" : ""}`;
          })()
        : "Sin atributos: se creará una sola variante.";
    return base + (nuevos.length ? ` Se agregará a la categoría: ${nuevos.join(", ")}.` : "");
});

// Si se cambia de categoria rapido, solo vale la ultima respuesta
let pedido = 0;
watch(() => valores.idCategoria, async (id) => {
    elegidos.value = [];
    atributos.propios = [];
    atributos.otros = [];
    errorAtributos.value = null;
    if (!id) return;
    const n = ++pedido;
    cargandoAtributos.value = true;
    try {
        const a = await ProductoModelo.atributosDeCategoria(id);
        if (n !== pedido) return;
        atributos.propios = a.propios;
        atributos.otros = a.otros;
    } catch (e) {
        if (n === pedido) errorAtributos.value = e?.message ?? String(e);
    } finally {
        if (n === pedido) cargandoAtributos.value = false;
    }
});

// ---------------------------------------------------------------- Paso 3
let siguienteClave = 0;
const nuevaForma = (v = {}) => ({ clave: ++siguienteClave, descripcion: v.descripcion ?? "", factor: v.factor ?? "", cantidadMinima: v.cantidadMinima ?? 1, incremento: v.incremento ?? 1, precio: v.precio ?? "" });
const formas = ref([nuevaForma({ descripcion: "Unidad", factor: 1 })]);

async function agregarForma() {
    formas.value.push(nuevaForma());
    await nextTick();
    filasEl.value?.lastElementChild?.querySelector("input")?.focus();
}
function quitarForma(i) {
    // debe quedar al menos una: se avisa en vez de dejar la tabla vacia
    if (formas.value.length === 1) return anunciar("Debe quedar al menos una forma de venta.");
    formas.value.splice(i, 1);
    anunciar("Forma de venta quitada.");
    filasEl.value?.querySelector("input")?.focus();
}

// ---------------------------------------------------------------- Enviar
async function enviar() {
    const errores = validarFormulario(formEl.value, REGLAS);

    // Una unidad de compra sin contenido solo vale para piezas que se miden
    const cFac = formEl.value.elements.namedItem("compraFactor");
    if (valores.compraDescripcion.trim() && !String(valores.compraFactor).trim() && !valores.ventaPorPieza && !valores.cortesEstandar) {
        const m = "Escribe el contenido de la unidad de compra (solo los productos por pieza pueden dejarlo vacío).";
        marcarCampo(cFac, m);
        errores.push({ control: cFac, mensaje: m });
    }

    // Cada fila del paso 3, campo por campo: el mensaje queda EN la celda
    const filas = [...(filasEl.value?.children ?? [])];
    const presentaciones = formas.value.map((f, i) => {
        const reglasFila = {
            descripcion: { etiqueta: `Forma ${i + 1}: nombre`, requerido: true, patron: "nombre", max: 40 },
            factor: { etiqueta: `Forma ${i + 1}: contenido`, requerido: true, patron: "cantidad" },
            cantidadMinima: { etiqueta: `Forma ${i + 1}: compra mínima`, requerido: true, patron: "cantidad" },
            incremento: { etiqueta: `Forma ${i + 1}: cómo se pide`, requerido: true, patron: "cantidad" },
            precio: { etiqueta: `Forma ${i + 1}: precio con IVA`, requerido: true, patron: "dinero" },
        };
        const datos = {};
        for (const [n, regla] of Object.entries(reglasFila)) {
            const control = filas[i]?.querySelector(`[name=forma_${n}]`);
            let mensaje = validarValor(String(f[n] ?? ""), regla, formEl.value);
            if (!mensaje && n !== "descripcion" && n !== "precio" && Number(f[n]) <= 0) mensaje = `${regla.etiqueta} debe ser mayor que 0.`;
            if (control) marcarCampo(control, mensaje);
            if (mensaje) errores.push({ control, mensaje });
            datos[n] = n === "descripcion" ? String(f[n]).trim() : Number(f[n]);
        }
        const { precio, ...resto } = datos;
        return { ...resto, precioConIva: precio };
    });

    const nombres = presentaciones.map((f) => f.descripcion.toLowerCase());
    if (new Set(nombres).size !== nombres.length) errores.push({ control: null, mensaje: "Hay dos formas de venta con el mismo nombre." });
    if (elegidos.value.some((g) => g.valores.length === 0)) {
        errores.push({ control: null, mensaje: "Marca al menos un valor en cada atributo elegido (o desmarca el atributo)." });
    }
    if (idsProveedores.value.length === 0) {
        errores.push({ control: document.getElementById("grupoProveedores"), mensaje: "Proveedores: marca al menos uno." });
    }

    if (errores.length) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);

    const listas = elegidos.value.map((g) => g.valores);
    const variantes = listas.length ? combinaciones(listas).map((v) => ({ valores: v.map(Number) })) : [];
    const texto = (k) => String(valores[k] ?? "").trim();
    const porPieza = Boolean(valores.ventaPorPieza) || Boolean(valores.cortesEstandar);
    const datos = {
        nombre: texto("nombre"),
        idCategoria: Number(valores.idCategoria),
        idUnidadMedida: texto("idUnidadMedida"),
        idTarifaIva: texto("idTarifaIva"),
        ...(texto("idMarca") ? { idMarca: Number(valores.idMarca) } : {}),
        ...(texto("uso") ? { uso: texto("uso") } : {}),
        ...(texto("descripcion") ? { descripcion: texto("descripcion") } : {}),
        ...(texto("imagenUrl") ? { imagenUrl: texto("imagenUrl") } : {}),
        ventaPorPieza: porPieza,
        cortesEstandar: Boolean(valores.cortesEstandar),
        ...(texto("compraDescripcion")
            ? { compraDescripcion: texto("compraDescripcion"), ...(texto("compraFactor") ? { compraFactor: Number(valores.compraFactor) } : {}) }
            : {}),
        precioPorVariante: Boolean(valores.precioPorVariante),
        publicado: Boolean(valores.publicado),
        idsProveedores: idsProveedores.value,
        variantes,
        presentaciones,
    };

    enviando.value = true;
    try {
        const p = await ProductoModelo.crear(datos);
        // el mensaje lo muestra la ficha, que es a donde se llega
        sessionStorage.setItem("ce_admin_mensaje", `Se creó ${p.codigo} con ${p.variantes.length} variante(s).`);
        navegar(`/productos/${p.idProducto}`);
    } catch (e) {
        // los detalles del servidor se marcan en su campo, no en un cartel suelto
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
    const [categorias, unidades, tarifas, marcas, proveedores] = await Promise.all(
        ["categorias", "unidades-medida", "tarifas-iva", "marcas", "proveedores"].map((r) => RecursoModelo.opciones(r).catch(() => []))
    );
    Object.assign(opciones, { categorias, unidades, tarifas, marcas, proveedores });
    // la tarifa del 15 % es la de casi todo: viene elegida
    valores.idTarifaIva = tarifas.find((t) => /15/.test(t.etiqueta))?.valor ?? "";
    cargando.value = false;
});
</script>
