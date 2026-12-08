<!--
  Datos generales del producto. Es un formulario de edicion normal, con la misma
  validacion que el resto: core/validacion.js trabaja sobre el <form> y los
  data-error de cada campo, asi que cada error queda marcado EN su campo
  (aria-invalid + mensaje enlazado) y el resumen de arriba recibe el foco con un
  enlace por error. Lo que el servidor rechace se marca igual, en su campo.
-->
<template>
    <section class="mb-4" aria-labelledby="tituloGeneral">
        <h2 class="h5" id="tituloGeneral">Datos generales</h2>

        <p v-if="!puede.catalogo">Solo lectura.</p>

        <div v-else class="card">
            <div class="card-body">
                <form ref="formEl" novalidate class="formulario-admin" @submit.prevent="enviar">
                    <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
                    <p class="small text-body-secondary">
                        Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                    </p>
                    <div class="grilla-form">
                        <Campo v-for="c in campos" :key="c.nombre" v-model="valores[c.nombre]" :def="c" />
                    </div>
                    <div class="d-flex flex-wrap gap-2 mt-2">
                        <button type="submit" class="btn btn-primary" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                            Guardar datos generales
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </section>
</template>

<script setup>
import { nextTick, onMounted, reactive, ref, watch } from "vue";
import Campo from "../../componentes/Campo.vue";
import { aplicarErroresApi, mostrarResumen, validarAlSalir, validarFormulario } from "../../../core/validacion.js";
import { leerDatos, reglaDeCampo } from "../../../views/formulario.js";

const props = defineProps({
    producto: { type: Object, required: true },
    puede: { type: Object, required: true },
    opciones: { type: Object, required: true },
    // guardarGeneral(datos): la accion del controlador de la ficha
    acciones: { type: Object, required: true },
});

const campos = [
    { nombre: "nombre", etiqueta: "Nombre", tipo: "texto", patron: "nombre", max: 150, requerido: true },
    { nombre: "idCategoria", etiqueta: "Categoría", tipo: "seleccion", requerido: true, opciones: props.opciones.categorias },
    { nombre: "idMarca", etiqueta: "Marca", tipo: "seleccion", opciones: props.opciones.marcas },
    { nombre: "idTarifaIva", etiqueta: "Tarifa de IVA", tipo: "seleccion", requerido: true, opciones: props.opciones.tarifas },
    { nombre: "uso", etiqueta: "Uso típico", tipo: "texto", patron: "texto", max: 200 },
    { nombre: "imagenUrl", etiqueta: "Imagen (URL)", tipo: "url", max: 500 },
    { nombre: "descripcion", etiqueta: "Descripción", tipo: "textoLargo", patron: "texto", max: 300 },
    { nombre: "ventaPorPieza", etiqueta: "Se vende por pieza", tipo: "booleano" },
    { nombre: "precioPorVariante", etiqueta: "Precio y costo distinto por color o talla", tipo: "booleano", ayuda: "Si no se marca, todas las variantes valen lo mismo." },
    { nombre: "compraDescripcion", etiqueta: "Se compra en", tipo: "texto", patron: "texto", max: 40, ayuda: "Ej. Rollo × 30 m, Plancha, Paquete de bandas. Vacío = en la unidad del inventario." },
    { nombre: "compraFactor", etiqueta: "Contenido de esa unidad", tipo: "cantidad", ayuda: "Ej. 30 (m por rollo). Vacío si cada pieza se mide al recibir." },
];

const reglas = new Map(campos.filter((c) => c.tipo !== "booleano").map((c) => [c.nombre, reglaDeCampo(c)]));

const formEl = ref(null);
const resumenEl = ref(null);
const enviando = ref(false);
const valores = reactive({});

// Tras guardar, el producto llega de vuelta de la API: el formulario muestra lo
// que quedo guardado de verdad, no lo que se habia escrito.
const cargarValores = () => {
    Object.assign(valores, props.producto, {
        ventaPorPieza: props.producto.ventaPorPieza ? 1 : 0,
        precioPorVariante: props.producto.precioPorVariante ? 1 : 0,
    });
};
watch(() => props.producto, cargarValores);
cargarValores();

async function enviar() {
    const errores = validarFormulario(formEl.value, reglas);
    if (errores.length) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);
    enviando.value = true;
    try {
        const datos = leerDatos(formEl.value, campos);
        datos.ventaPorPieza = Boolean(datos.ventaPorPieza);
        datos.precioPorVariante = Boolean(datos.precioPorVariante);
        await props.acciones.guardarGeneral(datos);
    } catch (e) {
        aplicarErroresApi(formEl.value, resumenEl.value, e);
    } finally {
        enviando.value = false;
    }
}

onMounted(async () => {
    await nextTick();
    // valida al salir de cada campo, no solo al enviar: se corrige antes
    if (formEl.value) validarAlSalir(formEl.value, reglas);
});
</script>
