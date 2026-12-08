<!--
  Alta y edicion de cualquiera de los 23 recursos de GET /meta.

  La validacion sigue siendo core/validacion.js, SIN tocarla: trabaja sobre el
  <form> y los data-error de cada control, asi que no depende del framework.
  Es a proposito: ahi vive el comportamiento accesible que mide la suite —cada
  campo invalido con aria-invalid y su mensaje enlazado, el resumen enfocable
  con un enlace por error que lleva el foco al campo, y las mismas regex que el
  servidor para no decir "válido" y que la API lo rechace despues—. Reescribirlo
  de forma reactiva es otra etapa; hoy no habria con que comprobarlo mejor.
-->
<template>
    <section aria-labelledby="tituloVista">
        <template v-if="!recurso">
            <EncabezadoVista titulo="Sección no encontrada" />
            <Alerta tipo="warning" :mensaje="`No existe la sección “${ruta}”.`" />
        </template>

        <template v-else-if="sinPermiso">
            <EncabezadoVista :titulo="recurso.titulo" />
            <Alerta tipo="warning" mensaje="No tienes permiso para modificar este catálogo." />
        </template>

        <template v-else>
            <EncabezadoVista :titulo="titulo" :descripcion="recurso.ayuda" :miga="miga" />
            <div class="zona-alertas">
                <Alerta v-if="error" tipo="danger" titulo="No se pudo abrir el registro" :mensaje="error" />
            </div>

            <Cargando v-if="cargando" />

            <div v-else class="card">
                <div class="card-body">
                    <form ref="formEl" novalidate class="formulario-admin" @submit.prevent="enviar">
                        <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
                        <p class="small text-body-secondary">
                            Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                        </p>
                        <div class="grilla-form">
                            <Campo
                                v-for="c in automaticos"
                                :key="c.nombre"
                                :def="{ ...c, requerido: false, lectura: true, tipo: 'texto' }"
                                :model-value="valores[c.nombre] ?? 'Se genera al guardar'"
                            />
                            <Campo
                                v-for="c in visibles"
                                :key="c.nombre"
                                v-model="valores[c.nombre]"
                                :def="{ ...c, deshabilitado: deshabilitados.includes(c.nombre), tipo: c.tipo === 'identificacion' ? 'texto' : c.tipo }"
                            />
                        </div>
                        <div class="d-flex flex-wrap gap-2 mt-2">
                            <button type="submit" class="btn btn-primary" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                                {{ esNuevo ? `Crear ${recurso.singular}` : "Guardar cambios" }}
                            </button>
                            <button type="button" class="btn btn-outline-secondary" @click="navegar(`/r/${ruta}`)">Cancelar</button>
                        </div>
                    </form>
                </div>
            </div>
        </template>
    </section>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Campo from "../componentes/Campo.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { navegar } from "../../core/router.js";
import { sesion } from "../../core/sesion.js";
import { aplicarErroresApi, mostrarResumen, validarAlSalir, validarFormulario } from "../../core/validacion.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { leerDatos, reglaDeCampo } from "../../views/formulario.js";
import { camposConOpciones, limpiarOpciones, recursoPorRuta } from "../recursos.js";

const props = defineProps({
    ruta: { type: String, required: true },
    id: { type: String, required: true },
});

const recurso = recursoPorRuta(props.ruta);
const esNuevo = computed(() => props.id === "nuevo");
const sinPermiso = computed(() => Boolean(recurso) && (!sesion.puede(recurso.permiso) || recurso.soloLectura));

const cargando = ref(true);
const enviando = ref(false);
const error = ref(null);
const campos = ref([]);
const valores = reactive({});
const formEl = ref(null);
const resumenEl = ref(null);

const visibles = computed(() => campos.value.filter((c) => !c.soloLectura));
const automaticos = computed(() => campos.value.filter((c) => c.automatico));
// La clave de un catalogo con codigo propio no se cambia al editar
const deshabilitados = computed(() => (!esNuevo.value && recurso?.pkEditable ? [recurso.pk] : []));
const titulo = computed(() => (esNuevo.value ? `Nuevo: ${recurso.singular}` : `Editar ${recurso.singular}`));
const miga = computed(() => [
    { texto: recurso.titulo, href: `#/r/${props.ruta}` },
    { texto: esNuevo.value ? "Nuevo" : valores.etiqueta ?? "Editar" },
]);

const reglas = new Map();

async function enviar() {
    const errores = validarFormulario(formEl.value, reglas);
    if (errores.length > 0) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);
    enviando.value = true;
    try {
        const datos = leerDatos(formEl.value, visibles.value);
        const guardado = esNuevo.value
            ? await RecursoModelo.crear(props.ruta, datos)
            : await RecursoModelo.actualizar(props.ruta, props.id, datos);
        // el mensaje lo muestra la lista al volver
        sessionStorage.setItem("ce_admin_mensaje", `${esNuevo.value ? "Se creó" : "Se guardó"} “${guardado.etiqueta}”.`);
        navegar(`/r/${props.ruta}`);
    } catch (e) {
        // los detalles del servidor se marcan en su campo, no en un cartel suelto
        aplicarErroresApi(formEl.value, resumenEl.value, e);
    } finally {
        enviando.value = false;
    }
}

onMounted(async () => {
    if (!recurso || sinPermiso.value) {
        cargando.value = false;
        return;
    }
    limpiarOpciones();
    try {
        campos.value = await camposConOpciones(recurso);
        if (!esNuevo.value) Object.assign(valores, await RecursoModelo.obtener(props.ruta, props.id));
        for (const c of visibles.value) {
            if (c.tipo !== "booleano") reglas.set(c.nombre, reglaDeCampo(c));
            // un si/no nuevo arranca en "si", igual que la version anterior
            if (c.tipo === "booleano" && valores[c.nombre] === undefined) valores[c.nombre] = 1;
        }
    } catch (e) {
        error.value = e?.message ?? String(e);
    } finally {
        cargando.value = false;
    }
    // nextTick: el <form> recien existe cuando Vue repinta sin el "Cargando…"
    await nextTick();
    // valida al salir de cada campo (no solo al enviar): se corrige antes
    if (formEl.value) validarAlSalir(formEl.value, reglas);
});
</script>
