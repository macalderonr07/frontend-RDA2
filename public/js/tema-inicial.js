// js/tema-inicial.js — se ejecuta antes de pintar la pagina: aplica el tema
// guardado o, si no hay, el del sistema (prefers-color-scheme). Script clasico
// (no modulo) para que corra de inmediato en el <head>.
(function () {
  // localStorage puede estar bloqueado (modo privado, politica del navegador):
  // si falla, se sigue con el tema del sistema.
  let guardado;
  try {
    guardado = window.localStorage.getItem("ce_admin_tema");
  } catch {
    guardado = null;
  }
  const oscuro = guardado ? guardado === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-bs-theme", oscuro ? "dark" : "light");
})();
