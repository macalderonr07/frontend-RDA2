<!--
  Tablero de inicio, primera pantalla en Vue. Mismo DOM que la version con el():
  los accesos rapidos son un <nav aria-label>, cada indicador un <article
  class="indicador"> dentro de .grilla-indicadores, y el enlace "Ver detalle"
  lleva el nombre del indicador en texto solo para lectores (si no, siete
  enlaces dirian lo mismo y no se distinguirian fuera de contexto).
-->
<template>
    <Cargando v-if="cargando" texto="Cargando el tablero…" />

    <template v-else-if="error">
        <EncabezadoVista titulo="Inicio" />
        <Alerta tipo="danger" titulo="No se pudo cargar el tablero" :mensaje="error" />
    </template>

    <template v-else>
        <EncabezadoVista
            :titulo="`Hola, ${sesion.usuario.nombre}`"
            descripcion="Lo que conviene atender hoy en Comercial Elite."
        />
        <nav aria-label="Accesos rápidos" class="accesos-rapidos">
            <a v-for="a in accesos" :key="a.href" :href="a.href" :class="`btn ${a.principal ? 'btn-primary' : 'btn-outline-primary'}`">
                {{ a.texto }}
            </a>
        </nav>
        <section aria-label="Indicadores">
            <div class="grilla-indicadores">
                <article v-for="i in indicadores" :key="i.titulo" :class="['indicador', { alerta: i.alertaSi }]">
                    <h2 class="h6 text-body-secondary mb-1">{{ i.titulo }}</h2>
                    <p class="valor mb-1">{{ i.valor }}</p>
                    <p v-if="i.detalle" class="small mb-2">{{ i.detalle }}</p>
                    <a v-if="i.href" :href="i.href" class="small">
                        Ver detalle<span class="visually-hidden">: {{ i.titulo }}</span>
                    </a>
                </article>
            </div>
        </section>
    </template>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import Alerta from "../componentes/Alerta.vue";
import Cargando from "../componentes/Cargando.vue";
import EncabezadoVista from "../componentes/EncabezadoVista.vue";
import { formato } from "../../core/dom.js";
import { sesion } from "../../core/sesion.js";
import { ReporteModelo } from "../../models/negocio.model.js";

const cargando = ref(true);
const error = ref(null);
const r = ref(null);

const puede = (...x) => sesion.puede(...x);

// Atajos a las tareas frecuentes; el menu sigue siendo el camino completo.
const accesos = computed(() =>
    [
        puede("VENTA_REGISTRAR") ? { href: "#/ventas/nueva", texto: "Nueva venta", principal: true } : null,
        puede("COMPRA_GESTIONAR") ? { href: "#/compras/nueva", texto: "Nueva orden de compra" } : null,
        puede("CATALOGO_GESTIONAR") && puede("PRECIO_GESTIONAR") ? { href: "#/productos/nuevo", texto: "Nuevo producto" } : null,
        { href: "#/inventario", texto: "Consultar inventario" },
    ].filter(Boolean)
);

const indicadores = computed(() => {
    const d = r.value;
    if (!d) return [];
    return [
        { titulo: "Pedidos pendientes de pago", valor: formato.numero(d.pedidos_pendientes), href: "#/ventas?estado=PEN", alertaSi: d.pedidos_pendientes > 0 },
        { titulo: "Pedidos por despachar o entregar", valor: formato.numero(d.pedidos_por_despachar), href: "#/ventas" },
        { titulo: "Variantes bajo el stock mínimo", valor: formato.numero(d.variantes_por_comprar), detalle: "Conviene reponerlas", href: "#/inventario?reponer=1", alertaSi: d.variantes_por_comprar > 0 },
        { titulo: "Órdenes de compra abiertas", valor: formato.numero(d.ordenes_abiertas), detalle: d.ordenes_atrasadas ? `${d.ordenes_atrasadas} atrasada(s)` : "Ninguna atrasada", href: "#/compras", alertaSi: d.ordenes_atrasadas > 0 },
        { titulo: "Vendido este mes", valor: formato.dinero(d.vendido_mes), href: "#/reportes" },
        { titulo: "Saldo por cobrar", valor: formato.dinero(d.por_cobrar), href: "#/reportes/cuentas-por-cobrar" },
        { titulo: "Productos publicados en la tienda", valor: formato.numero(d.productos_publicados), href: "#/productos" },
    ];
});

onMounted(async () => {
    try {
        r.value = await ReporteModelo.resumen();
    } catch (e) {
        error.value = e?.message ?? String(e);
    } finally {
        cargando.value = false;
    }
});
</script>
