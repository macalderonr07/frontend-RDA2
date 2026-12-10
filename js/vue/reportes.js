// js/vue/reportes.js
// Lo que los reportes necesitan y no es un componente: formato por tipo de
// columna, los atajos de periodo, el periodo que viene en la URL y el CSV.
// Todo se decide con los METADATOS que manda la API (cada columna dice su
// tipo), asi un reporte nuevo no necesita una pantalla nueva.
import { formato } from "../core/dom.js";

const mesAnio = new Intl.DateTimeFormat("es-EC", { month: "long", year: "numeric" });
const diaMes = new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "short" });

export function valorPorTipo(tipo, v, { agrupar } = {}) {
    if (v === null || v === undefined || v === "") return "—";
    if (tipo === "dinero") return formato.dinero(v);
    if (tipo === "numero") return formato.numero(v);
    if (tipo === "porcentaje") return `${formato.numero(v)} %`;
    if (tipo === "fecha") {
        if (agrupar === "mes") return mesAnio.format(new Date(v));
        if (agrupar === "semana") return `Semana del ${diaMes.format(new Date(v))}`;
        return formato.fecha(v);
    }
    return String(v);
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function atajosPeriodo(hoy = new Date()) {
    const d = (y, m, dia) => new Date(y, m, dia);
    const y = hoy.getFullYear();
    const m = hoy.getMonth();
    const restar = (n) => new Date(hoy.getTime() - n * 864e5);
    return {
        "7": { texto: "Últimos 7 días", desde: iso(restar(6)), hasta: iso(hoy) },
        "30": { texto: "Últimos 30 días", desde: iso(restar(29)), hasta: iso(hoy) },
        mes: { texto: "Este mes", desde: iso(d(y, m, 1)), hasta: iso(hoy) },
        anterior: { texto: "Mes anterior", desde: iso(d(y, m - 1, 1)), hasta: iso(d(y, m, 0)) },
        anio: { texto: "Este año", desde: iso(d(y, 0, 1)), hasta: iso(hoy) },
    };
}

/** El periodo vive en la URL (#/reportes?desde=...&hasta=...): el enlace se puede compartir. */
export function periodoDeUrl(consulta) {
    const porDefecto = atajosPeriodo()["30"];
    return {
        desde: consulta?.get?.("desde") || porDefecto.desde,
        hasta: consulta?.get?.("hasta") || porDefecto.hasta,
        agrupar: consulta?.get?.("agrupar") || undefined,
    };
}

export const aQuery = (p) => `?${new URLSearchParams(Object.entries(p).filter(([, v]) => v)).toString()}`;

/** Columnas de un reporte en el formato que espera Tabla.vue. */
export const columnasDeReporte = (columnas, agrupar) =>
    columnas.map((c) => ({
        titulo: c.titulo,
        clave: c.clave,
        numerica: ["dinero", "numero", "porcentaje"].includes(c.tipo),
        tipoOrden: c.tipo === "fecha" ? "fecha" : ["dinero", "numero", "porcentaje"].includes(c.tipo) ? "numero" : "texto",
        valor: (f) => valorPorTipo(c.tipo, f[c.clave], { agrupar }),
    }));

/** CSV separado por ; (Excel en español), armado en el navegador con lo ya cargado. */
export function descargarCsv(nombre, columnas, filas) {
    const celda = (v) => {
        const s = v === null || v === undefined ? "" : String(v);
        return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lineas = [columnas.map((c) => celda(c.titulo)).join(";"), ...filas.map((f) => columnas.map((c) => celda(f[c.clave])).join(";"))];
    // El BOM es lo que hace que Excel abra las tildes bien
    // El BOM (\uFEFF) va primero para que Excel abra el CSV como UTF-8: sin el,
    // las tildes y las eñes salen rotas.
    const blob = new Blob([`\uFEFF${lineas.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${nombre}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
