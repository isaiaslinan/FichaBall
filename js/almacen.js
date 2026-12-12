// =====================================================================
// CAPA DE DATOS DE FICHABALL
// Es la ÚNICA puerta de entrada al almacenamiento: ningún otro archivo toca
// localStorage ni sessionStorage directamente. Hoy guarda en el navegador (maqueta).
// Para conectar un backend se cambia el "controlador" de abajo y el resto del sitio
// no se entera. Guía completa: docs/BACKEND.md
// =====================================================================

const Almacen = (() => {
    // ---------- Registro de colecciones ----------
    // clave del navegador → qué es y dónde vive en la base de datos real (ver docs/esquema.sql).
    //   negocio:     datos de FichaBall; en producción viven en la base de datos y los valida el servidor.
    //   dispositivo: preferencias de ESTE equipo; se quedan en el navegador aunque haya backend.
    const COLECCIONES = {
        fichaball_usuarios:         { tipo: "negocio",     tabla: "perfiles",          nota: "cuentas; la contraseña la maneja Supabase Auth, nunca el navegador" },
        fichaball_locales:          { tipo: "negocio",     tabla: "locales",           nota: "cambios del dueño sobre cada local (canchas, tarifas, ofertas, fotos)" },
        fichaball_locales_eliminados: { tipo: "negocio",   tabla: "locales",           nota: "locales borrados por el admin (en producción: estado = 'eliminado')" },
        fichaball_eventos:          { tipo: "negocio",     tabla: "eventos",           nota: "campeonatos publicados por los locales" },
        fichaball_reservas:         { tipo: "negocio",     tabla: "reservas",          nota: "reservas y bloqueos manuales; el servidor evita la doble reserva" },
        fichaball_bloqueos:         { tipo: "negocio",     tabla: "bloqueos_celular",  nota: "celulares bloqueados por cada local" },
        fichaball_reportes:         { tipo: "negocio",     tabla: "reportes",          nota: "reportes de clientes y locales para el admin" },
        fichaball_reclamos:         { tipo: "negocio",     tabla: "reclamos",          nota: "Libro de Reclamaciones" },
        fichaball_mensajes:         { tipo: "negocio",     tabla: "mensajes_contacto", nota: "formulario de contacto" },
        fichaball_equipos:          { tipo: "negocio",     tabla: "equipos",           nota: "equipos y sus integrantes" },
        fichaball_retos:            { tipo: "negocio",     tabla: "retos",             nota: "retos entre equipos y sus resultados" },
        fichaball_avisos:           { tipo: "negocio",     tabla: "notificaciones",    nota: "avisos por correo, web y push" },
        fichaball_metricas:         { tipo: "negocio",     tabla: "analitica",         nota: "eventos de uso para el panel del admin" },
        fichaball_ajustes:          { tipo: "negocio",     tabla: "ajustes",           nota: "parámetros que cambia el admin (precios de planes, plazos)" },
        fichaball_listas:           { tipo: "negocio",     tabla: "catalogos",         nota: "distritos y deportes" },
        fichaball_sesion:           { tipo: "dispositivo", tabla: null,                nota: "quién tiene la sesión abierta (en producción: el token de Supabase Auth)" },
        fichaball_cookies:          { tipo: "dispositivo", tabla: null,                nota: "si aceptó las cookies de analítica" },
        fichaball_contacto:         { tipo: "dispositivo", tabla: null,                nota: "cuántos mensajes envió hoy desde este equipo (el servidor debe repetir el límite)" },
        fichaball_musica:           { tipo: "dispositivo", tabla: null,                nota: "si apagó la música de fondo (solo esta pestaña)" },
        fichaball_tema:             { tipo: "dispositivo", tabla: null,                nota: "modo claro u oscuro elegido en este equipo" },
        fichaball_musica_t:         { tipo: "dispositivo", tabla: null,                nota: "segundo por el que iba la música (solo esta pestaña)" },
    };

    // ---------- Controlador local: guarda en este navegador ----------
    // Contrato que debe cumplir cualquier controlador (síncrono, porque todo el sitio lee de forma síncrona):
    //   leer(clave, vacio)  → el valor guardado, o `vacio` si no hay
    //   guardar(clave, v)   → true si se guardó, false si no se pudo (sin espacio, sin red…)
    //   borrar(clave)
    //   alCambiar(claves, aviso) → llama a aviso(clave) cuando otra pestaña / otro usuario cambia esos datos
    const local = {
        leer(clave, vacio) {
            try { return JSON.parse(localStorage.getItem(clave)) ?? vacio; } catch { return vacio; }
        },
        guardar(clave, valor) {
            try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; }
        },
        borrar(clave) {
            try { localStorage.removeItem(clave); } catch { /* sin almacenamiento */ }
        },
        alCambiar(claves, aviso) {
            window.addEventListener("storage", (e) => {
                if (e.key && (!claves || claves.includes(e.key))) aviso(e.key);
            });
        },
    };

    // Preferencias de este equipo: SIEMPRE locales, aunque más adelante haya backend.
    const dispositivo = {
        ...local,
        // valores de texto simple (la música guarda "si" / "no" sin comillas)
        leerTexto(clave) { try { return localStorage.getItem(clave); } catch { return null; } },
        guardarTexto(clave, valor) { try { localStorage.setItem(clave, valor); } catch { /* sin permiso: no pasa nada */ } },
        // valores que solo duran mientras la pestaña está abierta
        leerPestana(clave) { try { return sessionStorage.getItem(clave); } catch { return null; } },
        guardarPestana(clave, valor) { try { sessionStorage.setItem(clave, valor); } catch { /* nada */ } },
    };

    let controlador = local;
    return {
        colecciones: COLECCIONES,
        dispositivo,
        // datos del negocio: pasan por el controlador activo
        leer: (clave, vacio) => controlador.leer(clave, vacio),
        guardar: (clave, valor) => controlador.guardar(clave, valor),
        borrar: (clave) => controlador.borrar(clave),
        alCambiar: (claves, aviso) => controlador.alCambiar(claves, aviso),
        // para conectar un backend: Almacen.usarControlador(miControladorRemoto) antes de cargar el resto
        usarControlador(nuevo) {
            for (const m of ["leer", "guardar", "borrar", "alCambiar"]) {
                if (typeof nuevo?.[m] !== "function") throw new Error(`El controlador de datos no tiene «${m}»`);
            }
            controlador = nuevo;
        },
        // resuelve cuando los datos están listos; un controlador remoto lo usa para precargar antes de dibujar
        listo: Promise.resolve(),
    };
})();

