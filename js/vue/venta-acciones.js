// js/vue/venta-acciones.js
// Acciones de la ficha de un pedido: cobrar, facturar (al contado o a credito),
// avance de dinero y cambios de estado. Es el CONTROLADOR de esa pantalla.
//
// Los dialogos siguen siendo imperativos y es el caso donde mas se justifica:
// el de facturar reordena sus propias partes mientras esta abierto —la lista de
// "a nombre de" se vuelve a pintar cuando se crean datos nuevos, y el
// formulario de datos de facturacion es su PROPIO <form> (no se pueden anidar
// formularios)—. Se convierte en la ultima etapa.
import { anunciar, el, formato, montar, nuevoId } from "../core/dom.js";
import { sesion } from "../core/sesion.js";
import { aplicarErroresApi, marcarCampo, mostrarResumen } from "../core/validacion.js";
import { VentaModelo } from "../models/negocio.model.js";
import { RecursoModelo } from "../models/recurso.model.js";
import { alerta, campo, confirmar, dialogo, resumenErrores } from "../views/componentes.js";
import { formulario } from "../views/formulario.js";
import { formularioFacturacion, usarSectores } from "../views/venta.view.js";
import { ESTADOS } from "./ventas.js";

function dialogoFormulario({ titulo, campos, valores, textoEnviar, alEnviar, ayuda = null, extra = null }) {
    let d;
    const { form } = formulario({
        campos,
        valores,
        textoEnviar,
        alCancelar: () => d.cerrar(),
        alEnviar: async (datos) => {
            await alEnviar(datos);
            d.cerrar();
        },
    });
    d = dialogo({ titulo, contenido: [ayuda ? el("p", { class: "text-body-secondary" }, ayuda) : null, extra, form], grande: Boolean(extra) });
    d.abrir();
}

/**
 * Deudas del cliente, como dato ADICIONAL al cobrar: cuanto debe (creditos y
 * avances), lo vencido, y cada cuenta desplegable con su detalle.
 */
function panelDeudas(deu, cliente) {
    if (!deu || !(deu.resumen.deuda_total > 0)) return null;
    const r = deu.resumen;
    return el("section", { class: "alert alert-warning", "aria-labelledby": "tituloDeudas" },
        el("h3", { class: "h6", id: "tituloDeudas" }, `${cliente} tiene deudas: ${formato.dinero(r.deuda_total)}`),
        el("p", { class: "small mb-2" },
            [`${r.cuentas_pendientes} cuenta${r.cuentas_pendientes === 1 ? "" : "s"} por cobrar`,
                r.saldo_avances ? `avances ${formato.dinero(r.saldo_avances)}` : null,
                r.saldo_credito ? `créditos ${formato.dinero(r.saldo_credito)}` : null,
                r.deuda_vencida ? `vencido ${formato.dinero(r.deuda_vencida)}` : null].filter(Boolean).join(" · ")),
        deu.cuentas.map((c) => el("details", { class: "mb-1" },
            el("summary", {}, `${c.tipo === "AVANCE" ? "Avance de dinero" : "Venta a crédito"}: ${c.concepto} — saldo ${formato.dinero(c.saldo)}`),
            el("dl", { class: "row small mb-1 mt-1" },
                [["Pedido", el("a", { href: `#/ventas/${c.id_pedido}` }, `#${c.id_pedido}`)], ["Fecha", formato.fecha(c.fecha)], ["Motivo", formato.texto(c.motivo)],
                    ["Monto", formato.dinero(c.monto)], ["Abonado", formato.dinero(c.abonado)], ["Saldo", formato.dinero(c.saldo)]]
                    .map(([k, v]) => [el("dt", { class: "col-5 col-sm-3" }, k), el("dd", { class: "col-7 col-sm-9 mb-0" }, v)])))),
        sesion.puede("PAGO_REGISTRAR")
            ? el("p", { class: "small mt-2 mb-0" }, el("a", { href: "#/ventas/cobros" }, "Registrar un abono a la deuda en Cuentas por cobrar"))
            : null);
}

