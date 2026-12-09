<!--
  Mi cuenta: los datos de la sesion y, PLEGADO, el cambio de clave. Por que
  plegado: no es lo que se viene a hacer todos los dias, y asi la pagina no
  arranca con tres campos de clave en la cara.

  Las medidas, que la pantalla explica en voz alta porque son decisiones de
  seguridad y no capricho:
   - pide la clave ACTUAL: una sesion abierta en un equipo ajeno no basta;
   - tras 5 intentos fallidos el servidor bloquea el cambio y cierra la sesion;
   - la clave nueva cumple la politica, no repite la actual ni contiene el correo;
   - al cambiarla se cierran TODAS las sesiones (este y otros equipos): el token
     lleva una huella de la clave y deja de valer.

  Las reglas se evaluan mientras se escribe y cada una dice «Cumple» o «Falta»
  en TEXTO, no solo con color (WCAG 1.4.1): quien no distingue verde de gris
  lee lo mismo.
-->
<template>
    <section aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Mi cuenta" descripcion="Tus datos de acceso y la seguridad de tu cuenta." />
        <div class="zona-alertas"></div>

        <div class="card mb-4 col-lg-8">
            <div class="card-body">
                <h2 class="h5">Datos de la sesión</h2>
                <dl class="row mb-0">
                    <dt class="col-sm-4">Nombre</dt>
                    <dd class="col-sm-8">{{ u.nombre }}</dd>
                    <dt class="col-sm-4">Correo</dt>
                    <dd class="col-sm-8">{{ u.correo }}</dd>
                    <dt class="col-sm-4">Roles</dt>
                    <dd class="col-sm-8">{{ u.roles.map((r) => r.nombre).join(", ") || "—" }}</dd>
                    <dt class="col-sm-4">Último ingreso</dt>
                    <dd class="col-sm-8">{{ formato.fechaHora(u.ultimoAcceso) }}</dd>
                </dl>
            </div>
        </div>

        <section class="card col-lg-8" aria-labelledby="tituloSeguridad">
            <div class="card-body">
                <h2 class="h5" id="tituloSeguridad">Seguridad</h2>
                <p>
                    Cambiar la clave pide tu clave actual. Si alguien deja tu sesión abierta, no podrá cambiarla sin
                    conocerla; tras 5 intentos fallidos se cierra la sesión.
                </p>

                <button ref="refAbrir" type="button" class="btn btn-outline-primary" :aria-expanded="String(abierto)" aria-controls="formClave" @click="plegar(!abierto)">
                    Cambiar mi clave
                </button>

                <form ref="formEl" id="formClave" novalidate class="mt-3" :hidden="!abierto" @submit.prevent="enviar">
                    <div ref="resumenEl" class="alert alert-danger" role="alert" tabindex="-1" hidden></div>
                    <p class="small text-body-secondary">
                        Los campos con <span class="text-danger" aria-hidden="true">*</span> son obligatorios.
                    </p>

                    <div class="mb-3">
                        <label class="form-label" :for="ids.actual">Clave actual<span class="text-danger" aria-hidden="true"> *</span></label>
                        <input
                            :id="ids.actual"
                            ref="refActual"
                            v-model="actual"
                            name="claveActual"
                            :type="verClaves ? 'text' : 'password'"
                            class="form-control"
                            autocomplete="current-password"
                            maxlength="64"
                            aria-required="true"
                            :aria-describedby="`${ids.actual}-error`"
                            :data-error="`${ids.actual}-error`"
                        />
                        <div :id="`${ids.actual}-error`" class="invalid-feedback" aria-live="polite"></div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label" :for="ids.nueva">Clave nueva<span class="text-danger" aria-hidden="true"> *</span></label>
                        <input
                            :id="ids.nueva"
                            v-model="nueva"
                            name="claveNueva"
                            :type="verClaves ? 'text' : 'password'"
                            class="form-control"
                            autocomplete="new-password"
                            maxlength="64"
                            aria-required="true"
                            :aria-describedby="`${ids.nueva}-error ${ids.reglas}`"
                            :data-error="`${ids.nueva}-error`"
                        />
                        <div :id="`${ids.nueva}-error`" class="invalid-feedback" aria-live="polite"></div>
                    </div>

                    <ul :id="ids.reglas" class="list-unstyled small mb-3">
                        <li v-for="r in reglasEstado" :key="r.texto" :class="r.ok ? 'text-success-emphasis' : 'text-body-secondary'">
                            {{ r.ok ? "✓ Cumple: " : "• Falta: " }}{{ r.texto }}
                        </li>
                    </ul>

                    <div class="mb-3">
                        <label class="form-label" :for="ids.repetir">Repite la clave nueva<span class="text-danger" aria-hidden="true"> *</span></label>
                        <input
                            :id="ids.repetir"
                            v-model="repetir"
                            name="repetir"
                            :type="verClaves ? 'text' : 'password'"
                            class="form-control"
                            autocomplete="new-password"
                            maxlength="64"
                            aria-required="true"
                            :aria-describedby="`${ids.repetir}-error`"
                            :data-error="`${ids.repetir}-error`"
                        />
                        <div :id="`${ids.repetir}-error`" class="invalid-feedback" aria-live="polite"></div>
                    </div>

                    <div class="form-check mb-3">
                        <input id="verClaves" v-model="verClaves" type="checkbox" class="form-check-input" />
                        <label class="form-check-label" for="verClaves">Mostrar las claves</label>
                    </div>

                    <p class="small">
                        Al cambiarla se cerrará tu sesión en todos los equipos y tendrás que ingresar con la clave nueva.
                    </p>
                    <div class="d-flex flex-wrap gap-2">
                        <button type="submit" class="btn btn-primary">Cambiar clave</button>
                        <button type="button" class="btn btn-outline-secondary" @click="plegar(false)">Cancelar</button>
                    </div>
                </form>
            </div>
        </section>
    </section>
