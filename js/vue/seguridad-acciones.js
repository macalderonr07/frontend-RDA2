// js/vue/seguridad-acciones.js
// Acciones de usuarios y roles: crear y editar un usuario, restablecer su
// clave, y crear, editar o eliminar un rol con sus permisos.
//
// Siguen siendo dialogos imperativos porque los dos hacen cosas que el
// formulario generico no cubre: el de usuario pide al servidor el correo
// estandar mientras se escribe el nombre, y el de rol agrupa las casillas de
// permisos por area y deja una deshabilitada-y-marcada (ADMIN no puede perder
// USUARIO_GESTIONAR). Se convierten en la ultima etapa.
import { el, nuevoId } from "../core/dom.js";
import { sesion } from "../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen, validarValor } from "../core/validacion.js";
import { SeguridadModelo } from "../models/negocio.model.js";
import { campo, confirmar, dialogo, notaObligatorios, resumenErrores } from "../views/componentes.js";
import { cedulaValida } from "../views/formulario.js";

/** Casillas de roles dentro de un fieldset con leyenda (grupo accesible). */
function casillasRoles(roles, marcados = []) {
    const idError = nuevoId("roles-error");
    const fieldset = el("fieldset", { class: "mb-3", "aria-describedby": idError },
        el("legend", { class: "form-label fs-6" }, "Roles", el("span", { class: "text-danger", "aria-hidden": "true" }, " *")),
        roles.map((r) => {
            const id = nuevoId("rol");
            return el("div", { class: "form-check" },
                el("input", { type: "checkbox", class: "form-check-input", id, name: "roles", value: r.codigo, checked: marcados.includes(r.codigo) }),
                el("label", { class: "form-check-label", for: id }, `${r.nombre} `, el("span", { class: "small text-body-secondary" }, `(${r.permisos.length} permisos)`)));
        }),
        el("div", { id: idError, class: "invalid-feedback d-block", "aria-live": "polite" }));
    return { fieldset, idError, leer: () => [...fieldset.querySelectorAll("input:checked")].map((x) => x.value) };
}

/** Area de un permiso, por su prefijo: VENTA_REGISTRAR -> Ventas. */
const AREAS = {
    CATALOGO: "Catálogo", PRECIO: "Precios", INV: "Inventario", COMPRA: "Compras", VENTA: "Ventas",
    PAGO: "Cobros", PEDIDO: "Despacho", CREDITO: "Crédito", USUARIO: "Usuarios", AUDITORIA: "Auditoría", SRI: "SRI",
};
export const areaDe = (codigo) => AREAS[codigo.split("_")[0]] ?? "Otros";

/**
 * roles(): los roles disponibles. Es una funcion y no una lista porque la
 *   pantalla arma las acciones antes de que lleguen del servidor.
 * recargar(mensaje): vuelve a pedir la lista y muestra el resultado
 */
