# Administración de Comercial Elite (frontend)

Interfaz web de la administración: tablero, productos (alta guiada con
variantes y formas de venta), ofertas, combos, inventario (existencias,
lotes o bandas, kárdex, ajustes, fraccionamiento), compras (órdenes,
recepción, facturas de proveedores), ventas (pedidos, venta de mostrador,
pagos, comprobantes, cobros), talento humano, usuarios y roles, reportes y
el CRUD de todos los catálogos.

- **HTML5 semántico**: `header`, `nav`, `main`, `section`, `footer`, títulos
  jerárquicos, tablas con `caption` y `th scope`, formularios con `label`,
  `fieldset` y `legend`.
- **Bootstrap 5.3.3** (CDN con versión fija e integridad SRI verificada) +
  **CSS3 propio** (`css/admin.css`) con **CSS Grid** adaptable: el menú
  lateral pasa a offcanvas en celular; las grillas de formularios e
  indicadores se acomodan solas (`auto-fit`, `minmax`).
- **Tema claro y oscuro** (diseño reversible): sigue `prefers-color-scheme`,
  tiene un botón con `aria-pressed` y se recuerda en el navegador.
- **Vue 3** (componentes de un archivo `.vue` con `<script setup>`) compilado
  con **Vite**, organizado en **MVC** (ver abajo). 34 pantallas y 16
  componentes reutilizables.
- **Datos en JSON** desde la API de administración, con `fetch`.

## Arquitectura MVC

```
index.html            marco de la aplicación (cabecera, menú, contenido, pie, regiones aria-live)
css/admin.css         tokens de color con contraste medido, foco visible, grid
js/app.js             arranque: sesión, menú por permisos, tema y rutas
js/core/
  api.js              cliente fetch JSON: token, tiempo límite, ErrorApi con errores por campo
  sesion.js           sesion compartida entre ventanas (localStorage), cierre por 30 min de inactividad
  router.js           router por hash (#/productos/12?pagina=2)
  validacion.js       regex de /api/v1/meta, aria-invalid, resumen de errores
  dom.js              el()/montar(): DOM con textContent (nunca innerHTML con datos), anuncios
js/models/            MODELO: AuthModelo, RecursoModelo (CRUD genérico) y modelos de negocio
js/vue/
  pantallas/*.vue     VISTA: una por pantalla (34)
  componentes/*.vue   VISTA: tabla, pestañas, diálogo, insignias, menús (16)
  *-acciones.js       CONTROLADOR: composables que orquestan (pedir, validar, avisar, ir a)
  productos.js        DOMINIO: reglas que no dependen de la pantalla
  compras.js            (combinaciones de variantes, formas de venta,
  ventas.js              equivalencias con la unidad del proveedor...).
  inventario.js          Son las que cubren las pruebas unitarias.
  montar.js           monta la app de Vue de cada ruta
js/views/             VISTA: componentes y ayudantes que todavía usan los diálogos
pruebas/              pruebas unitarias (node:test)
scripts/verificar.mjs verificación en navegador (Playwright + axe-core)
```

**El reparto MVC está explicado con código del repositorio en
[docs/MVC-EN-VUE.md](docs/MVC-EN-VUE.md)**, porque Vue no "es" MVC y conviene
decir qué hace de qué: el `.vue` pinta y recibe eventos (vista), el composable
`*-acciones.js` orquesta (controlador), `js/models/` y `js/core/api.js` son lo
único que habla con la API (modelo), y los módulos de dominio tienen las reglas
puras.

No queda nada de la versión anterior hecha a mano: `js/controllers/` tiene
**0 archivos** y cada ruta monta Vue.

**El CRUD de los catálogos no se programa tabla por tabla.** La API publica en
`GET /api/v1/meta` la descripción de cada recurso (campos, tipos, relaciones,
permiso) y las expresiones regulares. El controlador genérico arma con eso la
lista (búsqueda, filtros, paginación) y el formulario. Las regex son las
**mismas** que aplica el servidor: lo que el navegador acepta, el servidor
también.

## Accesibilidad (WCAG 2.2 AA)

- **Teclado:** todo es operable con teclado, porque los controles son nativos
  (`button`, `a`, `input`, `select`).
  - "Saltar al contenido principal" es el primer elemento enfocable.
  - Los diálogos atrapan el foco, cierran con Esc y devuelven el foco a quien
    los abrió.
