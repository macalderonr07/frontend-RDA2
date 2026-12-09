<!--
  Zona del usuario en la cabecera: su nombre abre un menu con sus roles, Mi
  cuenta, la tienda y cerrar sesion. El despliegue lo maneja el dropdown de
  Bootstrap (data-bs-toggle), que ya cierra con Esc y devuelve el foco.
-->
<template>
    <div class="dropdown">
        <button
            type="button"
            class="btn btn-outline-light btn-sm dropdown-toggle"
            id="menuCuenta"
            aria-expanded="false"
            data-bs-toggle="dropdown"
        >
            <!-- el nombre solo no dice que esto abre un menu -->
            <span class="visually-hidden">Menú de la cuenta de </span>{{ usuario.nombre }}
        </button>
        <ul class="dropdown-menu dropdown-menu-end" aria-labelledby="menuCuenta">
            <li><span class="dropdown-item-text small text-body-secondary">{{ roles }}</span></li>
            <li><a class="dropdown-item" href="#/mi-cuenta">Mi cuenta y seguridad</a></li>
            <li><a class="dropdown-item" :href="urlTienda()">Ver la tienda en línea</a></li>
            <li><hr class="dropdown-divider" /></li>
            <li><button type="button" class="dropdown-item" @click="$emit('salir')">Cerrar sesión</button></li>
        </ul>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { urlTienda } from "../layout.js";

const props = defineProps({ usuario: { type: Object, required: true } });
defineEmits(["salir"]);

const roles = computed(() => props.usuario.roles.map((r) => r.nombre).join(", "));
</script>
