// js/vue/cotizacion-acciones.js
// Acciones de una cotizacion: agregar un producto, confirmarla como pedido y
// descartarla. Es el CONTROLADOR de esa ficha; los dialogos siguen siendo los
// imperativos (se convierten en la ultima etapa).
import { anunciar, el, formato, montar, nuevoId } from "../core/dom.js";
import { navegar } from "../core/router.js";
import { CotizacionModelo, VentaModelo } from "../models/negocio.model.js";
import { alerta, confirmar, dialogo } from "../views/componentes.js";
import { formulario } from "../views/formulario.js";

/**
 * cot: ref con la cotizacion
 * refrescar(mensaje): muestra el resultado (la cotizacion ya se reemplazo)
 * avisar: { error(e) }
 */
export function usarAccionesCotizacion({ cot, refrescar, avisar }) {
    const c = () => cot.value;

    const ejecutar = async (fn, mensaje) => {
        try {
            cot.value = await fn();
            await refrescar(mensaje);
        } catch (e) {
            avisar.error(e);
        }
    };

    return {
        cambiarCantidad: (l, n) => {
            if (!(n > 0)) return avisar.error(new Error(`${l.prd_nombre}: la cantidad debe ser mayor que 0.`));
            return ejecutar(
                () => CotizacionModelo.cambiarCantidad(c().id, l.id_cotizacion_linea, n),
                `Cantidad de ${l.prd_nombre} actualizada.`
            );
        },

        quitarLinea: (l) => ejecutar(() => CotizacionModelo.quitarLinea(c().id, l.id_cotizacion_linea), `${l.prd_nombre} quitado.`),

        /** Buscar un producto y elegir su forma de venta y cantidad. */
        agregarProducto() {
            const idBusca = nuevoId("busca");
            const resultados = el("div", { class: "mt-3" });
            let d;

            const elegir = async (idProducto) => {
                const p = await VentaModelo.producto(idProducto);
                const formas = p.variantes.flatMap((v) =>
                    v.formas.map((f) => ({
                        ...f,
                        etiqueta: `${v.sku}${v.caracteristicas && Object.keys(v.caracteristicas).length ? ` (${Object.values(v.caracteristicas).join(", ")})` : ""} — ${f.descripcion} · ${formato.dinero(f.precio)} · disponible ${formato.numero(f.disponible)}`,
                    }))
                );
                const idForma = nuevoId("forma");
                const idCant = nuevoId("cant");
                const select = el("select", { id: idForma, class: "form-select" }, formas.map((f) => el("option", { value: f.idPresentacion }, f.etiqueta)));
                const cantidad = el("input", {
                    id: idCant, type: "number", class: "form-control",
                    min: formas[0]?.cantidadMinima ?? 1, step: formas[0]?.incremento ?? 1, value: formas[0]?.cantidadMinima ?? 1,
                });
                // el minimo y el paso cambian con la forma de venta elegida
                select.addEventListener("change", () => {
                    const f = formas.find((x) => String(x.idPresentacion) === select.value);
                    Object.assign(cantidad, { step: f.incremento, min: f.cantidadMinima, value: f.cantidadMinima });
                });
                const error = el("p", { class: "text-danger small", role: "alert" });
                montar(resultados,
                    el("h3", { class: "h6" }, p.nombre ?? "Producto"),
                    el("div", { class: "mb-2" }, el("label", { class: "form-label", for: idForma }, "Forma de venta"), select),
                    el("div", { class: "mb-2" }, el("label", { class: "form-label", for: idCant }, "Cantidad"), cantidad),
                    error,
                    el("button", {
                        type: "button", class: "btn btn-primary",
                        onclick: async () => {
                            if (!(Number(cantidad.value) > 0)) {
                                error.textContent = "Escribe una cantidad mayor que 0.";
                                return cantidad.focus();
                            }
                            try {
                                cot.value = await CotizacionModelo.agregarLinea(c().id, {
                                    idPresentacion: Number(select.value),
                                    cantidad: Number(cantidad.value),
                                });
                                d.cerrar();
                                await refrescar("Producto agregado a la cotización.");
                            } catch (e) {
                                error.textContent = e.message;
                            }
                        },
                    }, "Agregar a la cotización"));
                select.focus();
            };

            const buscar = el("form", {
                role: "search", "aria-label": "Buscar productos para la cotización", class: "d-flex flex-wrap gap-2 align-items-end",
                onsubmit: async (e) => {
                    e.preventDefault();
                    const q = new FormData(e.currentTarget).get("q").trim();
                    const encontrados = await VentaModelo.productos(q).catch(() => []);
                    montar(resultados, encontrados.length
                        ? el("ul", { class: "list-group", "aria-label": `Productos encontrados: ${encontrados.length}` }, encontrados.map((x) =>
                              el("li", { class: "list-group-item d-flex justify-content-between align-items-center gap-2" },
                                  el("span", {}, el("span", { class: "fw-semibold" }, x.prd_nombre), el("span", { class: "d-block small text-body-secondary" }, x.prd_codigo)),
                                  el("button", { type: "button", class: "btn btn-sm btn-outline-primary", "aria-label": `Elegir ${x.prd_nombre}`, onclick: () => elegir(x.id_producto) }, "Elegir"))))
                        : el("p", { role: "status" }, "Sin resultados."));
                },
            },
                el("div", { class: "flex-grow-1" }, el("label", { class: "form-label", for: idBusca }, "Producto"),
                    el("input", { id: idBusca, name: "q", type: "search", class: "form-control", placeholder: "Nombre o código" })),
                el("button", { type: "submit", class: "btn btn-outline-primary" }, "Buscar"));

            d = dialogo({ titulo: `Agregar producto a ${c().numero}`, contenido: [buscar, resultados] });
            d.abrir();
        },

        /**
         * Confirmar = crear el pedido. El carrito de la tienda no pregunta la
         * direccion, asi que la forma de entrega se decide recien aqui: a
         * domicilio (queda la fila en envio) o retiro en el local. Si el cliente
         * no tiene direcciones guardadas, solo se ofrece el local.
         */
        async confirmar() {
            const faltan = c().lineas.filter((l) => l.falta);
            const ficha = await VentaModelo.cliente(c().id_cliente).catch(() => null);
            const direcciones = (ficha?.direcciones ?? []).map((x) => ({ valor: x.id, etiqueta: x.etiqueta }));
            const campos = [
                {
                    nombre: "entrega", etiqueta: "Forma de entrega", tipo: "opciones", requerido: true,
                    opciones: [
                        { valor: "LOCAL", etiqueta: "Retira en el local" },
                        ...(direcciones.length ? [{ valor: "DOMICILIO", etiqueta: "Entrega a domicilio" }] : []),
                    ],
                },
            ];
            if (direcciones.length) {
                campos.push(
                    { nombre: "idDireccion", etiqueta: "Dirección de entrega", tipo: "seleccion", requerido: true, opciones: direcciones },
                    { nombre: "costoEnvio", etiqueta: "Costo del envío (USD)", tipo: "dinero", ayuda: "0 si no se le cobra el envío" }
                );
            }
            let d;
            const { form } = formulario({
                campos,
                valores: { entrega: "LOCAL", idDireccion: direcciones[0]?.valor, costoEnvio: 0 },
                textoEnviar: "Confirmar pedido",
                alCancelar: () => d.cerrar(),
                alEnviar: async (datos) => {
                    const aDomicilio = datos.entrega === "DOMICILIO";
                    const { idPedido } = await CotizacionModelo.confirmar(
                        c().id,
                        aDomicilio ? { envio: { idDireccion: Number(datos.idDireccion), costo: Number(datos.costoEnvio) || 0 } } : {}
                    );
                    d.cerrar();
                    sessionStorage.setItem(
                        "ce_admin_mensaje",
                        `${c().numero} confirmada: es el pedido #${idPedido} (${aDomicilio ? "entrega a domicilio" : "retira en el local"}).`
                    );
                    navegar(`/ventas/${idPedido}`);
                },
            });
            // los datos del envio solo se piden si la entrega es a domicilio
            const entrega = form.elements.namedItem("entrega");
            const zonaEnvio = ["idDireccion", "costoEnvio"].map((n) => form.elements.namedItem(n)?.closest(".mb-3")).filter(Boolean);
            const sincronizarEnvio = () => zonaEnvio.forEach((z) => { z.hidden = entrega.value !== "DOMICILIO"; });
            entrega.addEventListener("change", sincronizarEnvio);
            sincronizarEnvio();
            d = dialogo({
                titulo: `Confirmar ${c().numero} como pedido`,
                contenido: [
                    el("p", { class: "text-body-secondary" }, "Se crea el pedido con estos productos, con los precios y ofertas vigentes, y se reserva el stock."),
                    faltan.length ? alerta("warning", `Hoy no alcanza el stock de ${faltan.map((l) => l.prd_nombre).join(", ")}.`) : null,
                    direcciones.length
                        ? null
                        : el("p", { class: "small text-body-secondary" }, "Este cliente no tiene direcciones guardadas, así que solo se puede entregar en el local. Para enviarlo a domicilio, agrégale una dirección desde Venta nueva y vuelve a confirmar."),
                    form,
                ],
            });
            d.abrir();
        },

        async descartar() {
            if (!(await confirmar({
                titulo: "Descartar cotización",
                mensaje: `${c().numero} se elimina (el cliente ya no la quiere). No se puede deshacer. ¿Continuar?`,
                textoConfirmar: "Descartar",
                peligro: true,
            }))) return;
            try {
                await CotizacionModelo.descartar(c().id);
                sessionStorage.setItem("ce_admin_mensaje", `${c().numero} descartada.`);
                navegar("/ventas/cotizaciones");
            } catch (e) {
                avisar.error(e);
            }
        },
    };
}

/** "vence en 3 días" / "vence hoy" / "vencida", con su tono. */
export function vencimiento(vence) {
    const dias = Math.ceil((new Date(vence) - Date.now()) / 86400000);
    if (dias < 0) return { texto: "Vencida", tono: "danger" };
    if (dias === 0) return { texto: "Vence hoy", tono: "danger" };
    return { texto: `Vence en ${dias} ${dias === 1 ? "día" : "días"}`, tono: dias <= 3 ? "warning" : "secondary" };
}
