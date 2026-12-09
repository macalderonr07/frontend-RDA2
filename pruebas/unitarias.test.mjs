// pruebas/unitarias.test.mjs — pruebas UNITARIAS del panel (npm test)
//
// Corren con el ejecutor que trae Node (node:test + node:assert), sin Jest y
// sin Karma: son funciones puras, no hace falta un entorno de navegador ni una
// dependencia mas. `node --test` las descubre por el nombre del archivo.
//
// Qué se prueba aquí y qué no. Aquí van las reglas que se pueden equivocar en
// silencio: el dígito verificador de una cédula, el producto cartesiano que
// decide cuántas variantes se crean, la equivalencia entre la unidad del
// inventario y la del proveedor. Lo que necesita un navegador —foco, ARIA,
// repintado— se prueba en scripts/verificar.mjs con Chromium de verdad, porque
// simularlo con un DOM falso probaría el simulador y no la pantalla.
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import { combinaciones, formasDeVenta, opcionesIncremento, INCREMENTOS } from "../js/vue/productos.js";
import { equivalente, usuarioCorto } from "../js/vue/inventario.js";
import { enlaceActual } from "../js/vue/layout.js";
import { cedulaValida } from "../js/views/formulario.js";
import { cargarPatrones, normalizar, validarValor } from "../js/core/validacion.js";
// textoDe() pregunta `valor instanceof Node` para distinguir una celda rica
// (un enlace, una insignia) de un texto. En Node.js ese global no existe, y
// aquí nada es un nodo del DOM: con una clase vacía la pregunta se responde
// "no" y se prueba la rama de texto, que es la que tiene la lógica. Las celdas
// ricas se prueban en el navegador, en scripts/verificar.mjs.
globalThis.Node = class Node {};

import { claveOrden, comparar, textoDireccion } from "../js/views/componentes.js";

describe("cedulaValida: el dígito verificador de la cédula ecuatoriana", () => {
    it("acepta una cédula con dígito correcto", () => {
        // 1710034065: provincia 17, tercer dígito < 6, verificador correcto
        assert.equal(cedulaValida("1710034065"), true);
    });

    it("rechaza la misma cédula con el último dígito cambiado", () => {
        assert.equal(cedulaValida("1710034064"), false);
    });

    it("rechaza una provincia que no existe (00 y 25 en adelante)", () => {
        assert.equal(cedulaValida("0010034065"), false);
        assert.equal(cedulaValida("2510034065"), false);
    });

    it("rechaza lo que no son diez dígitos", () => {
        assert.equal(cedulaValida("171003406"), false);
        assert.equal(cedulaValida("17100340651"), false);
        assert.equal(cedulaValida("17100340A5"), false);
        assert.equal(cedulaValida(""), false);
    });
});

describe("combinaciones: cuántas variantes se van a crear", () => {
    it("multiplica los valores de cada atributo (color × talla)", () => {
        const r = combinaciones([
            ["Negro", "Café"],
            ["38", "40", "42"],
        ]);
        assert.equal(r.length, 6);
        assert.deepEqual(r[0], ["Negro", "38"]);
        assert.deepEqual(r.at(-1), ["Café", "42"]);
    });

    it("con un solo atributo devuelve una combinación por valor", () => {
        assert.deepEqual(combinaciones([["Negro", "Café"]]), [["Negro"], ["Café"]]);
    });

    it("sin atributos devuelve UNA combinación vacía, no cero", () => {
        // Es lo que hace que un producto sin variantes cree una sola variante.
        assert.deepEqual(combinaciones([]), [[]]);
    });
});

describe("opcionesIncremento: cómo se puede pedir una forma de venta", () => {
    it("devuelve la lista estándar cuando el incremento es uno de ellos", () => {
        assert.equal(opcionesIncremento(0.25), INCREMENTOS);
        assert.equal(opcionesIncremento(1), INCREMENTOS);
    });

    it("agrega el incremento guardado si es uno raro, para no perderlo", () => {
        const r = opcionesIncremento(0.3);
        assert.equal(r.length, INCREMENTOS.length + 1);
        assert.equal(r.at(-1).valor, 0.3);
        assert.match(r.at(-1).etiqueta, /0,3/);
    });

    it("sin incremento asume enteros", () => {
        assert.equal(opcionesIncremento(undefined), INCREMENTOS);
    });
});

