<!--
  Combos: productos que se venden juntos (1 m de cierre + 2 llaves). El color se
  elige al comprar, asi que el combo se arma con PRODUCTO + forma de venta, no
  con una variante concreta.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Combos"
            descripcion="Productos que se venden juntos (ej. 1 m de cierre + 2 llaves). El color se elige al comprar."
        >
            <template v-if="puede" #acciones>
                <button type="button" class="btn btn-primary" @click="editar(null)">Nuevo combo</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <Cargando v-if="cargando" texto="Cargando combos…" />
        <Tabla v-else titulo="Combos" :columnas="columnas" :filas="filas" vacio="No hay combos.">
            <template #celda-publicado="{ fila }">
                <Insignia v-if="fila.publicado" texto="Publicado" tono="success" />
                <Insignia v-else texto="Oculto" tono="secondary" />
            </template>
            <template v-if="puede" #acciones="{ fila }">
                <button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Editar ${fila.nombre}`" @click="editar(fila)">
                    Editar
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" :aria-label="`Eliminar ${fila.nombre}`" @click="eliminar(fila)">
                    Eliminar
                </button>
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
import { confirmar } from "../../views/componentes.js";
import { dialogoFormulario } from "../dialogos.js";

const puede = sesion.puede("CATALOGO_GESTIONAR");
const cargando = ref(true);
const filas = ref([]);
const aviso = ref(null);
const productos = ref([]);

const columnas = [
    { titulo: "Código", clave: "codigo", valor: (c) => c.codigo },
    { titulo: "Nombre", clave: "nombre", valor: (c) => c.nombre },
    { titulo: "Componentes", valor: (c) => c.componentes.map((x) => `${formato.numero(x.cantidad)} × ${x.presentacion} de ${x.producto}`).join(" + ") },
    { titulo: "Tienda", clave: "publicado", valor: (c) => (c.publicado ? "Publicado" : "Oculto") },
];

const exito = (mensaje) => {
    aviso.value = { tipo: "success", mensaje, titulo: null };
    anunciar(mensaje);
};
const fallo = (e) => (aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" });

async function cargar(mensaje) {
    try {
        filas.value = await ProductoModelo.combos();
    } catch (e) {
        fallo(e);
    }
    if (mensaje) exito(mensaje);
}

async function eliminar(c) {
    if (!(await confirmar({ titulo: "Eliminar combo", mensaje: `¿Eliminar “${c.nombre}”? Deja de ofrecerse en la tienda.`, textoConfirmar: "Eliminar" }))) return;
    try {
        await ProductoModelo.eliminarCombo(c.idCombo);
        await cargar("Combo eliminado.");
    } catch (e) {
        fallo(e);
    }
}

/** Tres componentes posibles; los dos primeros son obligatorios. */
const camposComponente = (i) => [
    { nombre: `p${i}`, etiqueta: `Componente ${i + 1}: producto`, tipo: "seleccion", requerido: i < 2, opciones: productos.value },
    { nombre: `f${i}`, etiqueta: `Componente ${i + 1}: forma de venta`, tipo: "texto", patron: "nombre", max: 40, requerido: i < 2, ayuda: "Exactamente como en el producto (ej. Metro)" },
    { nombre: `c${i}`, etiqueta: `Componente ${i + 1}: cantidad`, tipo: "cantidad", requerido: i < 2 },
];

function editar(c) {
    const valores = c
        ? Object.fromEntries([
              ["codigo", c.codigo],
              ["nombre", c.nombre],
              ["descripcion", c.descripcion],
              ["publicado", c.publicado ? 1 : 0],
              ...c.componentes.flatMap((x, i) => [[`p${i}`, x.idProducto], [`f${i}`, x.presentacion], [`c${i}`, x.cantidad]]),
          ])
        : { publicado: 1 };
    dialogoFormulario({
        titulo: c ? `Editar combo ${c.codigo}` : "Nuevo combo",
        textoEnviar: c ? "Guardar" : "Crear combo",
        campos: [
            { nombre: "codigo", etiqueta: "Código", tipo: "texto", soloLectura: true, automatico: true, ayuda: "Automático: CMB-0001, CMB-0002…" },
            { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", patron: "nombre", max: 120, requerido: true },
            { nombre: "descripcion", etiqueta: "Descripción", tipo: "texto", patron: "texto", max: 300 },
            { nombre: "publicado", etiqueta: "Ofrecer en la tienda", tipo: "booleano" },
            ...camposComponente(0),
            ...camposComponente(1),
            ...camposComponente(2),
        ],
        valores,
        alEnviar: async (d) => {
            const componentes = [0, 1, 2]
                .filter((i) => d[`p${i}`])
                .map((i) => ({ idProducto: Number(d[`p${i}`]), presentacion: d[`f${i}`], cantidad: d[`c${i}`] }));
            await ProductoModelo.guardarCombo(c?.idCombo ?? null, {
                nombre: d.nombre,
                descripcion: d.descripcion,
                publicado: Boolean(d.publicado),
                componentes,
            });
            await cargar(c ? "Combo guardado." : "Combo creado.");
        },
    });
}

onMounted(async () => {
    productos.value = await RecursoModelo.opciones("productos").catch(() => []);
    await cargar();
    cargando.value = false;
});
</script>