/**
 * id: numero del pedido
 * recargar(mensaje): vuelve a pedir el pedido y muestra el resultado
 * avisar: { error(e) }
 * opciones: { metodos, puntos, motivos }
 */
export function usarAccionesPedido({ id, recargar, avisar, opciones }) {
    const metodos = () => opciones.metodos;

    return {
        async cambiar(nuevo, titulo) {
            if (!(await confirmar({ titulo, mensaje: `¿${titulo} del pedido #${id}?`, textoConfirmar: titulo, peligro: nuevo === "CAN" }))) return;
            try {
                await VentaModelo.cambiarEstado(id, nuevo);
                await recargar(`Pedido ${ESTADOS[nuevo][0].toLowerCase()}.`);
            } catch (e) {
                avisar.error(e);
            }
        },

        async pagar(p, saldo) {
            dialogoFormulario({
                extra: panelDeudas(await VentaModelo.deudas(p.id_cliente).catch(() => null), p.cliente),
                titulo: `Registrar pago del pedido #${p.id_pedido}`,
                ayuda: `Saldo pendiente: ${formato.dinero(saldo)}.`,
                textoEnviar: "Registrar pago",
                campos: [
                    { nombre: "idMetodoPago", etiqueta: "Método de pago", tipo: "seleccion", requerido: true, opciones: metodos() },
                    { nombre: "monto", etiqueta: "Monto (USD)", tipo: "dinero", requerido: true },
                    { nombre: "referencia", etiqueta: "Referencia", tipo: "texto", patron: "texto", max: 60, ayuda: "N.º de transferencia o voucher (opcional)" },
                ],
                // en mostrador casi siempre es efectivo: viene elegido (se puede cambiar)
                valores: { monto: saldo, idMetodoPago: metodos().find((x) => /efectivo/i.test(x.etiqueta))?.valor ?? metodos()[0]?.valor },
                alEnviar: async (d) => {
                    await VentaModelo.pagar(id, { ...d, idMetodoPago: Number(d.idMetodoPago) });
                    await recargar("Pago registrado.");
                },
            });
        },

        /**
         * Comprobante. Flujo de "A nombre de":
         *  - se elige uno de los datos de facturacion del cliente;
         *  - si es la PRIMERA vez que pide factura, "Nuevos datos de facturación"
         *    los crea ahi mismo (cedula/RUC validados) y quedan elegidos;
         *  - "Consumidor final" se crea solo si hace falta (factura sin
         *    identificar, no sirve para credito);
         *  - nota de venta: no necesita datos.
         * A credito: el saldo queda como cuenta por cobrar (fn_facturar_a_credito).
         */
        async facturar(p, credito) {
            const resumen = resumenErrores();
            let datos = p.datosFacturacion;
            const zonaNombre = el("div");
            const zonaNuevo = el("div", { hidden: true, class: "border rounded p-3 mb-3" });
            const idGrupo = nuevoId("anombre");
            let elegido = (datos.find((x) => x.idTipoIdentificacion !== "07") ?? datos[0])?.id ?? null;

            function pintarNombres() {
                const opcionesNombre = datos.filter((x) => !credito || x.idTipoIdentificacion !== "07");
                montar(zonaNombre, el("fieldset", { class: "mb-2" },
                    el("legend", { class: "form-label fs-6 fw-semibold" }, "A nombre de"),
                    opcionesNombre.length ? null : el("p", { class: "small mb-1" }, "Es la primera vez que este cliente pide factura: crea sus datos."),
                    opcionesNombre.map((x) => {
                        const idOpcion = `${idGrupo}-${x.id}`;
                        return el("div", { class: "form-check" },
                            el("input", { class: "form-check-input", type: "radio", name: "aNombre", id: idOpcion, value: x.id, checked: x.id === elegido, onchange: () => { elegido = x.id; } }),
                            el("label", { class: "form-check-label", for: idOpcion }, x.etiqueta));
                    }),
                    el("div", { class: "d-flex flex-wrap gap-2 mt-2" },
                        el("button", {
                            type: "button", class: "btn btn-sm btn-outline-primary", "aria-expanded": "false",
                            "aria-controls": zonaNuevo.id = nuevoId("nuevo-df"),
                            onclick: (e) => {
                                zonaNuevo.hidden = !zonaNuevo.hidden;
                                e.currentTarget.setAttribute("aria-expanded", String(!zonaNuevo.hidden));
                                if (!zonaNuevo.hidden) zonaNuevo.querySelector("select, input")?.focus();
                            },
                        }, "Nuevos datos de facturación"),
                        !credito && !datos.some((x) => x.idTipoIdentificacion === "07")
                            ? el("button", {
                                  type: "button", class: "btn btn-sm btn-outline-secondary",
                                  onclick: async () => {
                                      const r = await VentaModelo.agregarFacturacion(p.id_cliente, { consumidorFinal: true });
                                      datos = r.cliente.facturacion;
                                      elegido = r.idDatosFacturacion;
                                      pintarNombres();
                                      anunciar("Consumidor final agregado y elegido");
                                  },
                              }, "Consumidor final")
                            : null)));
            }

            const tipo = campo({
                nombre: "tipo", etiqueta: "Tipo de comprobante", tipo: "opciones", requerido: true,
                opciones: credito ? [{ valor: "01", etiqueta: "Factura" }] : [{ valor: "01", etiqueta: "Factura" }, { valor: "02", etiqueta: "Nota de venta" }],
                valor: "01",
            });
            const punto = campo({ nombre: "idPuntoEmision", etiqueta: "Punto de emisión", tipo: "seleccion", requerido: true, opciones: opciones.puntos, valor: opciones.puntos[0]?.valor });
            const plazo = credito
                ? campo({ nombre: "plazoDias", etiqueta: "Plazo del crédito (días)", tipo: "entero", requerido: true, valor: 30, ayuda: "El saldo queda como cuenta por cobrar" })
                : null;

            let d;
            const form = el("form", { novalidate: true }, resumen,
                credito ? el("p", {}, `Se factura todo y el saldo de ${formato.dinero(Math.round((p.total - p.cubierto) * 100) / 100)} queda como crédito del cliente.`) : null,
                tipo, zonaNombre, punto, plazo,
                el("div", { class: "d-flex flex-wrap gap-2 mt-2" },
                    el("button", { type: "submit", class: "btn btn-primary" }, credito ? "Facturar a crédito" : "Emitir"),
                    el("button", { type: "button", class: "btn btn-outline-secondary", onclick: () => d.cerrar() }, "Cancelar")));

            // datos de facturacion nuevos, en el mismo dialogo
            const ficha = await VentaModelo.cliente(p.id_cliente).catch(() => ({ direcciones: [] }));
            const ciudades = await RecursoModelo.opciones("ciudades").catch(() => []);
            usarSectores(VentaModelo.sectores);
            zonaNuevo.append(el("p", { class: "fw-semibold" }, "Nuevos datos de facturación"),
                formularioFacturacion({
                    nombreSugerido: p.cliente,
                    direcciones: ficha.direcciones ?? [],
                    ciudades,
                    alGuardar: async (nuevos) => {
                        const r = await VentaModelo.agregarFacturacion(p.id_cliente, nuevos);
                        datos = r.cliente.facturacion;
                        elegido = r.idDatosFacturacion;
                        zonaNuevo.hidden = true;
                        pintarNombres();
                        anunciar("Datos de facturación guardados y elegidos");
                        form.querySelector(`input[name=aNombre][value="${elegido}"]`)?.focus();
                    },
                }));
            pintarNombres();

            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const errores = [];
                const t = form.elements.namedItem("tipo").value;
                if ((t === "01" || credito) && !elegido) {
                    errores.push({ control: zonaNombre.querySelector("button"), mensaje: "La factura necesita a nombre de quién: elige o crea los datos de facturación." });
                }
                if (credito) {
                    const c = form.elements.namedItem("plazoDias");
                    const m = /^\d{1,3}$/.test(c.value) && Number(c.value) >= 1 && Number(c.value) <= 180 ? null : "Plazo: de 1 a 180 días.";
                    marcarCampo(c, m);
                    if (m) errores.push({ control: c, mensaje: m });
                }
                if (errores.length) return mostrarResumen(resumen, errores);
                mostrarResumen(resumen, []);
                try {
                    await VentaModelo.facturar(id, {
                        tipo: t,
                        idPuntoEmision: Number(form.elements.namedItem("idPuntoEmision").value),
                        ...(elegido && (t === "01" || form.querySelector("input[name=aNombre]:checked")) ? { idDatosFacturacion: Number(elegido) } : {}),
                        ...(credito ? { plazoDias: Number(form.elements.namedItem("plazoDias").value) } : {}),
                    });
                    d.cerrar();
                    await recargar(credito ? "Factura a crédito emitida: el saldo quedó en cuentas por cobrar." : "Comprobante emitido: el stock se descontó de los lotes.");
                } catch (error) {
                    aplicarErroresApi(form, resumen, error);
                }
            });

            // los datos de facturacion nuevos son su PROPIO formulario: van fuera
            // del de emitir (no se anidan forms)
            d = dialogo({ titulo: `${credito ? "Factura a crédito" : "Comprobante"} del pedido #${p.id_pedido}`, contenido: [form, zonaNuevo], grande: true });
            d.abrir();
        },

        /**
         * Avance de dinero: el cliente pide efectivo (pasaje, comprar en otro
         * local). No es venta ni toca inventario: queda como cuenta por cobrar
         * AVANCE del pedido, con plazo, y se paga con abonos.
         */
        avance(p) {
            dialogoFormulario({
                titulo: `Avance de dinero a ${p.cliente}`,
                ayuda: "El dinero que se le entrega al cliente queda como deuda suya (cuenta por cobrar tipo avance) y aparece al cobrarle sus próximas compras. No se factura ni toca el inventario.",
                textoEnviar: "Registrar avance",
                campos: [
                    { nombre: "monto", etiqueta: "Monto entregado (USD)", tipo: "dinero", requerido: true },
                    { nombre: "concepto", etiqueta: "Concepto", tipo: "texto", patron: "texto", max: 150, requerido: true, ayuda: "Ej. Pasaje de regreso a Ambato" },
                    { nombre: "idMotivoAvance", etiqueta: "Motivo", tipo: "seleccion", opciones: opciones.motivos },
                    { nombre: "idMetodoPago", etiqueta: "Cómo se entregó", tipo: "seleccion", requerido: true, opciones: metodos() },
                ],
                valores: { idMetodoPago: metodos().find((x) => /efectivo/i.test(x.etiqueta))?.valor ?? metodos()[0]?.valor },
                alEnviar: async (dd) => {
                    await VentaModelo.registrarAvance(id, {
                        monto: dd.monto,
                        concepto: dd.concepto,
                        idMetodoPago: Number(dd.idMetodoPago),
                        ...(dd.idMotivoAvance ? { idMotivoAvance: Number(dd.idMotivoAvance) } : {}),
                        // no se pacta un plazo: la base exige una fecha de referencia
                        // y se usan 30 dias (solo sirve para ver cuanto lleva la deuda)
                        plazoDias: 30,
                    });
                    await recargar(`Avance de ${formato.dinero(dd.monto)} registrado como cuenta por cobrar.`);
                },
            });
        },
    };
}