- **Foco visible:** contorno sólido de 3 px con separación, en todos los
  controles y en los dos temas.
- **Navegación:** al cambiar de sección, el foco va al título (`h1`
  enfocable) y `document.title` cambia. El menú marca la sección actual con
  `aria-current="page"`.
- **Errores accesibles:**
  - Cada campo inválido lleva `aria-invalid` y su mensaje está enlazado con
    `aria-describedby`.
  - Al enviar con errores aparece un **resumen** (`role="alert"`) que recibe
    el foco, con un enlace por error que lleva al campo.
  - Los errores que devuelve el servidor se marcan en su campo.
  - Los avisos van a regiones `aria-live`.
- **Contraste:** todos los colores de texto y controles se midieron (cifras en
  `css/admin.css`). En modo oscuro se corrigieron los botones de contorno de
  Bootstrap, que quedaban en 3.79:1.
- **Objetivos de al menos 44 px**, `prefers-reduced-motion` respetado, sin
  scroll horizontal a 375 px y tablas anchas desplazables y enfocables.
- **El estado nunca se indica solo con color:** las insignias dicen su estado
  en texto.

## Experiencia de uso (IHC)

Revisión del 24/11/2026 con capturas reales del panel, contra las
heurísticas de Nielsen y la ley de Hick. Lo que se cambió y por qué:

| Problema encontrado | Principio | Cambio |
|---|---|---|
| El inventario era una lista plana de 245 SKU (10 páginas), con dos botones por fila; para ver el kárdex de un color había que adivinar su SKU | Coincidencia con el mundo real; reconocer antes que recordar | **Producto → variantes → kárdex/lotes**, igual que en Productos: lista de productos, ficha con totales, tabla de variantes (maestro) y el kárdex o los lotes de la elegida (detalle) en pestañas, sin recargar la página. La variante y la pestaña quedan en la URL (`#/inventario/producto/3?v=5&pestana=lotes`) |
| La ficha de producto apilaba cuatro bloques largos (formas, variantes, descuentos, formulario) | Divulgación progresiva; estética minimalista | Pestañas accesibles (patrón ARIA *tabs*: flechas, Inicio y Fin). La pestaña abierta se conserva tras cada acción |
| Menú con contadores, tablas auxiliares (teléfonos, direcciones, provincias…) mezcladas con las tareas y orden que no seguía el uso | Ley de Hick; estética minimalista | Secciones en orden de uso (Ventas, Productos, Inventario, Compras, Reportes…), cada una empieza por su tarea principal; las tablas auxiliares van en **Configuración**; sin contadores |
| Filtros con botón «Aplicar» | Eficiencia; visibilidad del estado | Búsqueda instantánea (espera de 400 ms) y filtros que se aplican al cambiar; el foco y el cursor siguen en el buscador |
| «Ordenar por» encima de cada tabla, también en escritorio, donde los encabezados ya ordenan | Consistencia; minimalismo | El menú solo aparece en celular, donde los encabezados quedan fuera de la vista |
| La venta mostraba los pasos 1 y 3; el 2 aparecía de golpe | Visibilidad del estado del sistema | El paso 2 se ve siempre, con la indicación «Primero elige o crea el cliente» |
| Sin atajos a las tareas frecuentes | Flexibilidad y eficiencia | Accesos rápidos en el Inicio (Nueva venta, Nueva orden de compra, Nuevo producto, Consultar inventario), según los permisos |
| Kárdex con códigos internos (`FRE · …`) y correos completos | Lenguaje del usuario | Nombre del movimiento con su documento debajo, entradas `+` y salidas `−` (signo y color), usuario corto con el correo en el `title` |

## Uso

