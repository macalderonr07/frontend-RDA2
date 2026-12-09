# Cómo se integra MVC en Vue

Este panel estaba escrito en JavaScript ES6 con una separación MVC explícita:
`controllers/` decidía, `views/` dibujaba, `models/` hablaba con la API. Al
migrarlo a Vue la pregunta razonable es si eso se pierde, porque un componente
Vue tiene plantilla y lógica en el mismo archivo.

No se pierde. Cambia **dónde** vive cada parte, y conviene decirlo con el código
de este repo delante, no en abstracto.

## La respuesta corta

| MVC | Antes (ES6) | Ahora (Vue) |
|---|---|---|
| **Modelo** | `js/models/*.model.js` | **los mismos archivos, sin tocar** |
| **Vista** | `js/views/*.view.js` con `el()` | `js/vue/**/*.vue` (la plantilla) |
| **Controlador** | `js/controllers/*.controller.js` | `js/vue/*-acciones.js` y el `<script setup>` |

El modelo no se movió ni una línea: `ProductoModelo`, `VentaModelo`,
`CompraModelo` siguen siendo los mismos objetos con los mismos métodos. Eso ya
dice algo de que la separación era real y no decorativa — si el modelo hubiera
estado enredado con el DOM, migrar la vista lo habría arrastrado.

## Por qué un componente no es "todo junto"

La objeción habitual es que un `.vue` mezcla capas porque tiene `<template>` y
`<script>` en el mismo archivo. Pero MVC no habla de archivos, habla de
**responsabilidades**: quién decide, quién dibuja y quién sabe de datos. Un
componente de una sola pantalla puede tener su lógica dentro y seguir siendo
limpio; el problema aparece cuando esa lógica crece o cuando hay que
compartirla.

Ahí es donde Vue da la herramienta: **sacar la lógica a un módulo aparte** y
que el componente solo la use. Ese módulo es el controlador.

## El ejemplo de este repo: la ficha del producto

La ficha tiene cinco pestañas (variantes, formas de venta, proveedores,
descuentos, datos generales) y diez acciones: publicar, cambiar un precio,
activar o desactivar una forma de venta, agregar y quitar proveedores, crear y
editar variantes, ver el historial de precios, guardar los datos generales.

Si todo eso viviera dentro de `Producto.vue`, el archivo tendría las diez
acciones intercaladas entre plantillas y cada panel necesitaría recibirlas una
por una. Así quedó repartido:

```
js/vue/pantallas/Producto.vue          la VISTA: carga, reparte y muestra
js/vue/pantallas/producto/Panel*.vue   cinco vistas más pequeñas (una por pestaña)
js/vue/producto-acciones.js            el CONTROLADOR: las diez acciones
js/vue/productos.js                    reglas del DOMINIO que no dibujan nada
js/models/negocio.model.js             el MODELO: habla con la API
```

`producto-acciones.js` exporta una función que recibe el producto y devuelve las
acciones:

```js
export function usarAccionesProducto({ producto, refrescar, avisar }) {
    return {
        alternarPublicado: () => ejecutar(
            () => ProductoModelo.actualizar(p().idProducto, { publicado: !p().publicado }),
            p().publicado ? "El producto ya no aparece en la tienda." : "El producto está publicado en la tienda."
        ),
        cambiarPrecio: (forma) => { /* … */ },
        // … ocho más
    };
}
```

Y la pantalla la usa así:

```js
const acciones = usarAccionesProducto({ producto, avisar, refrescar });
```

Con dos consecuencias concretas:

1. **Los cinco paneles reciben las mismas acciones sin reescribirlas.** Pasan
   como una prop (`:acciones="acciones"`) y cada panel llama a la que necesita.
2. **Toda la lógica de la pantalla se lee de corrido**, en un archivo, sin
   plantillas en medio. Para saber qué hace "cambiar precio" no hay que buscar
   entre HTML.

En Vue a esto se le llama *composable* (por convención se nombran `use…`; aquí
`usar…`, para no mezclar idiomas en el repo). Es el controlador de MVC con otro
nombre: decide qué se le pide al modelo, qué se confirma antes y qué se le dice
al usuario después.

## Qué hace cada capa, exactamente

### El modelo: `js/models/`

Habla con la API y no sabe que existe una pantalla.

```js
export const ProductoModelo = {
    listar: (filtros) => api.get("/catalogo/productos", filtros),
    obtener: (id) => api.get(`/catalogo/productos/${id}`).then(datos),
    actualizar: (id, cambios) => api.patch(`/catalogo/productos/${id}`, cambios).then(datos),
};
```

Conviene recordar quién manda de verdad: **las reglas del negocio están en la
base de datos**, no aquí. El precio vigente, la oferta, el descuento por
volumen, el stock que no queda negativo, los estados que solo avanzan en un
sentido — todo eso lo aplica Oracle en sus funciones. El modelo del frontend es
el mensajero, y la pantalla muestra lo que la base contesta. Por eso varias
pantallas preguntan a la API si algo se puede editar (`cot.editable`,
`oc.editable`) en vez de decidirlo ellas: quien decide es el servidor.