describe("formasDeVenta: juntar las formas de todas las variantes", () => {
    const producto = {
        variantes: [
            {
                presentaciones: [
                    { descripcion: "Metro", factor: 1, precio: 100, precioConIva: 115, activa: 1 },
                    { descripcion: "Docena", factor: 12, precio: 1000, precioConIva: 1150, activa: 0 },
                ],
            },
            {
                presentaciones: [
                    { descripcion: "Metro", factor: 1, precio: 120, precioConIva: 138, activa: 0 },
                    { descripcion: "Docena", factor: 12, precio: 1000, precioConIva: 1150, activa: 1 },
                ],
            },
        ],
    };

    it("devuelve una forma por descripción, ordenadas por su contenido", () => {
        const formas = formasDeVenta(producto);
        assert.equal(formas.length, 2);
        assert.deepEqual(
            formas.map((f) => f.descripcion),
            ["Metro", "Docena"]
        );
    });

    it("junta los precios distintos de la misma forma (precio por variante)", () => {
        const [metro] = formasDeVenta(producto);
        assert.deepEqual([...metro.preciosConIva].sort((a, b) => a - b), [115, 138]);
    });

    it("una forma está activa si lo está en alguna variante", () => {
        const formas = formasDeVenta(producto);
        assert.equal(formas.every((f) => f.activa === true), true);
    });
});

describe("equivalente: la cantidad en la unidad del proveedor", () => {
    it("traduce a la unidad de compra cuando el producto tiene una", () => {
        const texto = equivalente({ compra_descripcion: "Rollo × 30 m", compra_factor: 30, unidad: "m", piezas: 0 }, 90);
        assert.match(texto, /3/);
        assert.match(texto, /rollo/i);
    });

    it("sin unidad de compra, un producto por pieza se dice en piezas", () => {
        assert.equal(equivalente({ venta_por_pieza: 1, piezas: 8 }, 8), "8 piezas");
        assert.equal(equivalente({ venta_por_pieza: 1, piezas: 1 }, 1), "1 pieza");
    });

    it("sin unidad de compra y sin piezas no inventa nada", () => {
        assert.equal(equivalente({ unidad: "m" }, 5), null);
    });
});

describe("usuarioCorto: el correo del usuario en el kárdex", () => {
    it("deja solo la parte antes de la arroba", () => {
        assert.equal(usuarioCorto("inventario@comercialelite.local"), "inventario");
    });

    it("sin usuario muestra una raya, no 'undefined'", () => {
        assert.equal(usuarioCorto(null), "—");
        assert.equal(usuarioCorto(""), "—");
    });
});

describe("enlaceActual: qué opción del menú se marca", () => {
    const grupos = [
        { titulo: "Inicio", fijo: true, enlaces: [{ ruta: "/", texto: "Inicio" }] },
        {
            titulo: "Ventas",
            enlaces: [
                { ruta: "/ventas", texto: "Pedidos" },
                { ruta: "/ventas/cobros", texto: "Cuentas por cobrar" },
            ],
        },
    ];

    it("elige el enlace MÁS específico que coincide", () => {
        // /ventas/cobros coincide con /ventas y con /ventas/cobros: gana el largo
        assert.equal(enlaceActual(grupos, "/ventas/cobros").texto, "Cuentas por cobrar");
    });

    it("una subruta marca su sección", () => {
        assert.equal(enlaceActual(grupos, "/ventas/123").texto, "Pedidos");
    });

    it("la raíz solo coincide exactamente, para no marcar Inicio en todas", () => {
        assert.equal(enlaceActual(grupos, "/").texto, "Inicio");
        assert.equal(enlaceActual(grupos, "/productos"), null);
    });
});