export function usarAccionesUsuario({ roles, recargar }) {
    return {
        /** u = null para crear. */
        editar(u) {
            const resumen = resumenErrores();
            const grupo = casillasRoles(roles(), u?.roles.map((r) => r.codigo) ?? []);
            const esYo = u?.idUsuario === sesion.usuario.idUsuario;
            const campos = u
                ? [campo({
                      nombre: "activo", etiqueta: "Activo (puede ingresar)", tipo: "booleano", valor: u.activo ? 1 : 0,
                      deshabilitado: esYo,
                      ayuda: esYo ? "No puedes desactivar tu propio usuario." : null,
                  })]
                : [
                      // el usuario NO se escribe: sigue el estandar (2 letras del nombre + primer apellido)
                      el("div", { class: "grilla-form" },
                          campo({ nombre: "nombres", etiqueta: "Nombres", requerido: true, max: 100 }),
                          campo({ nombre: "apellidos", etiqueta: "Apellidos", requerido: true, max: 100 }),
                          campo({ nombre: "idTipoIdentificacion", etiqueta: "Tipo de identificación", tipo: "opciones", requerido: true, opciones: [{ valor: "05", etiqueta: "Cédula" }, { valor: "06", etiqueta: "Pasaporte" }], valor: "05" }),
                          campo({ nombre: "identificacion", etiqueta: "Identificación", requerido: true, max: 20 }),
                          campo({ nombre: "fechaIngreso", etiqueta: "Fecha de ingreso", tipo: "fecha" })),
                      campo({
                          nombre: "usuarioGenerado", etiqueta: "Usuario (correo)", lectura: true,
                          valor: "Se forma con el nombre y el apellido",
                          ayuda: "Estándar: dos primeras letras del nombre + primer apellido (ej. José Pérez → joperez@comercialelite.ec).",
                      }),
                      campo({ nombre: "clave", etiqueta: "Clave inicial", requerido: true, ayuda: "10+ caracteres con mayúscula, minúscula y número. Compártela por un canal seguro." }),
                  ];

            let d;
            const form = el("form", { novalidate: true }, resumen, notaObligatorios(), campos, grupo.fieldset,
                el("div", { class: "d-flex gap-2" },
                    el("button", { type: "submit", class: "btn btn-primary" }, u ? "Guardar" : "Crear usuario"),
                    el("button", { type: "button", class: "btn btn-outline-secondary", onclick: () => d.cerrar() }, "Cancelar")));

            // vista previa del usuario estandar mientras se escribe el nombre:
            // el correo lo forma el SERVIDOR (y resuelve los homonimos), asi que
            // se le pregunta en vez de adivinarlo aqui
            if (!u) {
                const previa = async () => {
                    const n = form.elements.namedItem("nombres").value.trim();
                    const a = form.elements.namedItem("apellidos").value.trim();
                    const destino = form.elements.namedItem("usuarioGenerado");
                    if (!n || !a) return;
                    try {
                        destino.value = (await SeguridadModelo.correoSugerido(n, a)).correo ?? "Escribe nombre y apellido con letras";
                    } catch {
                        /* la vista previa es solo ayuda */
                    }
                };
                form.elements.namedItem("nombres").addEventListener("change", previa);
                form.elements.namedItem("apellidos").addEventListener("change", previa);
            }

            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const errores = [];
                if (!u) {
                    const tipoId = form.elements.namedItem("idTipoIdentificacion").value;
                    const reglas = [
                        ["nombres", { etiqueta: "Nombres", requerido: true, patron: "nombrePersona" }],
                        ["apellidos", { etiqueta: "Apellidos", requerido: true, patron: "nombrePersona" }],
                        ["identificacion", {
                            etiqueta: "Identificación", requerido: true,
                            validar: (v) =>
                                tipoId === "05" && !cedulaValida(v)
                                    ? "La cédula no es válida (revisa el dígito verificador)."
                                    : tipoId === "06" && !/^[A-Z0-9]{5,20}$/i.test(v)
                                      ? "Pasaporte: 5 a 20 letras o dígitos."
                                      : null,
                        }],
                        ["clave", { etiqueta: "Clave", requerido: true, patron: "clave" }],
                    ];
                    for (const [n, regla] of reglas) {
                        const c = form.elements.namedItem(n);
                        const m = validarValor(c.value, regla, form);
                        marcarCampo(c, m);
                        if (m) errores.push({ control: c, mensaje: m });
                    }
                }
                const elegidos = grupo.leer();
                document.getElementById(grupo.idError).textContent = elegidos.length ? "" : "Elige al menos un rol.";
                if (!elegidos.length) errores.push({ control: grupo.fieldset.querySelector("input"), mensaje: "Elige al menos un rol." });
                if (errores.length) return mostrarResumen(resumen, errores);

                try {
                    if (u) {
                        const activo = form.elements.namedItem("activo");
                        await SeguridadModelo.actualizar(u.idUsuario, {
                            roles: elegidos,
                            ...(activo.disabled ? {} : { activo: activo.checked ? 1 : 0 }),
                        });
                        d.cerrar();
                        await recargar(`Usuario ${u.correo} actualizado.`);
                        return;
                    }
                    const v = (n) => form.elements.namedItem(n).value.trim();
                    const creado = await SeguridadModelo.crear({
                        nombres: v("nombres"),
                        apellidos: v("apellidos"),
                        idTipoIdentificacion: v("idTipoIdentificacion"),
                        identificacion: v("identificacion").toUpperCase(),
                        ...(v("fechaIngreso") ? { fechaIngreso: v("fechaIngreso") } : {}),
                        clave: form.elements.namedItem("clave").value,
                        roles: elegidos,
                    });
                    d.cerrar();
                    await recargar(`Usuario ${creado.correo} creado con su ficha de empleado.`);
                } catch (error) {
                    aplicarErroresApi(form, resumen, error);
                }
            });

            d = dialogo({ titulo: u ? `Editar ${u.correo}` : "Nuevo usuario", contenido: form, grande: !u });
            d.abrir();
        },

        restablecer(u) {
            const resumen = resumenErrores();
            let d;
            const form = el("form", { novalidate: true }, resumen,
                campo({ nombre: "clave", etiqueta: "Clave nueva", requerido: true, ayuda: "10+ caracteres con mayúscula, minúscula y número." }),
                el("div", { class: "d-flex gap-2" },
                    el("button", { type: "submit", class: "btn btn-primary" }, "Restablecer"),
                    el("button", { type: "button", class: "btn btn-outline-secondary", onclick: () => d.cerrar() }, "Cancelar")));
            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const c = form.elements.namedItem("clave");
                const m = validarValor(c.value, { etiqueta: "Clave", requerido: true, patron: "clave" });
                marcarCampo(c, m);
                if (m) return mostrarResumen(resumen, [{ control: c, mensaje: m }]);
                try {
                    await SeguridadModelo.restablecerClave(u.idUsuario, c.value);
                    d.cerrar();
                    await recargar(`Clave de ${u.correo} restablecida.`);
                } catch (error) {
                    aplicarErroresApi(form, resumen, error);
                }
            });
            d = dialogo({ titulo: `Restablecer la clave de ${u.correo}`, contenido: form });
            d.abrir();
        },
    };
}

