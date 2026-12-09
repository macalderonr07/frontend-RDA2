// js/app.js — punto de entrada: sesion, menu por permisos, tema y rutas.
// Arquitectura MVC del frontend:
//   models/      -> hablan JSON con la API (fetch)
//   views/       -> construyen el DOM accesible (sin innerHTML con datos)
//   controllers/ -> orquestan: piden al modelo, pintan la vista, manejan errores
//   core/        -> router por hash, cliente API, sesion, validacion, utilidades
import { anunciar, el, montar } from "./core/dom.js";
import { antes, iniciarRouter, navegar, noEncontrada, resolver, ruta, rutaActual } from "./core/router.js";
import { sesion } from "./core/sesion.js";
import { cargarPatrones, patron } from "./core/validacion.js";
import Cobros from "./vue/pantallas/Cobros.vue";
import Combos from "./vue/pantallas/Combos.vue";
import Compra from "./vue/pantallas/Compra.vue";
import CompraNueva from "./vue/pantallas/CompraNueva.vue";
import Compras from "./vue/pantallas/Compras.vue";
import Comprobantes from "./vue/pantallas/Comprobantes.vue";
import Cotizacion from "./vue/pantallas/Cotizacion.vue";
import Cotizaciones from "./vue/pantallas/Cotizaciones.vue";
import Inventario from "./vue/pantallas/Inventario.vue";
import MiCuenta from "./vue/pantallas/MiCuenta.vue";
import InventarioProducto from "./vue/pantallas/InventarioProducto.vue";
import InventarioVariante from "./vue/pantallas/InventarioVariante.vue";
import Ofertas from "./vue/pantallas/Ofertas.vue";
import Pedido from "./vue/pantallas/Pedido.vue";
import Producto from "./vue/pantallas/Producto.vue";
import ProductoNuevo from "./vue/pantallas/ProductoNuevo.vue";
import Productos from "./vue/pantallas/Productos.vue";
import RecursoFormulario from "./vue/pantallas/RecursoFormulario.vue";
import Roles from "./vue/pantallas/Roles.vue";
import Usuarios from "./vue/pantallas/Usuarios.vue";
import VentaNueva from "./vue/pantallas/VentaNueva.vue";
import Ventas from "./vue/pantallas/Ventas.vue";
import Reporte from "./vue/pantallas/Reporte.vue";
import Reportes from "./vue/pantallas/Reportes.vue";
import ReportesCategoria from "./vue/pantallas/ReportesCategoria.vue";
import RecursoLista from "./vue/pantallas/RecursoLista.vue";
import { fijarMeta } from "./vue/recursos.js";
import Tablero from "./vue/pantallas/Tablero.vue";
import MenuLateral from "./vue/componentes/MenuLateral.vue";
import MenuUsuario from "./vue/componentes/MenuUsuario.vue";
import Login from "./vue/pantallas/Login.vue";
import NoEncontrada from "./vue/pantallas/NoEncontrada.vue";
import { desmontarVue, montarAparte, montarVue } from "./vue/montar.js";
import { AuthModelo } from "./models/auth.model.js";
// rutaVista: el ref que lee el menu lateral (el router ya exporta una
// funcion rutaActual(), de ahi el otro nombre)
import { rutaActual as rutaVista } from "./vue/layout.js";

const app = document.getElementById("app");
const contenido = document.getElementById("contenido");
const menu = document.getElementById("menu");
const contenidoMenu = document.getElementById("contenidoMenu");
const botonMenu = document.getElementById("botonMenu");
const zonaUsuario = document.getElementById("zonaUsuario");

// ---------------------------------------------------------------- Tema claro/oscuro
const botonTema = document.getElementById("botonTema");
function pintarTema() {
    const oscuro = document.documentElement.getAttribute("data-bs-theme") === "dark";
    botonTema.setAttribute("aria-pressed", String(oscuro));
    botonTema.textContent = oscuro ? "Tema claro" : "Tema oscuro";
}
botonTema.addEventListener("click", () => {
    const oscuro = document.documentElement.getAttribute("data-bs-theme") !== "dark";
    document.documentElement.setAttribute("data-bs-theme", oscuro ? "dark" : "light");
    try {
        window.localStorage.setItem("ce_admin_tema", oscuro ? "dark" : "light");
    } catch {
        /* sin almacenamiento: dura la visita */
    }
    pintarTema();
    anunciar(oscuro ? "Tema oscuro activado" : "Tema claro activado");
});
pintarTema();

