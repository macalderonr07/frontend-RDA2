<!--
  Campo de formulario armado desde la descripcion que publica GET /meta.
  Reproduce el contrato de campo() en views/componentes.js, que es el que
  core/validacion.js y la suite esperan:

   - la etiqueta apunta al control con for/id, y el asterisco de obligatorio es
     aria-hidden (lo dice aria-required, no un simbolo);
   - aria-describedby enlaza la ayuda Y el hueco del error, asi el lector lee el
     mensaje sin que el usuario tenga que buscarlo;
   - el control lleva data-error con el id de ese hueco: es por ahi que
     marcarCampo() escribe el mensaje y pone aria-invalid;
   - el hueco del error es aria-live="polite": si aparece despues, se anuncia;
   - "automatico" (los codigos que genera la base) se muestra como readonly y
     NO disabled: un disabled no se puede enfocar ni leer con lector.
-->
<template>
    <div v-if="def.tipo === 'booleano'" class="form-check form-switch mb-3">
        <input
            :id="id"
            type="checkbox"
            class="form-check-input"
            role="switch"
            :name="def.nombre"
            :aria-describedby="describe"
            :data-error="idError"
            :checked="modelValue === true || modelValue === 1"
            :disabled="def.deshabilitado || null"
            @change="$emit('update:modelValue', $event.target.checked ? 1 : 0)"
        />
        <label class="form-check-label" :for="id">{{ def.etiqueta }}</label>
        <div v-if="def.ayuda" :id="idAyuda" class="form-text">{{ def.ayuda }}</div>
        <div :id="idError" class="invalid-feedback d-block" aria-live="polite"></div>
    </div>

    <div v-else class="mb-3">
        <label class="form-label" :for="id">
            {{ def.etiqueta }}<span v-if="def.requerido" class="text-danger" aria-hidden="true"> *</span>
        </label>

        <select
            v-if="esLista"
            :id="id"
            class="form-select"
            :name="def.nombre"
            :aria-describedby="describe"
            :aria-required="def.requerido ? 'true' : null"
            :required="def.requerido || null"
            :disabled="def.deshabilitado || null"
            :data-error="idError"
            :value="modelValue ?? ''"
            @change="$emit('update:modelValue', $event.target.value)"
        >
            <option value="">{{ def.requerido ? "Elige una opción…" : "(ninguna)" }}</option>
            <option v-for="o in def.opciones ?? []" :key="o.valor" :value="o.valor">{{ o.etiqueta }}</option>
        </select>

        <textarea
            v-else-if="def.tipo === 'textoLargo'"
            :id="id"
            class="form-control"
            rows="3"
            :name="def.nombre"
            :aria-describedby="describe"
            :aria-required="def.requerido ? 'true' : null"
            :required="def.requerido || null"
            :disabled="def.deshabilitado || null"
            :readonly="def.lectura || null"
            :maxlength="def.max ?? null"
            :data-error="idError"
            :value="modelValue ?? ''"
            @input="$emit('update:modelValue', $event.target.value)"
        ></textarea>

        <input
            v-else
            :id="id"
            :type="tipoHtml"
            class="form-control"
            :name="def.nombre"
            :aria-describedby="describe"
            :aria-required="def.requerido ? 'true' : null"
            :required="def.requerido || null"
            :disabled="def.deshabilitado || null"
            :readonly="def.lectura || null"
            :maxlength="conPaso ? null : def.max ?? null"
            :step="conPaso ? String(def.paso) : null"
            :min="conPaso ? String(def.minimo ?? 0) : null"
            :inputmode="numerico ? 'decimal' : def.tipo === 'telefono' ? 'tel' : null"
            :autocomplete="def.autocompletar ?? 'off'"
            :data-error="idError"
            :value="valorTexto"
            @input="$emit('update:modelValue', $event.target.value)"
        />

        <div v-if="def.ayuda" :id="idAyuda" class="form-text">{{ def.ayuda }}</div>
        <div :id="idError" class="invalid-feedback" aria-live="polite"></div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { nuevoId } from "../../core/dom.js";

const props = defineProps({
    def: { type: Object, required: true },
    modelValue: { type: [String, Number, Boolean, null], default: null },
});
defineEmits(["update:modelValue"]);

const TIPOS_HTML = { correo: "email", telefono: "tel", url: "url", fecha: "date", entero: "text", cantidad: "text", dinero: "text", porcentaje: "text" };
const NUMERICOS = ["entero", "cantidad", "dinero", "porcentaje"];

const id = nuevoId(`campo-${props.def.nombre}`);
const idAyuda = computed(() => (props.def.ayuda ? `${id}-ayuda` : null));
const idError = `${id}-error`;
const describe = computed(() => [idAyuda.value, idError].filter(Boolean).join(" "));

const esLista = computed(() => props.def.tipo === "seleccion" || props.def.tipo === "opciones");
const numerico = computed(() => NUMERICOS.includes(props.def.tipo));
// Con "paso" es un selector numerico que sube y baja segun como se maneja ese
// producto: 1 = enteros, 0.25 = cuartos.
const conPaso = computed(() => numerico.value && Number(props.def.paso) > 0);
const tipoHtml = computed(() => (conPaso.value ? "number" : TIPOS_HTML[props.def.tipo] ?? "text"));
const valorTexto = computed(() => {
    const v = props.modelValue;
    if (v === null || v === undefined) return "";
    return props.def.tipo === "fecha" ? String(v).slice(0, 10) : v;
});
</script>
