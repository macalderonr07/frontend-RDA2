<!--
  Roles y permisos, EDITABLES: crear un rol, cambiar su nombre y sus permisos, o
  eliminarlo si nadie lo tiene. El codigo del rol lo genera la base a partir del
  nombre. Dos protecciones: el rol tecnico de la base (SISTEMA) no se toca, y
  ADMIN conserva siempre el permiso de gestionar usuarios —si no, nadie podria
  volver a dar permisos a nadie—.

  Esto es solo la pantalla: la base vuelve a exigir el permiso en CADA
  operacion, asi que desmarcar una casilla aqui no es la unica defensa.
-->
<template>
    <Cargando v-if="cargando" texto="Cargando roles…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Roles y permisos" />
        <Alerta tipo="danger" :mensaje="error" />
    </template>

    <section v-else aria-labelledby="tituloVista">
        <EncabezadoVista
            titulo="Roles y permisos"
            descripcion="Lo que puede hacer cada rol. La base vuelve a exigir el permiso en cada operación."
        >
            <template v-if="puedeEditar" #acciones>
                <button type="button" class="btn btn-primary" @click="acciones.editar(null, todos)">Nuevo rol</button>
            </template>
        </EncabezadoVista>

        <div class="zona-alertas">
            <Alerta v-if="aviso" :tipo="aviso.tipo" :mensaje="aviso.mensaje" :titulo="aviso.titulo" />
        </div>

        <div class="grilla-form">
            <section v-for="r in lista" :key="r.codigo" class="card mb-3" :aria-labelledby="`rol-${r.codigo}`">
                <div class="card-body">
                    <h2 class="h5" :id="`rol-${r.codigo}`">
                        {{ r.nombre }} <span class="small text-body-secondary">({{ r.codigo }})</span>
                    </h2>
                    <ul class="mb-2">
                        <li v-for="p in r.permisos" :key="p.codigo">{{ p.descripcion }}</li>
                    </ul>
                    <p v-if="r.protegido" class="small text-body-secondary mb-0">Rol técnico de la base: no se modifica.</p>
                    <div v-else-if="puedeEditar" class="d-flex flex-wrap gap-2">
                        <!-- El nombre accesible CONTIENE el texto visible (WCAG 2.5.3):
                             quien usa control por voz dice «pulsa Editar permisos» y tiene
                             que coincidir. Con «Editar el rol X» no coincidía. -->
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-primary"
                            :aria-label="`Editar permisos del rol ${r.nombre}`"
                            @click="acciones.editar(r, todos)"
                        >Editar permisos</button>
                        <button
                            v-if="r.codigo !== 'ADMIN'"
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            :aria-label="`Eliminar el rol ${r.nombre}`"
                            @click="acciones.eliminar(r)"
                        >Eliminar</button>
                    </div>
                </div>
            </section>
        </div>
    </section>
</template>

<script setup>
import { onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { usarAviso } from "../aviso.js";
import { sesion } from "../../core/sesion.js";
import { SeguridadModelo } from "../../models/negocio.model.js";
import { usarAccionesRol } from "../seguridad-acciones.js";

const puedeEditar = sesion.puede("USUARIO_GESTIONAR");

const cargando = ref(true);
const error = ref(null);
const lista = ref([]);
const todos = ref([]);
const { aviso, avisar } = usarAviso();


async function cargar(mensaje) {
    try {
        const [roles, permisos] = await Promise.all([
            SeguridadModelo.roles(),
            puedeEditar ? SeguridadModelo.permisos() : Promise.resolve([]),
        ]);
        lista.value = roles;
        todos.value = permisos;
    } catch (e) {
        error.value = e?.message ?? String(e);
        return;
    }
    if (mensaje) avisar.exito(mensaje);
}

const acciones = usarAccionesRol({ recargar: cargar, avisar });

onMounted(async () => {
    await cargar();
    cargando.value = false;
});
</script>