// ---------------------------------------------------------------- Menu por permisos
// Arquitectura de informacion del menu (IHC):
//  - Las secciones van en el orden de USO: lo diario arriba (vender, productos,
//    inventario, compras), lo ocasional abajo (reportes, personas, seguridad).
//  - Cada seccion empieza por su tarea principal (Nueva venta, Productos...).
//  - Las tablas auxiliares (teléfonos, direcciones, provincias, unidades...)
//    se juntan en "Configuración": se tocan poco y antes llenaban cada seccion
//    con opciones que competian con las tareas reales (ley de Hick).
function menuDelUsuario(meta) {
    const p = (...permisos) => sesion.puede(...permisos);
    const generico = (ruta) => {
        const r = meta.recursos.find((x) => x.ruta === ruta);
        return r ? [{ ruta: `/r/${r.ruta}`, texto: r.titulo }] : [];
    };
    const enMenuPropio = new Set(["clientes", "proveedores", "empleados", "marcas", "categorias", "atributos", "valores-atributo", "descuentos-volumen"]);
    const configuracion = meta.recursos.filter((r) => !enMenuPropio.has(r.ruta)).map((r) => ({ ruta: `/r/${r.ruta}`, texto: r.titulo }));
    return [
        { titulo: "General", fijo: true, enlaces: [{ ruta: "/", texto: "Inicio" }] },
        {
            titulo: "Ventas",
            enlaces: [
                ...(p("VENTA_REGISTRAR") ? [{ ruta: "/ventas/nueva", texto: "Nueva venta en tienda" }] : []),
                { ruta: "/ventas/cotizaciones", texto: "Cotizaciones" },
                { ruta: "/ventas", texto: "Pedidos" },
                { ruta: "/ventas/realizadas", texto: "Ventas" },
                { ruta: "/ventas/cobros", texto: "Cuentas por cobrar" },
                ...generico("clientes"),
            ],
        },
        {
            titulo: "Productos",
            enlaces: [
                { ruta: "/productos", texto: "Productos" },
                { ruta: "/ofertas", texto: "Ofertas" },
                { ruta: "/combos", texto: "Combos" },
                ...generico("descuentos-volumen"),
                ...generico("marcas"),
                ...generico("categorias"),
                ...generico("atributos"),
                ...generico("valores-atributo"),
            ],
        },
        { titulo: "Inventario", enlaces: [{ ruta: "/inventario", texto: "Inventario por producto" }] },
        {
            titulo: "Compras",
            enlaces: [
                { ruta: "/compras", texto: "Órdenes de compra" },
                { ruta: "/compras/comprobantes", texto: "Facturas de proveedores" },
                ...generico("proveedores"),
            ],
        },
        {
            titulo: "Reportes",
            enlaces: [
                { ruta: "/reportes", texto: "Tablero e indicadores" },
                ...["Ventas", "Clientes", "Inventario", "Compras", "Finanzas", "Seguridad"].map((c) => ({ ruta: `/reportes/categoria/${c}`, texto: `Reportes de ${c.toLowerCase()}` })),
            ],
        },
        { titulo: "Talento humano", enlaces: generico("empleados") },
        {
            titulo: "Seguridad",
            enlaces: [
                ...(p("USUARIO_GESTIONAR") ? [{ ruta: "/usuarios", texto: "Usuarios" }] : []),
                { ruta: "/roles", texto: "Roles y permisos" },
            ],
        },
        { titulo: "Configuración", enlaces: configuracion },
    ];
}

let desmontarMarco = [];

function mostrarMarco(meta) {
    app.classList.add("con-menu");
    menu.hidden = false;
    botonMenu.hidden = false;
    rutaVista.value = rutaActual(); // el menu abre la seccion de la pagina actual
    desmontarMarco.forEach((f) => f());
    desmontarMarco = [
        montarAparte(contenidoMenu, MenuLateral, { grupos: menuDelUsuario(meta) }),
        montarAparte(zonaUsuario, MenuUsuario, {
            usuario: sesion.usuario,
            onSalir: () => sesion.cerrar({ motivo: "Cerraste la sesión." }),
        }),
    ];
}

function ocultarMarco() {
    app.classList.remove("con-menu");
    menu.hidden = true;
    botonMenu.hidden = true;
    desmontarMarco.forEach((f) => f());
    desmontarMarco = [];
}

// En pantallas chicas el menu es un offcanvas: al elegir una seccion se cierra
contenidoMenu.addEventListener("click", (e) => {
    if (e.target.closest("a") && window.bootstrap) window.bootstrap.Offcanvas.getInstance(menu)?.hide();
});
window.addEventListener("admin:ruta", (e) => (rutaVista.value = e.detail));

// ---------------------------------------------------------------- Sesion
let listo = false;