</template>

<script setup>
import { computed, nextTick, ref } from "vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { formato, nuevoId } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen, validarValor } from "../../core/validacion.js";
import { AuthModelo } from "../../models/auth.model.js";

const u = sesion.usuario;
const ids = {
    actual: nuevoId("clave-actual"),
    nueva: nuevoId("clave-nueva"),
    repetir: nuevoId("clave-repetir"),
    reglas: nuevoId("reglas"),
};

const abierto = ref(false);
const verClaves = ref(false);
const actual = ref("");
const nueva = ref("");
const repetir = ref("");
const formEl = ref(null);
const resumenEl = ref(null);
const refActual = ref(null);
const refAbrir = ref(null);

// La ultima regla (que no contenga el correo) tambien se comprueba al enviar
const REGLAS = [
    { prueba: (v) => v.length >= 10 && v.length <= 64, texto: "De 10 a 64 caracteres" },
    { prueba: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v), texto: "Mayúsculas y minúsculas" },
    { prueba: (v) => /\d/.test(v), texto: "Al menos un número" },
    { prueba: (v) => v !== "" && !/\s/.test(v), texto: "Sin espacios" },
    {
        prueba: (v) => {
            const local = u.correo.split("@")[0].toLowerCase();
            return v !== "" && (local.length < 4 || !v.toLowerCase().includes(local));
        },
        texto: "Que no contenga tu correo",
    },
];
const reglasEstado = computed(() => REGLAS.map((r) => ({ texto: r.texto, ok: r.prueba(nueva.value) })));

async function plegar(mostrar) {
    abierto.value = mostrar;
    if (mostrar) {
        await nextTick();
        refActual.value?.focus();
        return;
    }
    actual.value = "";
    nueva.value = "";
    repetir.value = "";
    verClaves.value = false;
    mostrarResumen(resumenEl.value, []);
    refAbrir.value?.focus();
}

async function enviar() {
    const control = (n) => formEl.value.elements.namedItem(n);
    const errores = [];
    const m1 = validarValor(actual.value, { etiqueta: "Clave actual", requerido: true });
    let m2 = validarValor(nueva.value, { etiqueta: "Clave nueva", requerido: true, patron: "clave" });
    if (!m2 && nueva.value === actual.value) m2 = "La clave nueva debe ser distinta de la actual.";
    if (!m2 && !REGLAS[4].prueba(nueva.value)) m2 = "La clave no debe contener tu correo.";
    const m3 = repetir.value !== nueva.value ? "Las claves nuevas no coinciden." : null;
    for (const [nombre, mensaje] of [["claveActual", m1], ["claveNueva", m2], ["repetir", m3]]) {
        const c = control(nombre);
        marcarCampo(c, mensaje);
        if (mensaje) errores.push({ control: c, mensaje });
    }
    if (errores.length) return mostrarResumen(resumenEl.value, errores);
    mostrarResumen(resumenEl.value, []);

    try {
        await AuthModelo.cambiarClave(actual.value, nueva.value);
        sesion.cerrar({ motivo: "Tu clave se cambió y se cerró la sesión en todos tus equipos. Ingresa con la clave nueva." });
    } catch (e) {
        // 429: el servidor ya bloqueo el cambio por intentos fallidos
        if (e.status === 429) {
            sesion.cerrar({ motivo: e.message });
            return;
        }
        aplicarErroresApi(formEl.value, resumenEl.value, e);
    }
}
</script>
