<!-- Quien vende este producto. Debe tener al menos uno. -->
<template>
    <section class="mb-4" aria-labelledby="tituloProveedores">
        <h2 class="h5" id="tituloProveedores">Proveedores</h2>
        <p class="text-body-secondary">
            Quién vende este producto. Debe tener al menos uno; en la orden de compra aparece primero con ellos.
        </p>
        <Tabla titulo="Proveedores del producto" :columnas="columnas" :filas="proveedores" vacio="Este producto no tiene proveedores.">
            <template #celda-nombre="{ fila }">
                {{ fila.nombre }}
                <template v-if="!fila.activo"> <Insignia texto="Inactivo" tono="secondary" /></template>
            </template>
            <template v-if="puede.catalogo" #acciones="{ fila }">
                <button
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    :aria-label="`Quitar a ${fila.nombre}`"
                    @click="acciones.quitarProveedor(fila)"
                >Quitar</button>
            </template>
        </Tabla>
        <button v-if="puede.catalogo" type="button" class="btn btn-sm btn-outline-primary" @click="acciones.agregarProveedor">
            Agregar proveedor
        </button>
    </section>
</template>

<script setup>
import { computed } from "vue";
import Insignia from "../../componentes/Insignia.vue";
import Tabla from "../../componentes/Tabla.vue";

const props = defineProps({
    producto: { type: Object, required: true },
    puede: { type: Object, required: true },
    acciones: { type: Object, required: true },
});

const proveedores = computed(() => props.producto.proveedores ?? []);
const columnas = [
    { titulo: "Proveedor", clave: "nombre", valor: (pv) => pv.nombre },
    { titulo: "Código del proveedor", valor: (pv) => pv.codigoProveedor ?? "—" },
];
</script>