async function cargarSesion() {
    const [perfil, meta] = await Promise.all([AuthModelo.perfil(), AuthModelo.meta()]);
    sesion.usuario = perfil;
    cargarPatrones(meta.patrones);
    fijarMeta(meta);
    mostrarMarco(meta);
    listo = true;
}

function mostrarIngreso() {
    ocultarMarco();
    listo = false;
    document.title = "Ingresar — Administración Comercial Elite";
    montarVue(Login, {
        motivo: sesion.motivoCierre,
        patronCorreo: patron("correo") ?? { regex: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/u, mensaje: "nombre@dominio.ec" },
        alIngresar: async (correo, clave) => {
            const { token, usuario } = await AuthModelo.ingresar(correo, clave);
            sesion.iniciar(token, usuario);
            sesion.motivoCierre = null;
            await cargarSesion();
            if (rutaActual() === "/ingresar") navegar("/");
            else await resolver();
        },
    });
    window.requestAnimationFrame(() => document.getElementById("tituloVista")?.focus());
}

window.addEventListener("admin:sesion-cerrada", () => {
    mostrarIngreso();
    anunciar(sesion.motivoCierre ?? "La sesión se cerró.", { urgente: true });
});

// Toda ruta exige sesion
antes(async () => {
    // Mientras conviven las dos formas: si la pantalla anterior era Vue hay que
    // desmontarla antes de que otra pinte con montar(), o Vue sigue creyendo
    // que sus nodos estan en el documento.
    desmontarVue();
    if (!sesion.token) {
        mostrarIngreso();
        return false;
    }
    if (!listo) {
        try {
            await cargarSesion();
        } catch {
            sesion.cerrar({ motivo: "Tu sesión ya no es válida. Vuelve a ingresar." });
            return false;
        }
    }
    return true;
});

// ---------------------------------------------------------------- Rutas
ruta("/", () => montarVue(Tablero));
ruta("/mi-cuenta", () => montarVue(MiCuenta));
ruta("/mi-clave", () => navegar("/mi-cuenta"));
ruta("/r/:recurso", ({ recurso, consulta }) => montarVue(RecursoLista, { ruta: recurso, consulta }));
ruta("/r/:recurso/:id", ({ recurso, id }) => montarVue(RecursoFormulario, { ruta: recurso, id }));
ruta("/productos", () => montarVue(Productos));
ruta("/productos/nuevo", () => montarVue(ProductoNuevo));
ruta("/productos/:id", ({ id }) => montarVue(Producto, { id }));
ruta("/ofertas", () => montarVue(Ofertas));
ruta("/combos", () => montarVue(Combos));
ruta("/inventario", ({ consulta }) => montarVue(Inventario, { consulta }));
ruta("/inventario/producto/:id", ({ id, consulta }) => montarVue(InventarioProducto, { id, consulta }));
ruta("/inventario/:idVariante", ({ idVariante }) => montarVue(InventarioVariante, { idVariante }));
ruta("/compras", () => montarVue(Compras));
ruta("/compras/nueva", () => montarVue(CompraNueva));
ruta("/compras/comprobantes", () => montarVue(Comprobantes));
ruta("/compras/:id", ({ id }) => montarVue(Compra, { id }));
ruta("/ventas", ({ consulta }) => montarVue(Ventas, { grupo: "pedidos", consulta }));
ruta("/ventas/nueva", () => montarVue(VentaNueva));
ruta("/ventas/cotizaciones", () => montarVue(Cotizaciones));
ruta("/ventas/cotizaciones/:id", ({ id }) => montarVue(Cotizacion, { id }));
ruta("/ventas/realizadas", ({ consulta }) => montarVue(Ventas, { grupo: "ventas", consulta }));
ruta("/ventas/cobros", () => montarVue(Cobros));
// antes de "/ventas/:id": si no, "/ventas/7/editar" no coincidiria con nada
ruta("/ventas/:id/editar", ({ id }) => montarVue(VentaNueva, { id }));
ruta("/ventas/:id", ({ id }) => montarVue(Pedido, { id }));
ruta("/usuarios", () => montarVue(Usuarios));
ruta("/roles", () => montarVue(Roles));
ruta("/reportes", ({ consulta }) => montarVue(Reportes, { consulta }));
ruta("/reportes/categoria/:categoria", ({ categoria, consulta }) => montarVue(ReportesCategoria, { categoria, consulta }));
ruta("/reportes/:nombre", ({ nombre, consulta }) => montarVue(Reporte, { nombre, consulta }));
noEncontrada(({ ruta: r }) => montarVue(NoEncontrada, { ruta: r }));

iniciarRouter();
