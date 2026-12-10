// js/config.js — configuracion del despliegue (se carga antes que la app).
// En desarrollo no hace falta: la app usa http://localhost:5070/api/v1.
// Al publicar (GitHub Pages o Netlify), scripts/preparar-sitio.mjs le AÑADE al
// final de este archivo la linea con la URL de la API, tomada de la variable
// ADMIN_API_URL del despliegue. Estos comentarios se quedan; lo que manda es la
// ultima asignacion, que queda asi:
//   window.ADMIN_API_URL = "https://api-admin.ejemplo.com/api/v1";
// Direccion de la tienda (enlace "Ir a la tienda en línea"). Opcional: en
// localhost se usa el puerto 8080 y publicado, la tienda en GitHub Pages.
//   window.TIENDA_URL = "https://tienda.ejemplo.com/";