// =====================================================================
// MIGRACIÓN DE DATOS: al cambiar el nombre a FichaBall, las claves guardadas en el navegador
// pasaron de "fuchiball_…" a "fichaball_…". Esto copia lo que ya había para no perder cuentas,
// reservas ni ajustes. Corre una sola vez, antes que todo lo demás.
// =====================================================================
(() => {
    for (const almacen of ["localStorage", "sessionStorage"]) {
        try {
            const a = window[almacen];
            Object.keys(a).filter((k) => k.startsWith("fuchiball_")).forEach((vieja) => {
                const nueva = "fichaball_" + vieja.slice("fuchiball_".length);
                if (a.getItem(nueva) === null) a.setItem(nueva, a.getItem(vieja));
                a.removeItem(vieja);
            });
        } catch { /* sin permiso de almacenamiento: no pasa nada */ }
    }
})();

// Modo claro u oscuro elegido en este equipo: se aplica apenas carga este archivo
// (va en el <head> de cada página) para que la página no parpadee al abrir.
// Tema: el que eligió la persona; si nunca eligió, el mismo modo que su celular o computadora
function temaInicial() {
    const elegido = Almacen.dispositivo.leerTexto("fichaball_tema");
    if (elegido === "claro" || elegido === "oscuro") return elegido;
    return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "claro" : "oscuro";
}
if (temaInicial() === "claro") document.documentElement.dataset.tema = "claro";