### La vista: el `<template>`

Dibuja y avisa "me pulsaron". No decide.

```vue
<button
    type="button"
    :class="`btn ${producto.publicado ? 'btn-outline-secondary' : 'btn-primary'}`"
    @click="acciones.alternarPublicado"
>{{ producto.publicado ? "Quitar de la tienda" : "Publicar en la tienda" }}</button>
```

Aquí también viven las decisiones de accesibilidad, porque son decisiones de
presentación: qué es un encabezado, qué lleva `aria-current`, qué se anuncia en
una región `aria-live`, qué texto dice el estado además del color.

### El controlador: `*-acciones.js` y el `<script setup>`

Hay cuatro en el repo, uno por pantalla con lógica propia:
`producto-acciones.js`, `venta-acciones.js`, `cotizacion-acciones.js`,
`seguridad-acciones.js`.

La regla que se siguió para decidir si una pantalla necesita su archivo de
acciones:

- **sale a un módulo** si la lógica se comparte entre varios componentes, o si
  son tantas acciones que leerlas entre plantillas cuesta (la ficha del producto,
  la del pedido);
- **se queda en el `<script setup>`** si es de una sola pantalla y se lee de una
  mirada (una lista con su filtro y su paginación).

Forzar un archivo aparte para una lista de 60 líneas sería ceremonia sin
beneficio.

### Un cuarto cajón: el dominio

Hay reglas que no son de la vista, ni del controlador, ni del transporte: son
**del negocio**. Las combinaciones de atributos que generan variantes, las
formas de venta de un producto con sus precios, los incrementos con que se puede
pedir. Están en `js/vue/productos.js`, `compras.js`, `ventas.js` e
`inventario.js`, sin importar nada de Vue excepto `reactive` cuando guardan
estado.

```js
/** Producto cartesiano de listas: [[a,b],[c]] -> [[a,c],[b,c]] */
export const combinaciones = (listas) =>
    listas.reduce((acc, l) => acc.flatMap((x) => l.map((y) => [...x, y])), [[]]);
```

Esa función se prueba sola, sin navegador y sin API. En el MVC clásico esto
suele acabar inflando el modelo; separarlo deja el modelo dedicado a hablar con
la API.

## Lo que la reactividad cambia de verdad

Hay una diferencia real entre el MVC de antes y el de Vue, y no es dónde van los
archivos: es **quién se encarga de volver a dibujar**.

En la versión ES6, el controlador tenía que acordarse de repintar después de cada
cambio:

```js
lineas.splice(i, 1);
pintarLineas();   // si te olvidás de esta línea, la pantalla miente
pintarTotal();
```

En Vue el controlador cambia el dato y la vista se actualiza porque **declara**
de qué depende:

```js
lineas.value.splice(i, 1);   // y nada más
```

```vue
<p role="status" aria-live="polite">{{ textoTotal }}</p>
```

Eso elimina toda una familia de errores: el estado y lo que se ve no pueden
quedar desfasados, porque no son dos cosas que haya que sincronizar a mano.

Y trajo un arreglo que no se buscaba. La lista de inventario se filtra mientras
se escribe. Antes, repintar destruía el campo de búsqueda y había que devolverle
el foco y el cursor a mano (una función llamada `conservandoFoco`, que ya se
borró). Vue repinta **sobre los mismos nodos**: el foco se queda donde estaba
porque el input nunca se destruyó.

## Lo que se dejó imperativo, y por qué

Honestidad sobre los límites: tres piezas siguen escritas como antes.

- `js/views/formulario.js` — el formulario genérico
- `js/views/compra.view.js`, `js/views/venta.view.js` — los diálogos de compra y
  de venta (elegir tallas, bandas, cortes)
- la coraza de diálogo en `js/views/componentes.js`

Son la parte que concentra el comportamiento accesible: el modal de Bootstrap
atrapa el foco, cierra con `Esc` y lo devuelve a quien lo abrió. Convertirlas a
Vue no cambiaría ese comportamiento — cambiaría solo la forma de escribirlo — y
sí arriesgaría romperlo. Las pantallas Vue los usan a través de un puente
(`js/vue/dialogos.js`) que dice esto mismo en un comentario.

La decisión de fondo: la separación MVC se mantiene porque cada capa tiene una
razón para existir, no porque haya tres carpetas. Un diálogo imperativo llamado
desde un controlador que vive en un módulo y pinta una vista declarativa sigue
siendo MVC. Tres carpetas con la lógica desparramada en las plantillas, no.

## Cómo se verifica

La migración entera se comprueba en un navegador real contra la API corriendo:

```bash
npm run verificar        # 647 comprobaciones (Chromium + axe-core)
npm run verificar:sin-api  # 16 con la API caída
```

Las 647 incluyen, en **cada** pantalla: WCAG 2.2 AA con axe, sin errores de
JavaScript, sin scroll horizontal, un solo `h1`, jerarquía de encabezados sin
saltos, cada tabla con `caption` y encabezados con `scope`, cada control con su
etiqueta, ninguna referencia ARIA a un id que no existe, sin ids duplicados y
botones, enlaces e imágenes con nombre accesible.
