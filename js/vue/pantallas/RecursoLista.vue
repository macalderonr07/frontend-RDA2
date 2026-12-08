<!--
  Lista del CRUD generico: sirve para los 23 recursos que publica GET /meta
  (provincias, marcas, proveedores, clientes...). Las columnas, los filtros y
  los permisos salen de esa descripcion, no estan escritos aca.

  El formulario de busqueda es un <form role="search"> y eso importa: el
  encabezado NO le roba el foco a quien esta escribiendo ahi (ver
  EncabezadoVista).
-->
<template>
    <section aria-labelledby="tituloVista">
        <template v-if="!recurso">
            <EncabezadoVista titulo="Sección no encontrada" />
            <Alerta tipo="warning" :mensaje="`No existe la sección “${ruta}”.`" />
        </template>

        <template v-else>
            <EncabezadoVista :titulo="recurso.titulo" :descripcion="recurso.ayuda">
                <template v-if="puedeEscribir" #acciones>
                    <button type="button" class="btn btn-primary" @click="navegar(`/r/${ruta}/nuevo`)">
                        Nuevo: {{ recurso.singular }}
                    </button>
                </template>
            </EncabezadoVista>

            <div class="zona-alertas">
                <Alerta v-if="exito" tipo="success" :mensaje="exito" />
                <Alerta v-if="error" tipo="danger" titulo="No se pudo completar la acción" :mensaje="error" />
            </div>

            <p v-if="recurso.soloLectura" class="alert alert-light border">Catálogo de solo lectura (códigos oficiales).</p>

            <form
                v-if="recurso.buscable || filtros.length"
                role="search"
                :aria-label="`Buscar ${recurso.titulo.toLowerCase()}`"
                class="barra-lista"
                @submit.prevent="buscar"
            >
                <div v-if="recurso.buscable">
                    <label class="form-label" :for="idBusqueda">Buscar</label>
                    <input :id="idBusqueda" v-model="q" type="search" name="q" class="form-control" autocomplete="off" />
                </div>
                <div v-for="f in filtros" :key="f.nombre">
                    <label class="form-label" :for="f.id">Filtrar por {{ f.etiqueta }}</label>
                    <select :id="f.id" v-model="valoresFiltro[f.nombre]" class="form-select">
                        <option value="">Todos</option>
                        <option v-for="o in f.opciones" :key="o.valor" :value="String(o.valor)">{{ o.etiqueta }}</option>
                    </select>
                </div>
                <div><button type="submit" class="btn btn-outline-primary w-100">Aplicar</button></div>
            </form>

            <Cargando v-if="cargando" :texto="`Cargando ${recurso.titulo.toLowerCase()}…`" />

            <template v-else>
                <Tabla
                    :titulo="`Lista de ${recurso.titulo.toLowerCase()}`"
                    :columnas="columnas"
                    :filas="filas"
                    :orden="ordenServidor"
                    :vacio="estado.q ? `No hay ${recurso.titulo.toLowerCase()} que coincidan con “${estado.q}”.` : `Todavía no hay ${recurso.titulo.toLowerCase()}.`"
                >
                    <template v-if="puedeEscribir" #acciones="{ fila }">
                        <button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Editar ${fila.etiqueta}`" @click="navegar(`/r/${ruta}/${encodeURIComponent(fila.id)}`)">
                            Editar
                        </button>
                        <button v-if="!recurso.sinEliminar" type="button" class="btn btn-sm btn-outline-danger" :aria-label="`Eliminar ${fila.etiqueta}`" @click="eliminar(fila)">
                            Eliminar
                        </button>
                    </template>
                </Tabla>
                <Paginacion :meta="metaPagina" @cambiar="irAPagina" />
            </template>
        </template>
    </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Paginacion from "../componentes/Paginacion.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, nuevoId } from "../../core/dom.js";
import { navegar } from "../../core/router.js";
import { sesion } from "../../core/sesion.js";
import { RecursoModelo } from "../../models/recurso.model.js";
import { confirmar } from "../../views/componentes.js";
import { valorCelda } from "../../views/recurso.view.js";
import { camposConOpciones, estadoDe, limpiarOpciones, recursoPorRuta } from "../recursos.js";

const props = defineProps({
    ruta: { type: String, required: true },
    consulta: { type: Object, default: null },
});

const recurso = recursoPorRuta(props.ruta);
const estado = estadoDe(props.ruta);
const puedeEscribir = computed(() => Boolean(recurso) && sesion.puede(recurso.permiso) && !recurso.soloLectura);

const idBusqueda = nuevoId("buscar");
const cargando = ref(true);
const exito = ref(null);
const error = ref(null);
const filas = ref([]);
const metaPagina = ref(null);
const campos = ref([]);
const q = ref(estado.q ?? "");
const valoresFiltro = reactive({});

// Claves foraneas: se muestran por el NOMBRE de lo que apuntan, no por su id
const etiquetas = computed(() =>
    Object.fromEntries(
        campos.value
            .filter((c) => c.tipo === "seleccion")
            .map((c) => [c.nombre, new Map((c.opciones ?? []).map((o) => [String(o.valor), o.etiqueta]))])
    )
);

const filtros = computed(() =>
    (recurso?.filtros ?? []).map((nombre) => {
        const c = campos.value.find((x) => x.nombre === nombre);
        return { nombre, id: `filtro-${props.ruta}-${nombre}`, etiqueta: (c?.etiqueta ?? nombre).toLowerCase(), opciones: c?.opciones ?? [] };
    })
);

// Las primeras seis columnas alcanzan para reconocer la fila; el resto esta en su ficha
const columnas = computed(() =>
    (recurso?.campos ?? []).slice(0, 6).map((c) => ({
        titulo: c.etiqueta,
        numerica: ["dinero", "cantidad", "porcentaje", "entero"].includes(c.tipo),
        valor: (f) => valorCelda({ ...c, opciones: campos.value.find((x) => x.nombre === c.nombre)?.opciones }, f, etiquetas.value),
        clave: c.nombre,
    }))
);

// El orden que se le muestra a la tabla es el APLICADO, no el pedido: se
// publica recien cuando llegaron las filas nuevas, para que el encabezado
// (aria-sort) nunca diga un orden que las filas todavia no tienen.
const ordenAplicado = ref({ clave: estado.orden ?? null, dir: estado.dir ?? "asc" });
const ordenServidor = computed(() => ({
    clave: ordenAplicado.value.clave,
    dir: ordenAplicado.value.dir,
    alCambiar: async (clave, dir) => {
        Object.assign(estado, { orden: clave, dir, page: 1 });
        await cargar();
        ordenAplicado.value = { clave, dir };
    },
}));

async function cargar() {
    error.value = null;
    try {
        const { data, meta } = await RecursoModelo.listar(props.ruta, {
            page: estado.page,
            limit: 20,
            q: estado.q,
            ...estado.filtros,
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        error.value = e?.message ?? String(e);
        filas.value = [];
        metaPagina.value = null;
    }
}

function buscar() {
    estado.q = q.value.trim();
    estado.filtros = Object.fromEntries(Object.entries(valoresFiltro).filter(([, v]) => v !== ""));
    estado.page = 1;
    cargar().then(() => anunciar(`${metaPagina.value?.totalItems ?? 0} resultados`));
}

function irAPagina(n) {
    estado.page = n;
    cargar().then(() => anunciar(`Página ${n}`));
}

async function eliminar(fila) {
    const ok = await confirmar({
        titulo: `Eliminar ${recurso.singular}`,
        mensaje: `¿Eliminar “${fila.etiqueta}”? Si está en uso por otros datos, la base no lo permitirá (puedes desactivarlo).`,
        textoConfirmar: "Eliminar",
    });
    if (!ok) return;
    try {
        await RecursoModelo.eliminar(props.ruta, fila.id);
        await cargar();
        exito.value = `Se eliminó “${fila.etiqueta}”.`;
        anunciar(exito.value);
    } catch (e) {
        error.value = e?.message ?? String(e);
    }
}

onMounted(async () => {
    if (!recurso) {
        cargando.value = false;
        return;
    }
    // Filtros que llegan en la URL (#/r/descuentos-volumen?idProducto=12):
    // son los enlaces entre secciones
    for (const nombre of recurso.filtros ?? []) {
        if (props.consulta?.has?.(nombre)) {
            estado.filtros = { ...estado.filtros, [nombre]: props.consulta.get(nombre) };
            estado.page = 1;
        }
    }
    limpiarOpciones();
    campos.value = await camposConOpciones(recurso);
    for (const f of recurso.filtros ?? []) valoresFiltro[f] = String(estado.filtros?.[f] ?? "");
    await cargar();
    cargando.value = false;
    // mensaje que dejo el formulario al guardar ("Se creó …")
    const mensaje = sessionStorage.getItem("ce_admin_mensaje");
    if (mensaje) {
        exito.value = mensaje;
        anunciar(mensaje);
        sessionStorage.removeItem("ce_admin_mensaje");
    }
});
</script>