Requiere la API de administración corriendo (repositorio
[Backend-RDA2](https://github.com/macalderonr07/Backend-RDA2), carpeta
`api-administracion`, puerto 5070).

```bash
npm ci               # dependencias (Vite, Vue, ESLint, Playwright, axe-core)
npm run dev          # desarrollo con recarga (Vite)
npm run lint         # análisis estático (ESLint + eslint-plugin-vue)
npm test             # 33 pruebas unitarias (node:test), sin navegador ni API
npm run build        # compila a dist/
npm run serve        # sirve dist/ en http://localhost:8090
npm run verificar    # 670 comprobaciones en navegador (la API debe estar corriendo)
npm run verificar:sin-api   # las 16 que no necesitan API (son las del CI)
```

Las tres primeras no necesitan ni API ni navegador: son segundos, y las corre
el CI en cada *pull request*. Las pruebas unitarias cubren las reglas puras
—dígito verificador de la cédula, cuántas variantes genera una combinación,
formas de venta, equivalencias, qué opción del menú se marca, validación
compartida con el servidor, orden de una tabla—. Lo que necesita foco, ARIA o
repintado se prueba en Chromium de verdad, porque simular el DOM probaría el
simulador y no la pantalla.

`npm run auditar:formularios` recorre **todos** los formularios (el CRUD de
cada recurso, los asistentes y los diálogos: 45) y comprueba en cada campo:
etiqueta, mensaje de error enlazado con `aria-describedby`, `aria-invalid` al
fallar, resumen de errores que recibe el foco y enlaces que llevan el foco a
cada campo.

`npm run verificar` recorre las 49 rutas en modo claro (26 de negocio y los 23
CRUD genéricos), y una muestra en oscuro y en celular, con axe-core (WCAG 2.2
AA). Cada pantalla de negocio pasa además una auditoría estructural de 13
puntos —un solo `h1`, jerarquía sin saltos, tablas con `caption` y `scope`,
campos con etiqueta, referencias ARIA que no apuntan al vacío, nombre accesible
que incluye el texto visible (WCAG 2.5.3)— y los CRUD genéricos, que son la
misma pantalla con otros datos, pasan la versión corta. Revisa además teclado, foco,
errores accesibles y los flujos de CRUD genérico, alta de producto con el
asistente y cambio de precio. Ingresa con el administrador del `.env` del
servidor, sin mostrar la clave.

> La API vive en el puerto **5070**: el 5060 es un puerto prohibido para
> `fetch` en todos los navegadores.

## Publicación (GitHub Pages)

[`verificar-y-publicar.yml`](.github/workflows/verificar-y-publicar.yml) hace
tres cosas:

1. Verifica:
   - **ESLint** (`npm run lint`);
   - **las pruebas unitarias** (`npm test`);
   - que el build de Vite pase;
   - la sintaxis de todos los módulos;
   - Bootstrap con SRI;
   - `npm run verificar:sin-api` en Chromium.
2. Revisa la seguridad con `npm audit` y gitleaks.
3. Solo si todo pasa, publica en Pages.

La URL de la API sale de la variable del repositorio **`ADMIN_API_URL`**, que
debe ser https. Está en *Settings › Secrets and variables › Actions ›
Variables*, y [`scripts/preparar-sitio.mjs`](scripts/preparar-sitio.mjs) la
añade al final de `js/config.js`.

- **Sin la variable:** el ingreso avisa que falta configurar la API.
- **En la API:** el dominio de Pages debe estar en `CLIENT_ORIGIN`, por CORS.

### También en Netlify

El panel está publicado **también en Netlify**:
<https://comercial-elite-adm.netlify.app/>. Lo configura
[`netlify.toml`](netlify.toml): conectar el repositorio y definir
`ADMIN_API_URL` como variable de entorno. No hace falta ninguna regla de
redirección, porque el router es por hash.

**Los dos despliegues corren el mismo guion** (`npm run build && npm run
preparar-sitio`), y eso no es casualidad: antes había dos recetas para escribir
la misma URL —un `printf` en el workflow y un `node -e` aquí— y la de Netlify
estaba rota (comillas invertidas que la shell interpretaba como sustitución de
comandos). El sitio daba 404 mientras Pages publicaba sin problemas, así que el
fallo no se veía por ningún lado. Una receta, un resultado.

> El dominio de Netlify también tiene que estar en `CLIENT_ORIGIN` de la API, o
> el navegador bloquea las peticiones por CORS.

> El despliegue del proyecto completo y los criterios del RDA 3 están en
> [Backend-RDA2 › docs/RDA3.md](https://github.com/macalderonr07/Backend-RDA2/blob/main/docs/RDA3.md).
