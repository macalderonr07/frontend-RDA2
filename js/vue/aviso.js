// js/vue/aviso.js
// La zona de alertas de una pantalla.
//
// Reglas, que son las mismas que tenia zonaAlertas() en la version anterior y
// que conviene que sigan siendo UNA sola implementacion:
//
//  - UNA alerta a la vez: cada mensaje reemplaza al anterior. Si se apilaran,
//    el usuario acabaria con tres carteles de cosas que ya leyo y el ultimo
//    —el que importa— seria el menos visible.
//  - Un exito se ANUNCIA ademas en la region aria-live: el cartel aparece
//    arriba y quien usa un lector de pantalla puede tener el foco abajo, en el
//    boton que acaba de pulsar, asi que si no se anuncia no se entera de nada.
//  - Un error NO se anuncia por esa region: el componente Alerta ya le pone
//    role="alert", que es lo que un lector interrumpe para leer. Anunciarlo las
//    dos veces lo diria dos veces.
//  - El titulo por defecto de un error es el mismo en toda la aplicacion, para
//    que un fallo se lea igual en compras que en ventas.
import { ref } from "vue";
import { anunciar } from "../core/dom.js";

export function usarAviso() {
    const aviso = ref(null);
    const avisar = {
        exito(mensaje) {
            aviso.value = { tipo: "success", mensaje, titulo: null };
            anunciar(mensaje);
        },
        error(e, titulo = "No se pudo completar la acción") {
            aviso.value = { tipo: "danger", mensaje: e?.message ?? String(e), titulo };
        },
        info(mensaje) {
            aviso.value = { tipo: "info", mensaje, titulo: null };
        },
        limpiar() {
            aviso.value = null;
        },
    };
    // `aviso` aparte para que la plantilla lo use directo (<Alerta v-if="aviso">):
    // un ref dentro de un objeto plano no se desenvuelve solo en la plantilla.
    return { aviso, avisar };
}
