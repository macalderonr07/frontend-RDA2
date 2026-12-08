// js/vue/producto-acciones.js
// Las ACCIONES de la ficha del producto: publicar, precios, formas de venta,
// proveedores y variantes.
//
// Por que viven aqui y no dentro del .vue: son el CONTROLADOR de esa pantalla
// —deciden que se le pide al modelo, que se confirma antes y que se le dice al
// usuario despues—, mientras los .vue son la VISTA (solo dibujan y avisan "me
// pulsaron"). Separarlas tiene dos ventajas concretas: los cinco paneles de la
// ficha reciben las mismas acciones sin volver a escribirlas, y se puede leer
// toda la logica de la pantalla en un archivo, sin plantillas en medio.
import { formato } from "../core/dom.js";
import { ProductoModelo } from "../models/negocio.model.js";
import { RecursoModelo } from "../models/recurso.model.js";
import { confirmar, dialogo, insignia, tabla } from "../views/componentes.js";
import { dialogoFormulario } from "./dialogos.js";
import { formasDeVenta, INCREMENTOS } from "./productos.js";

const opciones = (ruta) => RecursoModelo.opciones(ruta).catch(() => []);

/**
 * producto: ref con el producto (se reemplaza con lo que devuelve la API)
 * refrescar(mensaje): recarga lo que haga falta y muestra el exito
 * avisar: { error(e), info(texto) }
 */