describe("normalizar y validarValor: la validación que comparte el servidor", () => {
    // Los patrones los publica GET /meta con su FUENTE (el texto de la regex) y
    // su mensaje; cargarPatrones los compila. Aquí se cargan los que importan.
    cargarPatrones({
        nombre: { fuente: "^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9 .,()×/-]{2,150}$", mensaje: "letras, números y . , ( ) / -" },
        correo: { fuente: "^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$", mensaje: "nombre@dominio.ec" },
        dinero: { fuente: "^\\d{1,10}([.,]\\d{1,2})?$", mensaje: "hasta dos decimales" },
    });

    it("normalizar recorta, pone el correo en minúsculas y el código en mayúsculas", () => {
        assert.equal(normalizar("texto", "  Cuero graso  "), "Cuero graso");
        assert.equal(normalizar("correo", "  Admin@Comercial.EC "), "admin@comercial.ec");
        assert.equal(normalizar("codigo", "ce-1042"), "CE-1042");
    });

    it("normalizar le saca al teléfono los espacios y paréntesis de quien lo copió", () => {
        assert.equal(normalizar("telefono", "(02) 345-6789"), "023456789");
    });

    it("la coma decimal NO se toca aquí: la convierte la capa que arma el envío", () => {
        // Se deja escrito porque es contraintuitivo: el patrón de dinero acepta
        // las dos formas justamente porque aquí todavía llega con coma.
        assert.equal(normalizar("dinero", "1,15"), "1,15");
        assert.equal(validarValor("1,15", { etiqueta: "Precio", patron: "dinero" }), null);
        assert.equal(validarValor("1.15", { etiqueta: "Precio", patron: "dinero" }), null);
    });

    it("un campo obligatorio vacío se rechaza con su etiqueta", () => {
        const m = validarValor("", { etiqueta: "Nombre", requerido: true });
        assert.match(m, /Nombre/);
    });

    it("un campo opcional vacío pasa", () => {
        assert.equal(validarValor("", { etiqueta: "Observación" }), null);
    });

    it("el patrón rechaza lo que el servidor también rechazaría", () => {
        assert.notEqual(validarValor("<script>", { etiqueta: "Nombre", patron: "nombre" }), null);
        assert.equal(validarValor("Cuero graso natural", { etiqueta: "Nombre", patron: "nombre" }), null);
    });

    it("el máximo se mide en caracteres", () => {
        assert.notEqual(validarValor("x".repeat(31), { etiqueta: "Código", max: 30 }), null);
        assert.equal(validarValor("x".repeat(30), { etiqueta: "Código", max: 30 }), null);
    });
});

describe("claveOrden y comparar: ordenar una tabla en el navegador", () => {
    const columna = { titulo: "Disponible", numerica: true, clave: "disponible", valor: (f) => `${f.disponible} m` };

    it("ordena por el campo crudo cuando la columna lo declara", () => {
        assert.equal(claveOrden(columna, { disponible: 12.5 }), 12.5);
    });

    it("sin campo crudo cae al texto que se ve, y lo lee como número si lo es", () => {
        const sinClave = { titulo: "Total", numerica: true, valor: (f) => `$${f.t}` };
        assert.equal(claveOrden(sinClave, { t: "1.234,50" }), 1234.5);
    });

    it("una raya cuenta como vacío, no como texto", () => {
        const texto = { titulo: "Marca", valor: (f) => f.marca ?? "—" };
        assert.equal(claveOrden(texto, {}), null);
    });

    it("comparar ordena números como números y texto sin distinguir tildes", () => {
        assert.equal(comparar(2, 10) < 0, true);
        assert.equal(comparar("Ángel", "Beatriz") < 0, true);
    });

    it("textoDireccion dice el sentido en palabras según el tipo", () => {
        assert.match(textoDireccion({ titulo: "Nombre" }, "asc"), /A → Z/);
        assert.match(textoDireccion({ titulo: "Disponible", tipoOrden: "numero" }, "desc"), /mayor a menor/);
    });
});