/**
 * todos: todos los permisos que existen
 * recargar(mensaje), avisar: { error(e) }
 */
export function usarAccionesRol({ recargar, avisar }) {
    return {
        /** r = null para crear. */
        editar(r, todos) {
            const resumen = resumenErrores();
            const marcados = new Set(r?.permisos.map((p) => p.codigo) ?? []);

            // las casillas se agrupan por area: 30 permisos sueltos no se leen
            const grupos = new Map();
            for (const p of todos) {
                const a = areaDe(p.codigo);
                if (!grupos.has(a)) grupos.set(a, []);
                grupos.get(a).push(p);
            }

            const idError = nuevoId("permisos-error");
            const fieldset = el("fieldset", { class: "mb-3", "aria-describedby": idError },
                el("legend", { class: "form-label fs-6 fw-semibold" }, "Permisos", el("span", { class: "text-danger", "aria-hidden": "true" }, " *")),
                [...grupos].map(([a, ps]) => el("div", { class: "mb-2" },
                    el("p", { class: "small fw-semibold text-body-secondary mb-1" }, a),
                    ps.map((p) => {
                        const id = nuevoId("perm");
                        // ADMIN no puede quedarse sin poder administrar usuarios:
                        // la casilla queda marcada y deshabilitada, y lo dice
                        const bloqueado = r?.codigo === "ADMIN" && p.codigo === "USUARIO_GESTIONAR";
                        return el("div", { class: "form-check" },
                            el("input", { type: "checkbox", class: "form-check-input", id, name: "permisos", value: p.codigo, checked: marcados.has(p.codigo), disabled: bloqueado }),
                            el("label", { class: "form-check-label", for: id }, p.descripcion, bloqueado ? " (obligatorio para ADMIN)" : ""));
                    }))),
                el("div", { id: idError, class: "invalid-feedback d-block", "aria-live": "polite" }));

            let d;
            const form = el("form", { novalidate: true }, resumen, notaObligatorios(),
                campo({
                    nombre: "nombre", etiqueta: "Nombre del rol", requerido: true, max: 60, valor: r?.nombre ?? "",
                    ayuda: r ? `Código: ${r.codigo}` : "El código se genera solo a partir del nombre.",
                }),
                fieldset,
                el("div", { class: "d-flex gap-2" },
                    el("button", { type: "submit", class: "btn btn-primary" }, r ? "Guardar" : "Crear rol"),
                    el("button", { type: "button", class: "btn btn-outline-secondary", onclick: () => d.cerrar() }, "Cancelar")));

            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const errores = [];
                const nombre = form.elements.namedItem("nombre");
                const m = validarValor(nombre.value, { etiqueta: "Nombre del rol", requerido: true, patron: "nombre", max: 60 });
                marcarCampo(nombre, m);
                if (m) errores.push({ control: nombre, mensaje: m });
                const elegidos = [...form.querySelectorAll("input[name=permisos]")].filter((x) => x.checked).map((x) => x.value);
                document.getElementById(idError).textContent = elegidos.length ? "" : "Marca al menos un permiso.";
                if (!elegidos.length) errores.push({ control: fieldset.querySelector("input"), mensaje: "Marca al menos un permiso." });
                if (errores.length) return mostrarResumen(resumen, errores);
                try {
                    if (r) await SeguridadModelo.actualizarRol(r.codigo, { nombre: nombre.value.trim(), permisos: elegidos });
                    else await SeguridadModelo.crearRol({ nombre: nombre.value.trim(), permisos: elegidos });
                    d.cerrar();
                    await recargar(
                        r
                            ? `Rol ${r.nombre} actualizado. Los usuarios con este rol tienen los permisos nuevos desde su próxima acción.`
                            : "Rol creado."
                    );
                } catch (error) {
                    aplicarErroresApi(form, resumen, error);
                }
            });

            d = dialogo({ titulo: r ? `Permisos del rol ${r.nombre}` : "Nuevo rol", contenido: form, grande: true });
            d.abrir();
        },

        async eliminar(r) {
            if (!(await confirmar({
                titulo: "Eliminar rol",
                mensaje: `¿Eliminar el rol «${r.nombre}»? Solo se puede si ningún usuario lo tiene.`,
                textoConfirmar: "Eliminar",
                peligro: true,
            }))) return;
            try {
                await SeguridadModelo.eliminarRol(r.codigo);
                await recargar(`Rol ${r.nombre} eliminado.`);
            } catch (e) {
                avisar.error(e);
            }
        },
    };
}
