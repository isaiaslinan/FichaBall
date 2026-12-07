// =====================================================================
// CONFIGURACIÓN DE FICHABALL
// Todo lo que cambia entre tu computadora y la página real vive aquí, en un solo lugar.
// Este archivo es público (lo descarga cualquier visitante): NUNCA pongas claves secretas.
// Las claves secretas del backend se guardan en el servidor, no en el sitio.
// =====================================================================

const CONFIG = {
    // "local"  = maqueta: los datos se guardan en este navegador (js/almacen.js).
    // "remoto" = con backend: ver docs/BACKEND.md para conectar el controlador de datos.
    modo: "local",
    sitio: "https://fichaball.pe",
    // Dirección de tu backend y su clave PÚBLICA (la "anon" de Supabase), cuando exista.
    apiUrl: "",
    apiClavePublica: "",
    // Google Analytics: vacío = no se carga nada. Ejemplo: "G-ABC123XYZ"
    googleAnalyticsId: "",
    // Número de Yape de FichaBall para que los locales paguen su suscripción.
    yapeFichaball: "941 336 811",
    // Las horas de las canchas son hora de Perú; el servidor debe calcular "hoy" con esta zona.
    zonaHoraria: "America/Lima",
};
