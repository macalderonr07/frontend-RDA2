<!--
  Pantalla de ingreso. Lo que hace accesible un error de formulario, y que esta
  pantalla usa igual que el resto de la aplicacion:

   - cada campo invalido lleva aria-invalid y su mensaje enlazado por
     aria-describedby, en un hueco aria-live;
   - arriba hay un RESUMEN con role="alert" que recibe el foco al enviar, con un
     enlace por error que lleva el foco al campo: quien usa lector de pantalla
     se entera de que fallo sin recorrer el formulario a ciegas;
   - el mensaje de credenciales incorrectas es el del servidor y es GENERICO (no
     dice si el que no existe es el correo o la clave): si no, seria una forma de
     averiguar que correos estan registrados.
-->
<template>
    <section class="login card shadow-sm">
        <div class="card-body p-4">
            <h1 class="h3 mb-1" id="tituloVista" tabindex="-1">Ingresar a la administración</h1>
            <p class="text-body-secondary">Usa el correo y la clave que te asignó el administrador.</p>

            <Alerta v-if="motivo" tipo="warning" :mensaje="motivo" />

            <form novalidate aria-labelledby="tituloVista" @submit.prevent="enviar">
                <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" :hidden="!resumen">
                    <template v-if="resumen?.titulo">
                        <p class="fw-bold mb-1">{{ resumen.titulo }}</p>
                        <ul class="mb-0">
                            <li v-for="e in resumen.errores" :key="e.campo">
                                <a :href="`#${ids[e.campo]}`" class="link-danger" @click.prevent="enfocar(e.campo)">{{ e.mensaje }}</a>
                            </li>
                        </ul>
                    </template>
                    <p v-else class="mb-0">{{ resumen?.mensaje }}</p>
                </div>

                <p class="small text-body-secondary">
                    Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                </p>

                <div class="mb-3">
                    <label class="form-label" :for="ids.correo">
                        Correo<span class="text-danger" aria-hidden="true"> *</span>
                    </label>
                    <input
                        :id="ids.correo"
                        ref="refCorreo"
                        v-model="correo"
                        name="correo"
                        type="email"
                        class="form-control"
                        :class="{ 'is-invalid': errores.correo }"
                        autocomplete="username"
                        required
                        aria-required="true"
                        :aria-invalid="errores.correo ? 'true' : null"
                        :aria-describedby="`${ids.correo}-error`"
                    />
                    <div :id="`${ids.correo}-error`" class="invalid-feedback" aria-live="polite">{{ errores.correo }}</div>
                </div>

                <div class="mb-2">
                    <label class="form-label" :for="ids.clave">
                        Clave<span class="text-danger" aria-hidden="true"> *</span>
                    </label>
                    <input
                        :id="ids.clave"
                        ref="refClave"
                        v-model="clave"
                        name="clave"
                        :type="verClave ? 'text' : 'password'"
                        class="form-control"
                        :class="{ 'is-invalid': errores.clave }"
                        autocomplete="current-password"
                        required
                        aria-required="true"
                        :aria-invalid="errores.clave ? 'true' : null"
                        :aria-describedby="`${ids.clave}-error`"
                    />
                    <div :id="`${ids.clave}-error`" class="invalid-feedback" aria-live="polite">{{ errores.clave }}</div>
                </div>

                <div class="form-check mb-3">
                    <input :id="`${ids.clave}-ver`" v-model="verClave" type="checkbox" class="form-check-input" />
                    <label class="form-check-label" :for="`${ids.clave}-ver`">Mostrar la clave</label>
                </div>

                <button type="submit" class="btn btn-primary w-100" :disabled="enviando" :aria-busy="enviando ? 'true' : null">
                    {{ enviando ? "Ingresando…" : "Ingresar" }}
                </button>
            </form>

            <hr class="my-4" />
            <a class="btn btn-outline-secondary w-100" :href="urlTienda()" id="irTienda">Ir a la tienda en línea</a>
        </div>
    </section>
</template>

<script setup>
import { nextTick, reactive, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import { nuevoId } from "../../core/dom.js";
import { urlTienda } from "../layout.js";

const props = defineProps({
    motivo: { type: String, default: null },
    // { regex, mensaje }: el mismo patron que usa el servidor
    patronCorreo: { type: Object, default: null },
    // alIngresar(correo, clave): lanza ErrorApi si falla
    alIngresar: { type: Function, required: true },
});

const ids = { correo: nuevoId("correo"), clave: nuevoId("clave") };
const correo = ref("");
const clave = ref("");
const verClave = ref(false);
const enviando = ref(false);
const errores = reactive({ correo: null, clave: null });
const resumen = ref(null);
const resumenEl = ref(null);
const refCorreo = ref(null);
const refClave = ref(null);

function enfocar(campo) {
    (campo === "correo" ? refCorreo : refClave).value?.focus();
}

/** Muestra el resumen y le lleva el foco: es lo primero que hay que leer. */
async function mostrarResumen(contenido) {
    resumen.value = contenido;
    await nextTick();
    resumenEl.value?.focus();
}

async function enviar() {
    const valor = correo.value.trim().toLowerCase();
    const lista = [];
    if (!valor) lista.push({ campo: "correo", mensaje: "Escribe tu correo." });
    else if (props.patronCorreo && !props.patronCorreo.regex.test(valor)) {
        lista.push({ campo: "correo", mensaje: `Correo: ${props.patronCorreo.mensaje}.` });
    }
    if (!clave.value) lista.push({ campo: "clave", mensaje: "Escribe tu clave." });

    errores.correo = lista.find((x) => x.campo === "correo")?.mensaje ?? null;
    errores.clave = lista.find((x) => x.campo === "clave")?.mensaje ?? null;

    if (lista.length) return mostrarResumen({ titulo: "Revisa estos datos:", errores: lista });

    resumen.value = null;
    enviando.value = true;
    try {
        await props.alIngresar(valor, clave.value);
    } catch (e) {
        // el mensaje del servidor es generico a proposito; la clave se limpia
        await mostrarResumen({ mensaje: e?.message ?? String(e) });
        clave.value = "";
    } finally {
        enviando.value = false;
    }
}
</script>
