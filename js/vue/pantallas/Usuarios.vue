<!--
  Usuarios: quien entra a la administracion y con que rol. No se borran, se
  DESACTIVAN, porque la auditoria los referencia: borrar un usuario dejaria
  registros apuntando a nadie.
-->
<template>
    <section v-if="!puede" aria-labelledby="tituloVista">
        <EncabezadoVista titulo="Usuarios" />
        <Alerta tipo="warning" mensaje="No tienes permiso para administrar usuarios." />
    </section>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Usuarios"
            descripcion="Quién entra a la administración y con qué rol. Los usuarios no se borran: se desactivan (la auditoría los referencia)."
        >
            <template #acciones>
                <button type="button" class="btn btn-primary" @click="acciones.editar(null)">Nuevo usuario</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <form role="search" aria-label="Buscar usuarios" class="barra-lista" @submit.prevent="buscar">
            <div>
                <label class="form-label" :for="idQ">Buscar por correo</label>
                <input :id="idQ" v-model="q" name="q" type="search" class="form-control" />
            </div>
            <div><button type="submit" class="btn btn-outline-primary w-100">Buscar</button></div>
        </form>

        <Cargando v-if="cargando" texto="Cargando usuarios…" />
        <template v-else>
            <Tabla titulo="Usuarios" :columnas="columnas" :filas="filas" :orden="ordenServidor" vacio="No hay usuarios.">
                <template #celda-empleado="{ fila }">
                    <template v-if="fila.empleado">{{ fila.empleado }}</template>
                    <span v-else class="text-body-secondary">Sin ficha</span>
                </template>
                <template #celda-activo="{ fila }">
                    <Insignia v-if="fila.activo" texto="Activo" tono="success" />
                    <Insignia v-else texto="Inactivo" tono="secondary" />
                </template>
                <template #acciones="{ fila }">
                    <button type="button" class="btn btn-sm btn-outline-primary" :aria-label="`Editar ${fila.correo}`" @click="acciones.editar(fila)">
                        Editar
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm btn-outline-secondary"
                        :aria-label="`Restablecer la clave de ${fila.correo}`"
                        @click="acciones.restablecer(fila)"
                    >Clave</button>
                </template>
            </Tabla>
            <Paginacion :meta="metaPagina" @cambiar="irAPagina" />
        </template>
    </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import Insignia from "../componentes/Insignia.vue";
import Paginacion from "../componentes/Paginacion.vue";
import Tabla from "../componentes/Tabla.vue";
import { anunciar, formato, nuevoId } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { SeguridadModelo } from "../../models/negocio.model.js";
import { usarAccionesUsuario } from "../seguridad-acciones.js";

const puede = sesion.puede("USUARIO_GESTIONAR");
const idQ = nuevoId("q");

const cargando = ref(true);
const filas = ref([]);
const metaPagina = ref(null);
const aviso = ref(null);
const q = ref("");
const roles = ref([]);
const estado = { page: 1, q: "", orden: null, dir: "asc" };

const columnas = [
    { titulo: "Correo", clave: "correo", valor: (u) => u.correo },
    { titulo: "Empleado", clave: "empleado", valor: (u) => u.empleado ?? "Sin ficha" },
    { titulo: "Roles", clave: "roles", valor: (u) => u.roles.map((r) => r.nombre).join(", ") },
    { titulo: "Último acceso", clave: "ultimoAcceso", valor: (u) => formato.fechaHora(u.ultimoAcceso) },
    { titulo: "Estado", clave: "activo", valor: (u) => (u.activo ? "Activo" : "Inactivo") },
];

const ordenAplicado = ref({ clave: null, dir: "asc" });
const ordenServidor = computed(() => ({
    clave: ordenAplicado.value.clave,
    dir: ordenAplicado.value.dir,
    alCambiar: async (clave, dir) => {
        Object.assign(estado, { orden: clave, dir, page: 1 });
        await cargar();
        ordenAplicado.value = { clave, dir };
    },
}));

async function cargar(mensaje) {
    try {
        const { data, meta } = await SeguridadModelo.usuarios({
            page: estado.page,
            limit: 20,
            q: estado.q,
            ...(estado.orden ? { orden: estado.orden, dir: estado.dir ?? "asc" } : {}),
        });
        filas.value = data;
        metaPagina.value = meta;
    } catch (e) {
        aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo: "No se pudo completar la acción" };
    }
    if (mensaje) {
        aviso.value = { tipo: "success", mensaje, titulo: null };
        anunciar(mensaje);
    }
}

const acciones = usarAccionesUsuario({ roles: () => roles.value, recargar: cargar });

async function buscar() {
    Object.assign(estado, { q: q.value.trim(), page: 1 });
    await cargar();
}

async function irAPagina(n) {
    estado.page = n;
    await cargar();
}

onMounted(async () => {
    if (!puede) {
        cargando.value = false;
        return;
    }
    roles.value = await SeguridadModelo.roles();
    await cargar();
    cargando.value = false;
});
</script>
