<!--
  Tabla de datos accesible y ordenable. Mismo DOM y mismo comportamiento que
  tabla() de views/componentes.js, que es lo que mide la suite:

   - <caption> oculto que explica que los encabezados ordenan;
   - la PRIMERA columna es <th scope="row">, para que un lector de pantalla
     diga de que fila habla al leer cada celda;
   - cada encabezado ordenable es un <button class="btn-orden"> y su <th> lleva
     aria-sort (none | ascending | descending);
   - el cambio de orden se anuncia en una region aria-live, porque reordenar
     filas no mueve el foco y si no nadie se enteraria;
   - el menu «Ordenar por» SOLO se muestra en pantallas chicas y solo si vale la
     pena (mas de 3 filas), porque ahi la tabla se desplaza y los encabezados no
     se ven. En escritorio lo esconde el CSS (.orden-movil);
   - la tabla vive en una region desplazable enfocable (tabindex="0"), para
     poder recorrerla con el teclado.

  Con `orden` ordena el SERVIDOR (ordenar solo la pagina visible engañaria);
  sin `orden`, la tabla tiene todas sus filas y se ordena en el navegador.
-->
<template>
    <p v-if="!filas.length" class="alert alert-light border" role="status">{{ vacio }}</p>

    <div v-else class="tabla-con-orden">
        <span class="visually-hidden" aria-live="polite">{{ anuncio }}</span>

        <div v-if="filas.length > 3 && ordenables.length" class="orden-movil align-items-center gap-2 mb-2">
            <label class="form-label mb-0 small fw-semibold" :for="idSelect">Ordenar por</label>
            <select :id="idSelect" class="form-select form-select-sm w-auto select-orden" :value="valorSelect" @change="desdeSelect($event.target.value)">
                <option value="">{{ servidor ? "Predeterminado" : "Como vienen" }}</option>
                <template v-for="{ c, i } in ordenables" :key="i">
                    <option v-for="dir in ['asc', 'desc']" :key="`${i}:${dir}`" :value="`${i}:${dir}`">
                        {{ c.titulo }}: {{ textoDireccion(c, dir) }}
                    </option>
                </template>
            </select>
        </div>

        <div class="table-responsive" tabindex="0" role="region" :aria-label="titulo">
            <table class="table table-hover align-middle tabla-admin">
                <caption class="visually-hidden">{{ titulo }}. Los encabezados con botón ordenan la tabla.</caption>
                <thead>
                    <tr>
                        <th
                            v-for="(c, i) in columnas"
                            :key="c.titulo"
                            scope="col"
                            :class="c.numerica ? 'text-end' : null"
                            :aria-sort="esOrdenable(i) ? (estado.i === i ? (estado.dir === 'asc' ? 'ascending' : 'descending') : 'none') : null"
                        >
                            <button v-if="esOrdenable(i)" type="button" class="btn-orden" :title="`Ordenar por ${c.titulo}`" @click="alternar(i)">
                                {{ c.titulo }}<span aria-hidden="true" class="flecha-orden">{{ flecha(i) }}</span>
                            </button>
                            <template v-else>{{ c.titulo }}</template>
                        </th>
                        <th v-if="$slots.acciones" scope="col" class="text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="(f, n) in ordenadas" :key="f.id ?? n" :class="claseFila ? claseFila(f) : null">
                        <template v-for="(c, i) in columnas" :key="c.titulo">
                            <!-- Celda rica (un enlace, una insignia, subtexto) con un slot por
                                 columna: <template #celda-codigo="{ fila }">. Sin slot se pinta
                                 el texto que devuelve valor(), que es el caso de la mayoria. -->
                            <th v-if="i === 0" scope="row" :class="['fw-normal', c.numerica ? 'text-end' : null]">
                                <slot :name="nombreSlot(c)" :fila="f">{{ c.valor(f) }}</slot>
                            </th>
                            <td v-else :class="c.numerica ? 'text-end' : null">
                                <slot :name="nombreSlot(c)" :fila="f">{{ c.valor(f) }}</slot>
                            </td>
                        </template>
                        <td v-if="$slots.acciones" class="text-end">
                            <div class="d-inline-flex flex-wrap gap-1 justify-content-end"><slot name="acciones" :fila="f" /></div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { nuevoId } from "../../core/dom.js";
import { claveOrden, comparar, textoDireccion } from "../../views/componentes.js";

const props = defineProps({
    titulo: { type: String, required: true },
    columnas: { type: Array, required: true },
    filas: { type: Array, required: true },
    vacio: { type: String, default: "No hay registros." },
    // { clave, dir, alCambiar(clave, dir) }: lo ordena el servidor
    orden: { type: Object, default: null },
    claseFila: { type: Function, default: null },
});

const idSelect = nuevoId("ordenar");
const servidor = computed(() => Boolean(props.orden));
const anuncio = ref("");

// Con el servidor solo se ordena por columnas que tienen clave (la que entiende la API)
const ordenables = computed(() =>
    props.columnas
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.ordenable !== false && (!servidor.value || c.clave))
);
const esOrdenable = (i) => ordenables.value.some((o) => o.i === i);

const estadoLocal = ref({ i: -1, dir: "asc" });
// Con `orden` manda el padre: aria-sort refleja el orden YA APLICADO, no el
// pedido. Si se adelantara, el encabezado diria "Z → A" con las filas todavia
// en "A → Z", y quien usa lector de pantalla no tiene otra forma de saber como
// esta ordenada la tabla que ese atributo.
const estado = computed(() =>
    servidor.value
        ? { i: props.columnas.findIndex((c) => c.clave === props.orden.clave), dir: props.orden.dir ?? "asc" }
        : estadoLocal.value
);

const valorSelect = computed(() => (estado.value.i >= 0 ? `${estado.value.i}:${estado.value.dir}` : ""));
const flecha = (i) => (estado.value.i === i ? (estado.value.dir === "asc" ? " ▲" : " ▼") : " ↕");

// Sin servidor se ordena acá: los vacíos siempre al final, y empate = orden original
const ordenadas = computed(() => {
    if (servidor.value || estado.value.i < 0) return props.filas;
    const c = props.columnas[estado.value.i];
    const signo = estado.value.dir === "asc" ? 1 : -1;
    return props.filas
        .map((f, n) => ({ f, n, k: claveOrden(c, f) }))
        .sort((a, b) => {
            const vaciaA = a.k === null || a.k === undefined || a.k === "";
            const vaciaB = b.k === null || b.k === undefined || b.k === "";
            if (vaciaA || vaciaB) return vaciaA === vaciaB ? a.n - b.n : vaciaA ? 1 : -1;
            return signo * comparar(a.k, b.k) || a.n - b.n;
        })
        .map((x) => x.f);
});

function ordenarPor(i, dir) {
    if (servidor.value) {
        props.orden.alCambiar(i >= 0 ? props.columnas[i].clave : null, dir);
        return;
    }
    estadoLocal.value = { i, dir };
    anuncio.value = i >= 0 ? `Ordenado por ${props.columnas[i].titulo}, ${textoDireccion(props.columnas[i], dir)}` : "Orden original";
}
const alternar = (i) => ordenarPor(i, estado.value.i === i && estado.value.dir === "asc" ? "desc" : "asc");
/** Nombre del slot de una columna: celda-<clave> (o celda-<titulo> si no tiene clave). */
const nombreSlot = (c) => "celda-" + (c.clave ?? c.titulo);
function desdeSelect(valor) {
    const [i, dir] = valor ? valor.split(":") : [-1, "asc"];
    ordenarPor(Number(i), dir);
}
</script>