export function usarAccionesProducto({ producto, refrescar, avisar }) {
    const p = () => producto.value;

    /** Llama a la API, reemplaza el producto y avisa; si falla, lo dice. */
    const ejecutar = async (fn, mensaje) => {
        try {
            producto.value = await fn();
            await refrescar(mensaje);
        } catch (e) {
            avisar.error(e);
        }
    };

    return {
        alternarPublicado: () =>
            ejecutar(
                () => ProductoModelo.actualizar(p().idProducto, { publicado: !p().publicado }),
                p().publicado ? "El producto ya no aparece en la tienda." : "El producto está publicado en la tienda."
            ),

        guardarGeneral: async (datos) => {
            producto.value = await ProductoModelo.actualizar(p().idProducto, datos);
            await refrescar("Datos generales guardados.");
        },

        cambiarPrecio: (forma) =>
            dialogoFormulario({
                titulo: `Nuevo precio: ${forma.descripcion}`,
                textoEnviar: "Registrar precio",
                campos: [
                    {
                        nombre: "precioConIva",
                        etiqueta: "Precio con IVA (USD)",
                        tipo: "dinero",
                        requerido: true,
                        ayuda: `Lo que paga el cliente, con el IVA de ${p().porcentajeIva} % incluido. El precio anterior queda en el historial.`,
                    },
                    // solo los productos con precio por variante (ciertas suelas)
                    // eligen a que color o talla aplica
                    ...(p().precioPorVariante
                        ? [{
                              nombre: "idPresentacion",
                              etiqueta: "Aplicar a",
                              tipo: "seleccion",
                              ayuda: "Vacío = a todos los colores y tallas",
                              opciones: p().variantes.flatMap((v) =>
                                  v.presentaciones
                                      .filter((x) => x.descripcion === forma.descripcion)
                                      .map((x) => ({
                                          valor: x.idPresentacion,
                                          etiqueta: `${Object.values(v.caracteristicas).join(" · ") || v.sku} (ahora ${formato.dinero(x.precioConIva)})`,
                                      }))
                              ),
                          }]
                        : []),
                ],
                valores: { precioConIva: [...forma.preciosConIva][0] ?? "" },
                alEnviar: async ({ precioConIva, idPresentacion }) => {
                    producto.value = await ProductoModelo.registrarPrecio(
                        p().idProducto,
                        idPresentacion ? { idPresentacion: Number(idPresentacion), precioConIva } : { descripcion: forma.descripcion, precioConIva }
                    );
                    // la base guarda el precio SIN IVA en centavos, asi que el que
                    // se pidio puede no caer exacto: se informa el que quedo
                    const quedo = formasDeVenta(p()).find((f) => f.descripcion === forma.descripcion);
                    const real = [...(quedo?.preciosConIva ?? [])][0];
                    await refrescar(
                        `Precio de ${forma.descripcion} actualizado a ${formato.dinero(real ?? precioConIva)} con IVA` +
                            (real !== undefined && real !== precioConIva
                                ? ` (el más cercano a ${formato.dinero(precioConIva)} que da una base en centavos).`
                                : ".")
                    );
                },
            }),

        alternarForma: async (forma) => {
            if (forma.activa && !(await confirmar({
                titulo: "Desactivar forma de venta",
                mensaje: `“${forma.descripcion}” dejará de ofrecerse en la tienda y en ventas nuevas. ¿Continuar?`,
                textoConfirmar: "Desactivar",
            }))) return;
            await ejecutar(
                () => ProductoModelo.actualizarFormaDeVenta(p().idProducto, { descripcion: forma.descripcion, activa: !forma.activa }),
                `Forma de venta ${forma.activa ? "desactivada" : "activada"}.`
            );
        },

        nuevaForma: () =>
            dialogoFormulario({
                titulo: "Nueva forma de venta",
                textoEnviar: "Agregar",
                campos: [
                    { nombre: "descripcion", etiqueta: "Nombre", tipo: "texto", patron: "nombre", max: 40, requerido: true, ayuda: "Ej. Docena, Rollo × 50 m, 1/2 metro" },
                    { nombre: "factor", etiqueta: `Contenido en ${(p().unidad ?? "").toLowerCase()}`, tipo: "cantidad", requerido: true },
                    { nombre: "cantidadMinima", etiqueta: "Compra mínima", tipo: "cantidad", requerido: true },
                    { nombre: "incremento", etiqueta: "Cómo se pide", tipo: "opciones", requerido: true, opciones: INCREMENTOS, ayuda: "Lo que el cliente puede pedir en la tienda y en el mostrador. «Cualquier decimal» para lo que se mide (cuero por pie²)." },
                    { nombre: "precioConIva", etiqueta: "Precio con IVA (USD)", tipo: "dinero", requerido: true, ayuda: `IVA de ${p().porcentajeIva} % incluido` },
                ],
                valores: { cantidadMinima: 1, incremento: 1 },
                alEnviar: async (datos) => {
                    producto.value = await ProductoModelo.agregarFormaDeVenta(p().idProducto, { ...datos, incremento: Number(datos.incremento) });
                    await refrescar(`Forma de venta “${datos.descripcion}” agregada a todas las variantes.`);
                },
            }),

        agregarProveedor: async () => {
            const ya = new Set((p().proveedores ?? []).map((pv) => pv.idProveedor));
            const libres = (await opciones("proveedores")).filter((o) => !ya.has(Number(o.valor)));
            if (!libres.length) return avisar.info("Ya están todos los proveedores registrados.");
            dialogoFormulario({
                titulo: "Agregar proveedor",
                textoEnviar: "Agregar",
                campos: [
                    { nombre: "idProveedor", etiqueta: "Proveedor", tipo: "seleccion", requerido: true, opciones: libres },
                    { nombre: "codigoProveedor", etiqueta: "Código del proveedor (opcional)", tipo: "texto", patron: "codigo", max: 40, ayuda: "Como el proveedor llama a este producto en su factura" },
                ],
                alEnviar: async (datos) => {
                    await ProductoModelo.agregarProveedor(p().idProducto, {
                        idProveedor: Number(datos.idProveedor),
                        ...(datos.codigoProveedor ? { codigoProveedor: datos.codigoProveedor } : {}),
                    });
                    producto.value = await ProductoModelo.obtener(p().idProducto);
                    await refrescar("Proveedor agregado.");
                },
            });
        },

        quitarProveedor: async (pv) => {
            if (!(await confirmar({
                titulo: "Quitar proveedor",
                mensaje: `${pv.nombre} dejará de figurar como proveedor de este producto. ¿Continuar?`,
                textoConfirmar: "Quitar",
                peligro: true,
            }))) return;
            await ejecutar(async () => {
                await ProductoModelo.quitarProveedor(p().idProducto, pv.idProveedor);
                return ProductoModelo.obtener(p().idProducto);
            }, `${pv.nombre} ya no es proveedor de este producto.`);
        },

        nuevaVariante: async () => {
            const atributos = p().atributosDisponibles;
            if (atributos.length === 0) {
                return avisar.info("La categoría de este producto no tiene atributos (Color, Talla…). Asígnalos para crear variantes.");
            }
            dialogoFormulario({
                titulo: "Nueva variante",
                textoEnviar: "Crear variante",
                campos: [
                    ...atributos.map((a) => ({
                        nombre: `a${a.idAtributo}`,
                        etiqueta: a.nombre,
                        tipo: "seleccion",
                        requerido: true,
                        opciones: a.valores.map((v) => ({ valor: v.idValorAtributo, etiqueta: v.valor })),
                    })),
                    { nombre: "stockMinimo", etiqueta: `Existencia mínima (${p().unidad})`, tipo: "cantidad", ayuda: ayudaStockMinimo(p().unidad) },
                ],
                alEnviar: async (datos) => {
                    const valores = atributos.map((a) => Number(datos[`a${a.idAtributo}`]));
                    producto.value = await ProductoModelo.agregarVariante(p().idProducto, { valores, stockMinimo: datos.stockMinimo ?? 0 });
                    await refrescar("Variante creada con las mismas formas de venta y precios.");
                },
            });
        },

        editarVariante: (v) =>
            dialogoFormulario({
                titulo: `Variante ${v.sku}`,
                textoEnviar: "Guardar",
                campos: [
                    { nombre: "stockMinimo", etiqueta: `Existencia mínima (${p().unidad})`, tipo: "cantidad", requerido: true, ayuda: ayudaStockMinimo(p().unidad) },
                    { nombre: "activa", etiqueta: "Activa (se puede vender)", tipo: "booleano" },
                ],
                valores: { stockMinimo: v.stockMinimo, activa: v.activa ? 1 : 0 },
                alEnviar: async (datos) => {
                    producto.value = await ProductoModelo.actualizarVariante(v.idVariante, { stockMinimo: datos.stockMinimo, activa: Boolean(datos.activa) });
                    await refrescar(`Variante ${v.sku} actualizada.`);
                },
            }),

        historial: async () => {
            try {
                const filas = await ProductoModelo.historialPrecios(p().idProducto);
                // tabla() imperativa a proposito: es una tabla de solo lectura
                // DENTRO de un modal de Bootstrap, que no es parte del arbol de Vue
                dialogo({
                    titulo: `Historial de precios · ${p().codigo}`,
                    grande: true,
                    contenido: tabla({
                        titulo: "Historial de precios",
                        filas,
                        columnas: [
                            { titulo: "SKU", valor: (h) => h.var_sku, clave: "var_sku" },
                            { titulo: "Forma de venta", valor: (h) => h.presentacion, clave: "presentacion" },
                            { titulo: "Precio con IVA", numerica: true, valor: (h) => formato.dinero(h.precio_con_iva), clave: "precio_con_iva" },
                            { titulo: "Base sin IVA (factura)", numerica: true, valor: (h) => formato.dinero(h.precio), clave: "precio" },
                            { titulo: "Vigente desde", valor: (h) => formato.fechaHora(h.vigente_desde), clave: "vigente_desde" },
                            { titulo: "Estado", valor: (h) => (h.vigente ? insignia("Vigente", "success") : "Anterior") },
                        ],
                    }),
                }).abrir();
            } catch (e) {
                avisar.error(e);
            }
        },
    };
}

const ayudaStockMinimo = (unidad) =>
    `Punto de reposición, en ${unidad}. Cuando lo disponible más lo que viene en camino baja a esta cantidad, la variante se marca «Reponer» en el inventario, sale en el reporte de productos por reponer y se sugiere en las órdenes de compra. 0 = no avisar.`;
