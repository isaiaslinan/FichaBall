// =====================================================================
// FUNCIONES COMUNES DE FICHABALL (las usan todas las páginas)
// =====================================================================

const PLAZO_APARTADO_MIN = 15;   // RN-05
const MAX_HORAS_RESERVA = 3;     // RN-02 (horas en total por reserva, seguidas o separadas)
const MAX_PENDIENTES = 2;        // RN-09
const ANTICIPACION_MIN_H = 1;    // RN-04
const ANTICIPACION_MAX_DIAS = 14;

// Parámetros que el admin cambia desde su panel (02, sección 8).
// En la versión real se guardan en la tabla "settings" de la base de datos.
const AJUSTES_INICIALES = { lanzamientoFin: "2027-02-28", precioBasico: 49, precioPro: 99, diasGracia: 7, plazoDevolucionH: 72, plazoReservaRetoMin: 60, retoAnticipacionH: 3 };
const AJUSTES = { ...AJUSTES_INICIALES, ...leerJSON("fichaball_ajustes", {}) };

// Topes por plan (RN-15, RN-16, RN-42). Durante el lanzamiento todos usan los del plan Pro (RN-30).
const PLANES = {
    basico: { nombre: "Básico", precio: AJUSTES.precioBasico, fotos: 8, videos: 1, eventos: 1 },
    pro: { nombre: "Pro", precio: AJUSTES.precioPro, fotos: 15, videos: 3, eventos: 4 },
};
const MAX_ENCARGADOS = 2;
const LANZAMIENTO_FIN = AJUSTES.lanzamientoFin;
const DIAS_SUSCRIPCION = 30;       // RN-31
const MAX_FALTAS = 3;              // RN-11: faltas en 90 días que bloquean un celular en un local
const MAX_REPORTES_SEMANA = 5;     // RN-44
const enLanzamiento = () => hoyISO() <= LANZAMIENTO_FIN;

// Dirección oficial de la web (cámbiala cuando compres el dominio) y código de Google Analytics.
// Mientras GOOGLE_ANALYTICS_ID esté vacío no se carga nada de Google.
const SITIO = CONFIG.sitio;
const GOOGLE_ANALYTICS_ID = CONFIG.googleAnalyticsId; // se cambia en js/config.js
const topesDe = (local) => PLANES[enLanzamiento() ? "pro" : local.plan || "basico"];

// ---------- Formatos ----------
const FORMATO_SOLES = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

function soles(monto) {
    return FORMATO_SOLES.format(monto);
}

function horaTexto(h) {
    if (h === 24 || h === 0) return "12:00 a. m.";
    const sufijo = h < 12 ? "a. m." : "p. m.";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:00 ${sufijo}`;
}

function rangoTexto(desde, hasta) {
    return `${horaTexto(desde)} – ${horaTexto(hasta)}`;
}

// Horas de una reserva. Puede ser un rango seguido (desde–hasta) o varias horas sueltas (r.horas),
// por ejemplo una en la mañana y otra en la noche.
function horasDeReserva(r) {
    if (Array.isArray(r.horas) && r.horas.length) return [...r.horas].sort((a, b) => a - b);
    return Array.from({ length: Math.max(r.hasta - r.desde, 0) }, (_, n) => r.desde + n);
}

// "9:00 a. m. – 10:00 a. m. y 9:00 p. m. – 10:00 p. m." (junta las horas que van seguidas)
function textoHoras(r) {
    const bloques = [];
    horasDeReserva(r).forEach((h) => {
        const ultimo = bloques[bloques.length - 1];
        if (ultimo && h === ultimo[1]) ultimo[1] = h + 1;
        else bloques.push([h, h + 1]);
    });
    return bloques.map(([d, h]) => rangoTexto(d, h)).join(" y ");
}

const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

function fechaISO(d) {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${dia}`;
}

function desdeISO(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d);
}

function hoyISO() {
    return fechaISO(new Date());
}

function sumarDias(iso, n) {
    const d = desdeISO(iso);
    d.setDate(d.getDate() + n);
    return fechaISO(d);
}

function fechaTexto(iso) {
    const d = desdeISO(iso);
    const hoy = hoyISO();
    if (iso === hoy) return "Hoy";
    if (iso === sumarDias(hoy, 1)) return "Mañana";
    return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
}

// ---------- Celular (se normaliza a 9 dígitos que empiezan con 9) ----------
function normalizarCelular(texto) {
    let n = String(texto).replace(/\D/g, "");
    if (n.length === 11 && n.startsWith("51")) n = n.slice(2);
    return /^9\d{8}$/.test(n) ? n : null;
}

// ---------- Locales y canchas ----------
// Busca también entre locales suspendidos u ocultos: sus reservas confirmadas se mantienen (RN-14)
function buscarLocal(id) {
    return TODOS_LOS_LOCALES.find((l) => l.id === id);
}

// ---------- Suscripción del local (RN-30 a RN-33) ----------
// Si nunca pagó, su plazo vence al terminar el lanzamiento
const finSuscripcion = (l) => l.vence || LANZAMIENTO_FIN;

function estadoSuscripcion(l) {
    if (enLanzamiento()) return "lanzamiento";
    const fin = finSuscripcion(l);
    if (hoyISO() <= fin) return diasDesdeHoy(fin) <= 7 ? "por_vencer" : "vigente";
    if (hoyISO() <= sumarDias(fin, AJUSTES.diasGracia)) return "gracia";
    return "vencida";
}

const NOMBRES_SUSCRIPCION = { lanzamiento: "Lanzamiento gratis", vigente: "Vigente", por_vencer: "Por vencer", gracia: "En gracia", vencida: "Vencida (oculto)" };

// Local verificado: tiene al menos un pago aprobado y está al día o en gracia. Se calcula, no se marca a mano.
function esVerificado(l) {
    return !enLanzamiento() && (l.pagos || []).some((p) => p.estado === "aprobado") && estadoSuscripcion(l) !== "vencida";
}

// Un local suspendido por el admin u oculto por falta de pago no aparece en la web (RN-14, RN-32)
function localVisible(l) {
    return (l.estado || "activo") === "activo" && estadoSuscripcion(l) !== "vencida";
}

function deportesDeLocal(local) {
    const set = new Set();
    local.canchas.forEach((c) => Object.keys(c.deportes).forEach((d) => set.add(d)));
    return [...set];
}

// Tarifa de un bloque (RF-19). Una franja sin "dias" vale para toda la semana (0 = domingo).
function precioHora(cancha, h, fecha) {
    const dia = fecha ? desdeISO(fecha).getDay() : null;
    const t = cancha.tarifas.find((t) => h >= t.desde && h < t.hasta && (dia === null || !t.dias || t.dias.includes(dia)));
    if (!t) return null;
    // oferta de un solo día que el dueño pone desde su agenda (cancha.ofertas: [{ fecha, desde, hasta, precio }])
    const o = fecha && cancha.ofertas?.find((o) => o.fecha === fecha && h >= o.desde && h < o.hasta);
    return o ? { ...t, precio: o.precio, promo: true, oferta: true } : t;
}

function precioDesde(local, deporte) {
    let min = Infinity;
    local.canchas.forEach((c) => {
        if (deporte && !c.deportes[deporte]) return;
        c.tarifas.forEach((t) => (min = Math.min(min, t.precio)));
    });
    return min;
}

function tienePromo(local) {
    return local.canchas.some((c) => c.tarifas.some((t) => t.promo));
}

// ---------- Reservas guardadas en este navegador (maqueta) ----------
// En la versión real esto vive en la base de datos y lo valida el servidor (RN-03).
function leerReservas() {
    return leerJSON("fichaball_reservas", []);
}

function guardarReservas(lista) {
    guardarJSON("fichaball_reservas", lista); // si no se pudo guardar, la maqueta sigue funcionando sin recordarla
}

// Las "tareas programadas" de la maqueta. En la versión real las hace el servidor cada minuto.
// RN-05: apartada sin captura en 15 min → expirada
// RN-08: pendiente 2 h → recordatorio al dueño; pendiente al llegar la hora de inicio → expirada
function reservasActualizadas() {
    const ahora = Date.now();
    const lista = leerReservas();
    const vencidas = [];
    let cambio = false;
    lista.forEach((r) => {
        const inicio = desdeISO(r.fecha).setHours(r.desde);
        if ((r.estado === "apartada" && ahora > r.vence) || (r.estado === "pendiente" && ahora >= inicio)) {
            r.historial = [...(r.historial || []), { de: r.estado, a: "expirada", quien: "Sistema", motivo: r.estado === "apartada" ? "Sin captura en 15 min" : "El local no respondió a tiempo", cuando: ahora }];
            vencidas.push({ r, de: r.estado });
            r.estado = "expirada";
            cambio = true;
        } else if (r.estado === "confirmada" && r.correo && !r.recordadoCliente && ahora >= inicio - 2 * 3600000 && ahora < inicio) {
            // RF-35: recordatorio por correo 2 horas antes del partido
            r.recordadoCliente = true;
            cambio = true;
            notificar(r.correo, `⏰ Hoy juegas a las ${horaTexto(r.desde)} en ${buscarLocal(r.localId)?.nombre} (${r.canchaNombre}). ¡Llega unos minutos antes!`, { enlace: `reserva.html?codigo=${r.codigo}`, canales: ["correo"] });
        } else if (r.estado === "pendiente" && !r.recordado && ahora - r.enviada > 2 * 3600000) {
            r.recordado = true;
            cambio = true;
            notificar(`local:${r.localId}`, `Recuerda: ${r.nombre} espera que confirmes su reserva de las ${horaTexto(r.desde)} (${fechaTexto(r.fecha)}).`, { enlace: "panel.html#pendientes", canales: ["push", "correo"] });
        }
    });
    if (cambio) guardarReservas(lista);
    vencidas.forEach(({ r, de }) => avisarCambio(r, de, "expirada", lista));
    return lista;
}

function buscarReserva(codigo) {
    return reservasActualizadas().find((r) => r.codigo === codigo.toUpperCase());
}

// Cuánto cuesta una reserva y cuánto se paga ahora por Yape (RN-12). La pantalla la usa para mostrar el resumen
// y apartarReserva la usa para guardar. En producción el servidor calcula esto: nunca se confía en el navegador.
function calcularMontosReserva(local, cancha, fecha, horas) {
    const total = horas.reduce((s, h) => s + precioHora(cancha, h, fecha).precio, 0);
    const adelanto = Math.ceil((total * local.adelanto) / 100);
    return { total, adelanto, saldo: total - adelanto };
}

// Aparta una reserva de cliente. ES EL ÚNICO PUNTO por donde nace una reserva (RN-02, RN-03, RN-09, RN-10).
// Devuelve { ok: true, reserva } o { ok: false, motivo } con motivo: sin_horas | celular_bloqueado |
// limite_pendientes | hora_ocupada.
// EN PRODUCCIÓN esto pasa a ser POST /reservas: el servidor repite todas estas comprobaciones dentro de una
// transacción (para que dos personas no puedan apartar la misma hora al mismo tiempo) y responde lo mismo.
function apartarReserva({ local, cancha, fecha, horas, nombre, celular, reto = null }) {
    if (!horas.length) return { ok: false, motivo: "sin_horas" };
    // RN-10: un celular bloqueado en este local no puede reservar aquí (sí en otros)
    if (celularBloqueado(local.id, celular)) return { ok: false, motivo: "celular_bloqueado" };
    // RN-09: máximo 2 reservas apartadas o pendientes por celular
    const activas = reservasActualizadas().filter((r) => r.celular === celular && ["apartada", "pendiente"].includes(r.estado));
    if (activas.length >= MAX_PENDIENTES) return { ok: false, motivo: "limite_pendientes" };
    // RN-03: volver a comprobar que las horas siguen libres justo antes de apartar
    if (horas.some((h) => estadoBloque(cancha, fecha, h) !== "libre")) return { ok: false, motivo: "hora_ocupada" };

    const { total, adelanto, saldo } = calcularMontosReserva(local, cancha, fecha, horas);
    const ahora = Date.now();
    const reserva = {
        codigo: nuevoCodigo(),
        localId: local.id,
        canchaId: cancha.id,
        canchaNombre: cancha.nombre,
        fecha,
        desde: horas[0],
        hasta: horas[horas.length - 1] + 1,
        horas: [...horas], // las horas elegidas; pueden ser separadas
        total, adelanto, saldo,
        porcentaje: local.adelanto,
        nombre, celular,
        correo: usuarioActual()?.correo || null,
        terminos: { version: VERSION_TERMINOS, aceptado: new Date().toISOString() },
        estado: "apartada",
        creada: ahora,
        vence: ahora + PLAZO_APARTADO_MIN * 60 * 1000,
        retoId: reto?.id,
    };
    const lista = reservasActualizadas();
    lista.push(reserva);
    guardarReservas(lista);
    medir("reserva_iniciada", { local: local.id, valor: total });
    if (reto) {
        const retos = leerRetosGuardados();
        retos.find((x) => x.id === reto.id).reservaCodigo = reserva.codigo;
        guardarRetos(retos);
    }
    return { ok: true, reserva };
}

function nuevoCodigo() {
    const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let c = "FB-";
    for (let i = 0; i < 5; i++) c += letras[Math.floor(Math.random() * letras.length)];
    return c;
}

// Ocupación simulada de las demás personas (siempre igual para la misma cancha, día y hora).
function ocupacionSimulada(canchaId, fecha, h) {
    let hash = 0;
    const texto = canchaId + fecha + h;
    for (let i = 0; i < texto.length; i++) hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
    const n = hash % 10;
    if (n < 3) return "ocupada";
    if (n === 3) return "apartada";
    return "libre";
}

// Estado de un bloque horario: libre, apartada, ocupada o pasada (RF-04)
function estadoBloque(cancha, fecha, h) {
    const ahora = new Date();
    const minH = TODOS_LOS_LOCALES.find((l) => l.canchas.some((c) => c.id === cancha.id))?.anticipacionMin ?? ANTICIPACION_MIN_H;
    if (fecha === hoyISO() && h < ahora.getHours() + minH + (ahora.getMinutes() > 0 ? 1 : 0)) {
        return "pasada";
    }
    const mia = reservaEnBloque(cancha.id, fecha, h);
    if (mia) return mia.estado === "apartada" ? "apartada" : "ocupada";
    return ocupacionSimulada(cancha.id, fecha, h);
}

// Estados que ocupan la cancha (02, sección 5)
const ESTADOS_ACTIVOS = ["apartada", "pendiente", "confirmada", "bloqueo_manual"];

function reservaEnBloque(canchaId, fecha, h) {
    return reservasActualizadas().find(
        (r) => r.canchaId === canchaId && r.fecha === fecha && ESTADOS_ACTIVOS.includes(r.estado) && horasDeReserva(r).includes(h)
    );
}

function horasLibres(cancha, fecha, desde = 0, hasta = 24) {
    const libres = [];
    for (let h = Math.max(cancha.abre, desde); h < Math.min(cancha.cierra, hasta); h++) {
        if (precioHora(cancha, h, fecha) && estadoBloque(cancha, fecha, h) === "libre") libres.push(h);
    }
    return libres;
}

// Historial de cambios de estado (booking_events): quién, cuándo y por qué
function cambiarEstado(codigo, estado, quien, motivo = "", extra = {}) {
    const lista = reservasActualizadas();
    const r = lista.find((x) => x.codigo === codigo);
    if (!r) return null;
    const de = r.estado;
    r.historial = [...(r.historial || []), { de, a: estado, quien, motivo, cuando: Date.now() }];
    Object.assign(r, extra, { estado });
    guardarReservas(lista);
    avisarCambio(r, de, estado, lista, motivo);
    return r;
}

// Avisos de cada cambio de estado (02, sección 10)
function avisarCambio(r, de, estado, lista, motivo = "") {
    const local = buscarLocal(r.localId);
    if (!local) return;
    const alLocal = `local:${r.localId}`;
    const cuando = `(${fechaTexto(r.fecha).toLowerCase()}, ${horaTexto(r.desde)})`;
    const verReserva = `reserva.html?codigo=${r.codigo}`;
    const alCliente = (texto) => r.correo && notificar(r.correo, texto, { enlace: verReserva, canales: ["web", "correo"] });

    if (estado === "pendiente") medir("captura_subida", { local: r.localId });
    if (estado === "confirmada") medir("reserva_confirmada", { local: r.localId, valor: r.total });
    if (estado === "expirada" && de === "apartada") medir("abandono", { local: r.localId });
    if (estado === "pendiente") {
        notificar(alLocal, `Nueva reserva por confirmar: ${r.nombre}, ${r.canchaNombre} ${cuando}.`, { enlace: "panel.html#pendientes", canales: ["push", "web", "correo"], celular: r.celular });
        if (r.sospechosa) {
            notificar(alLocal, `⚠️ Reserva sospechosa de ${r.nombre}: su número de operación o su captura ya se usó antes.`, { enlace: "panel.html#pendientes", canales: ["push", "web"] });
            notificar("admin", `⚠️ Reserva sospechosa ${r.codigo} en ${local.nombre}.`, { enlace: "admin.html#reportes", canales: ["web"] });
        }
    }
    if (estado === "confirmada") alCliente(`¡${local.nombre} confirmó tu reserva ${cuando}!`);
    if (estado === "rechazada") alCliente(`${local.nombre} rechazó tu reserva ${cuando}. Motivo: ${motivo}`);
    if (estado === "expirada") {
        alCliente(`Tu reserva en ${local.nombre} ${cuando} venció${de === "apartada" ? " porque no se subió la captura a tiempo" : " porque el local no respondió a tiempo"}.`);
        if (de === "pendiente") notificar(alLocal, `La reserva de ${r.nombre} ${cuando} venció sin que la confirmaras.`, { canales: ["web", "correo"] });
    }
    if (estado === "cancelada" && r.canceladoPorCliente) {
        // Cancela el cliente: se avisa al dueño (la devolución depende de la política de su local, RN-13)
        notificar(alLocal, `${r.nombre} canceló su reserva ${cuando} (${r.canchaNombre}).${r.adelanto > 0 ? " Revisa tu política de cancelación para ver si corresponde devolver el adelanto." : ""}`, { enlace: "panel.html#agenda", canales: ["web", "correo"] });
    } else if (estado === "cancelada" && r.devolucion === "pendiente") {
        alCliente(`${local.nombre} canceló tu reserva ${cuando}. Motivo: ${motivo}. Te debe devolver ${soles(r.adelanto)} por Yape.`);
    } else if (estado === "cancelada" && de !== "apartada" && motivo) {
        alCliente(`${local.nombre} canceló tu reserva ${cuando}. Motivo: ${motivo}`);
    }
    if (r.retoId) retoPorReserva(r, estado);
    // RN-11: rechazos, apartados vencidos y no-shows cuentan como faltas
    if (estado === "rechazada" || estado === "no_show" || (estado === "expirada" && de === "apartada")) revisarFaltas(r.localId, r.celular, lista);
}

// ---------- Celulares bloqueados en un local (RF-39, RN-10, RN-11) ----------
const leerBloqueos = () => leerJSON("fichaball_bloqueos", []);
const guardarBloqueos = (lista) => guardarJSON("fichaball_bloqueos", lista);

// localId "*" = bloqueado por el admin en todo FichaBall
function celularBloqueado(localId, celular) {
    return leerBloqueos().find((b) => b.activo && b.celular === celular && (b.localId === localId || b.localId === "*")) || null;
}

function faltasDe(localId, celular, lista = leerReservas()) {
    const ultimoDesbloqueo = Math.max(0, ...leerBloqueos().filter((b) => b.localId === localId && b.celular === celular && b.desbloqueado).map((b) => b.desbloqueado));
    const desde = Math.max(Date.now() - 90 * 86400000, ultimoDesbloqueo);
    return lista.filter((r) =>
        r.localId === localId && r.celular === celular && (r.historial?.at(-1)?.cuando ?? r.creada) > desde &&
        (r.estado === "rechazada" || r.estado === "no_show" || (r.estado === "expirada" && !r.enviada))
    ).length;
}

function revisarFaltas(localId, celular, lista) {
    if (!celular || celularBloqueado(localId, celular) || faltasDe(localId, celular, lista) < MAX_FALTAS) return;
    guardarBloqueos([...leerBloqueos(), { localId, celular, motivo: `${MAX_FALTAS} faltas en 90 días`, automatico: true, activo: true, fecha: Date.now() }]);
    notificar(`local:${localId}`, `El celular ${celular} quedó bloqueado en tu local por ${MAX_FALTAS} faltas. Puedes desbloquearlo en Bloqueos.`, { enlace: "panel.html#bloqueos" });
}

// ---------- Reportes (RF-71, RN-44) ----------
const leerReportes = () => leerJSON("fichaball_reportes", []);
const guardarReportes = (lista) => guardarJSON("fichaball_reportes", lista);

function reportesDeLaSemana(autor) {
    return leerReportes().filter((x) => x.autor === autor && Date.now() - x.fecha < 7 * 86400000).length;
}

function crearReporte(datos) {
    const reporte = { id: `rep-${Date.now().toString(36)}`, estado: "abierto", fecha: Date.now(), ...datos };
    guardarReportes([reporte, ...leerReportes()]);
    notificar("admin", `Nuevo reporte: ${datos.motivo} (${datos.objetivoNombre}).`, { enlace: "admin.html#reportes", canales: ["web", "correo"] });
    return reporte;
}

// =====================================================================
// EQUIPOS Y RETOS (RF-40 a RF-48, RF-61 a RF-63, RF-66, RF-76 a RF-80, RN-18 a RN-27, RN-47 a RN-49, RN-62, RN-64)
// Maqueta: se guardan en este navegador. En la versión real viven en la base de datos y
// las tareas programadas (vencer, cancelar, pasar a jugado) las hace el servidor.
// =====================================================================
const MAX_RETOS_ABIERTOS = 2;      // RN-19
const MAX_RETOS_FALLIDOS = 2;      // RN-23
const SANCION_RETOS_DIAS = 7;      // RN-23
const RETO_CORTE_H = 2;            // RN-20: reservar a más tardar 2 h antes del partido
const MAX_PLANTEL = 20;            // RN-47
const ESPERA_CAMBIO_DIAS = 30;     // RN-49
const PLAZO_RESULTADO_H = 24;      // RF-62
const PLAZO_REPORTE_H = 48;        // RN-37: tiempo para reportar un resultado con el que no se está de acuerdo
const VENCE_INVITACION_DIAS = 7;   // RN-64
const GENEROS = ["Mujer", "Varón"];

const jugadoresDe = (formato) => parseInt(formato, 10);
const minPlantel = (deporte) => Math.min(...DEPORTES[deporte].formatos.map(jugadoresDe));
const inicioReto = (r) => desdeISO(r.fecha).setHours(r.hora);

const leerEquipos = () => leerJSON("fichaball_equipos", []);
const guardarEquipos = (lista) => guardarJSON("fichaball_equipos", lista);
const integrantesActivos = (eq) => eq.integrantes.filter((i) => i.estado === "aceptada" && !i.baja);

// Los retos de ejemplo de js/datos.js son de equipos inventados
function equipoDeEjemplo(id) {
    const r = RETOS.find((x) => `ej-${x.id}` === id);
    return r ? { id, nombre: r.equipo, deporte: r.deporte, categoria: r.categoria, distrito: r.distrito, integrantes: [], ejemplo: true } : null;
}
const buscarEquipo = (id) => leerEquipos().find((e) => e.id === id) || equipoDeEjemplo(id);

// RN-62: un reto suma puntos de temporada solo si todos los integrantes activos verificaron su correo
// y no hay invitaciones pendientes. Reservar y jugar retos no lo exige.
function equipoSumaPuntos(eq) {
    if (!eq || eq.ejemplo) return true;
    const usuarios = leerUsuarios();
    return !eq.integrantes.some((i) => !i.baja && i.estado === "pendiente") &&
        integrantesActivos(eq).every((i) => usuarios.find((u) => u.correo === i.correo)?.correoVerificado);
}

const leerRetosGuardados = () => leerJSON("fichaball_retos", []);
const guardarRetos = (lista) => guardarJSON("fichaball_retos", lista);

// Retos de ejemplo (siempre abiertos) + los que publican los clientes
function retosDeEjemplo() {
    return RETOS.map((r) => ({
        id: r.id, equipoId: `ej-${r.id}`, equipoNombre: r.equipo, creador: `ejemplo-${r.id}@fichaball.pe`,
        deporte: r.deporte, formato: r.formato, categoria: r.categoria, minMujeres: r.minMujeres || 0,
        fecha: sumarDias(hoyISO(), r.diasDesdeHoy), hora: r.hora, distrito: r.distrito, canchaPreferida: "",
        apuesta: r.apuesta, pagaCancha: r.pagaCancha, nivel: r.nivel, comentario: r.comentario, foto: r.foto || "", estado: "abierto", ejemplo: true,
    }));
}

function todosLosRetos() {
    const guardados = retosActualizados();
    return [...guardados, ...retosDeEjemplo().filter((e) => !guardados.some((g) => g.id === e.id))];
}

function avisarRetoA(r, quienes, texto, extra = {}) {
    const destinos = { creador: r.creador, rival: r.rivalCreador }[quienes] ? [{ creador: r.creador, rival: r.rivalCreador }[quienes]] : [r.creador, r.rivalCreador];
    destinos.filter((d) => d && !d.startsWith("ejemplo-")).forEach((d) => notificar(d, texto, { enlace: "equipos.html#mis-retos", canales: ["web", "correo"], ...extra }));
}

// Cambia el estado de un reto y lo deja en su historial
function cerrarReto(r, estado, motivo, canceladoPor = "") {
    r.historial = [...(r.historial || []), { de: r.estado, a: estado, motivo, cuando: Date.now() }];
    r.estado = estado;
    r.motivo = motivo;
    r.cerrado = Date.now();
    if (canceladoPor) r.canceladoPor = canceladoPor;
}

// Tareas programadas de los retos (02, sección 6)
function retosActualizados() {
    const ahora = Date.now();
    // primero las reservas: si alguna vence, sus avisos pueden cambiar retos
    const reservas = leerRetosGuardados().some((r) => r.reservaCodigo) ? reservasActualizadas() : [];
    const lista = leerRetosGuardados();
    let cambio = false;
    lista.forEach((r) => {
        const inicio = inicioReto(r);
        const reserva = r.reservaCodigo && reservas.find((x) => x.codigo === r.reservaCodigo);
        if (r.estado === "abierto" && ahora >= inicio - AJUSTES.retoAnticipacionH * 3600000) {
            cerrarReto(r, "expirado", "Nadie lo aceptó a tiempo");
            avisarRetoA(r, "creador", `Tu reto del ${fechaTexto(r.fecha).toLowerCase()} a las ${horaTexto(r.hora)} expiró: nadie lo aceptó a tiempo.`);
            cambio = true;
        } else if (r.estado === "aceptado" && reserva?.estado === "pendiente") {
            confirmarReto(r);
            cambio = true;
        } else if (r.estado === "aceptado" && ahora > r.limite) {
            // RF-44: el creador no reservó a tiempo → se cancela solo y la hora apartada se libera
            if (reserva?.estado === "apartada") {
                const lr = leerReservas();
                const x = lr.find((y) => y.codigo === reserva.codigo);
                x.historial = [...(x.historial || []), { de: "apartada", a: "cancelada", quien: "Sistema", motivo: "Venció el plazo del reto", cuando: ahora }];
                x.estado = "cancelada";
                guardarReservas(lr);
            }
            r.fallido = true;
            cerrarReto(r, "cancelado", "El creador no reservó la cancha a tiempo", "creador");
            avisarRetoA(r, "ambos", `El reto ${r.equipoNombre} vs ${r.rivalNombre} se canceló: no se reservó la cancha a tiempo.`);
            cambio = true;
        } else if (r.estado === "aceptado" && !r.aviso15 && r.limite - ahora < 15 * 60000) {
            r.aviso15 = true;
            avisarRetoA(r, "creador", `⏰ Te quedan menos de 15 minutos para reservar la cancha de tu reto contra ${r.rivalNombre}.`);
            cambio = true;
        } else if (r.estado === "confirmado" && reserva && ["rechazada", "expirada", "cancelada"].includes(reserva.estado)) {
            // RN-22: si la reserva del reto se cae, el reto se cancela
            cerrarReto(r, "cancelado", `La reserva de la cancha quedó ${reserva.estado}`);
            avisarRetoA(r, "ambos", `El reto ${r.equipoNombre} vs ${r.rivalNombre} se canceló: la reserva de la cancha quedó ${reserva.estado}.`);
            cambio = true;
        } else if (r.estado === "confirmado" && ahora >= inicio + 3600000) {
            cerrarReto(r, "jugado", "Pasó la hora del partido");
            if (reserva) notificar(`local:${reserva.localId}`, `Registra el resultado del reto ${r.equipoNombre} vs ${r.rivalNombre} (tienes ${PLAZO_RESULTADO_H} h).`, { enlace: "panel.html#retos", canales: ["push", "web", "correo"] });
            cambio = true;
        } else if (r.estado === "jugado" && !r.resultado && !r.aviso12 && reserva && ahora > inicio + 13 * 3600000) {
            r.aviso12 = true;
            notificar(`local:${reserva.localId}`, `Falta registrar el resultado del reto ${r.equipoNombre} vs ${r.rivalNombre}.`, { enlace: "panel.html#retos", canales: ["web", "correo"] });
            cambio = true;
        }
    });
    if (cambio) guardarRetos(lista);
    return lista;
}

// RN-22: el reto pasa a confirmado cuando su reserva llega a pendiente (captura subida)
function confirmarReto(r) {
    cerrarReto(r, "confirmado", "Cancha reservada");
    avisarRetoA(r, "ambos", `✅ Reto confirmado: ${r.equipoNombre} vs ${r.rivalNombre}, ${fechaTexto(r.fecha).toLowerCase()} a las ${horaTexto(r.hora)}. Ya pueden ver el contacto del otro equipo.`);
}

// Lo llama cambiarEstado cuando cambia una reserva hecha para un reto
function retoPorReserva(reserva, estado) {
    const lista = leerRetosGuardados();
    const r = lista.find((x) => x.id === reserva.retoId);
    if (!r) return;
    if (estado === "pendiente" && r.estado === "aceptado") confirmarReto(r);
    else if (["rechazada", "expirada", "cancelada"].includes(estado) && r.estado === "confirmado") {
        cerrarReto(r, "cancelado", `La reserva de la cancha quedó ${estado}`);
        avisarRetoA(r, "ambos", `El reto ${r.equipoNombre} vs ${r.rivalNombre} se canceló: la reserva de la cancha quedó ${estado}.`);
    } else return;
    guardarRetos(lista);
}

// RN-23: 2 retos cancelados por no reservar, o 1 no-show, en 30 días → 7 días sin publicar ni aceptar retos
function sancionHasta(correo) {
    const desde = Date.now() - 30 * 86400000;
    const lista = leerRetosGuardados();
    const fallidos = lista.filter((r) => r.fallido && r.creador === correo && r.cerrado > desde).map((r) => r.cerrado).sort((a, b) => a - b);
    const noShows = lista.filter((r) => r.resultadoEn > desde && ((r.resultado === "noshow_creador" && r.creador === correo) || (r.resultado === "noshow_rival" && r.rivalCreador === correo))).map((r) => r.resultadoEn);
    const eventos = [];
    if (fallidos.length >= MAX_RETOS_FALLIDOS) eventos.push(fallidos[fallidos.length - 1]);
    if (noShows.length) eventos.push(Math.max(...noShows));
    if (!eventos.length) return null;
    const hasta = Math.max(...eventos) + SANCION_RETOS_DIAS * 86400000;
    if (hasta <= Date.now()) return null;
    notificar(correo, `No puedes publicar ni aceptar retos hasta el ${new Date(hasta).toLocaleDateString("es-PE", { day: "numeric", month: "long" })} por retos no reservados o no-shows.`, { canales: ["web", "correo"], clave: `sancion-${correo}-${hasta}` });
    return hasta;
}

// Reputación del equipo (RF-47, RF-66): jugados, ganados, empatados, perdidos, cancelados y no-shows
function estadisticasEquipo(id) {
    const s = { jugados: 0, ganados: 0, empatados: 0, perdidos: 0, cancelados: 0, noShows: 0 };
    leerRetosGuardados().forEach((r) => {
        const soy = r.equipoId === id ? "creador" : r.rivalEquipoId === id ? "rival" : null;
        if (!soy) return;
        const otro = soy === "creador" ? "rival" : "creador";
        if (r.estado === "cancelado" && r.canceladoPor === soy) s.cancelados++;
        if (!r.resultado) return;
        if (r.resultado === `noshow_${soy}`) return void s.noShows++;
        s.jugados++;
        if (r.resultado === "empate") s.empatados++;
        else if (r.resultado === `gana_${soy}` || r.resultado === `noshow_${otro}`) s.ganados++;
        else s.perdidos++;
    });
    return s;
}

// RN-17 y RF-48: avisa a los clientes con un interés que coincide en distrito y deporte (y categoría, si la eligieron).
// La campana no tiene tope; los correos de alerta, máximo 3 por semana por cliente.
const MAX_ALERTAS_SEMANA = 3;

function alertarIntereses({ distrito, deporte, categoria, texto, enlace, excluir = "" }) {
    const semana = Date.now() - 7 * 86400000;
    const interesados = leerUsuarios().filter((u) =>
        u.rol === "cliente" && u.correo !== excluir &&
        (u.intereses || []).some((i) => i.distrito === distrito && i.deporte === deporte && (!i.categoria || i.categoria === categoria))
    );
    interesados.forEach((u) => {
        const correosSemana = leerAvisos().filter((a) => a.para === u.correo && a.clave.startsWith("alerta") && a.canales.includes("correo") && a.fecha > semana).length;
        notificar(u.correo, texto, { enlace, canales: correosSemana < MAX_ALERTAS_SEMANA ? ["web", "correo"] : ["web"], clave: `alerta-${Date.now()}-${u.correo}` });
    });
    return interesados.length;
}

// ---------- Avisos dentro de FichaBall: la campana 🔔 (RF-67, 02 sección 10) ----------
// "para": "local:<id>" (dueño y encargados), "admin" o el correo de un cliente.
// canales: "web" (campana), "push" (aviso en el celular) y "correo" (en la versión real lo envía Resend).
const leerAvisos = () => leerJSON("fichaball_avisos", []);

function notificar(para, texto, { enlace = "", canales = ["web"], clave = "", celular = "" } = {}) {
    if (!para) return;
    const lista = leerAvisos();
    if (clave && lista.some((a) => a.clave === clave)) return; // el mismo aviso programado no se repite
    lista.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), para, texto, enlace, canales, clave, celular, fecha: Date.now(), leido: false });
    guardarJSON("fichaball_avisos", lista.slice(0, 300));
    if (document.getElementById("campana")) pintarCampana();
}

function destinosDe(u) {
    if (!u) return [];
    if (u.rol === "admin") return ["admin"];
    if (esPersonalDeLocal(u)) return [`local:${u.localId}`];
    return [u.correo];
}

const avisosDe = (u) => leerAvisos().filter((a) => destinosDe(u).includes(a.para));

function marcarAvisosLeidos(u) {
    const mios = destinosDe(u);
    guardarJSON("fichaball_avisos", leerAvisos().map((a) => (mios.includes(a.para) ? { ...a, leido: true } : a)));
}

// ---------- Enlaces ----------
function enlaceComoLlegar(local) {
    return `https://www.google.com/maps/dir/?api=1&destination=${local.lat},${local.lng}`;
}

function enlaceWhatsApp(numero, mensaje) {
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

// Evita que un texto escrito por alguien se interprete como HTML.
function esc(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ---------- Tarjetas que se repiten en varias páginas ----------
// "foto" de ejemplo: un degradado con el color del local (luego serán fotos reales, RF-18)
function fotoLocal(local, clase = "") {
    // contenidoOculto: el admin ocultó las fotos y videos tras un reporte (RN-44)
    if (local.fotos?.length && !local.contenidoOculto) {
        return `<div class="foto ${clase}"><img src="${local.fotos[0]}" alt="Foto de ${esc(local.nombre)}"></div>`;
    }
    const deportes = deportesDeLocal(local);
    const icono = deportes.includes("Fútbol") ? "⚽" : deportes.includes("Vóley") ? "🏐" : "🏀";
    return `<div class="foto ${clase}" style="--color:${local.color}"><span>${icono}</span></div>`;
}

// RF-01: foto, distrito, deporte, precio desde, horas libres hoy, sello verificado
function tarjetaLocal(local, { deporte = "", fecha = hoyISO(), libres = null } = {}) {
    const etiquetas = [];
    if (local.destacado) etiquetas.push(`<span class="etiqueta etiqueta-destacado">Destacado</span>`);
    if (tienePromo(local)) etiquetas.push(`<span class="etiqueta etiqueta-promo">PROMO</span>`);
    const sello = local.verificado ? `<span class="verificado" title="Local verificado">✔ Verificado</span>` : "";
    const enlace = `local.html?id=${local.id}${deporte ? "&deporte=" + encodeURIComponent(deporte) : ""}&fecha=${fecha}`;

    let libresHtml = "";
    if (libres) {
        libresHtml = libres.length
            ? `<div class="horas-chip">${libres.slice(0, 4).map((h) => `<span>${horaTexto(h)}</span>`).join("")}${libres.length > 4 ? `<span>+${libres.length - 4}</span>` : ""}</div>`
            : `<p class="sin-horas">Sin horas libres ${fechaTexto(fecha).toLowerCase()}</p>`;
    }

    return `
        <a class="tarjeta" href="${enlace}">
            ${fotoLocal(local)}
            <div class="tarjeta-cuerpo">
                <div class="tarjeta-etiquetas">${etiquetas.join("")}</div>
                <h3>${esc(local.nombre)}</h3>
                <p class="tarjeta-dato">📍 ${esc(local.distrito)} · ${deportesDeLocal(local).join(", ")}</p>
                <p class="tarjeta-precio">Desde <strong>${soles(precioDesde(local, deporte))}</strong> / hora ${sello}</p>
                ${libresHtml}
            </div>
        </a>`;
}

const ICONO_DEPORTE = { "Fútbol": "⚽", "Vóley": "🏐", "Básquet": "🏀" };
const CLASE_DEPORTE = { "Fútbol": "futbol", "Vóley": "voley", "Básquet": "basquet" };

// Tarjeta de evento tipo cartel: el afiche del torneo manda (si el local no subió uno, se arma uno automático)
function tarjetaEvento(ev) {
    const local = buscarLocal(ev.local);
    const fecha = desdeISO(sumarDias(hoyISO(), ev.diasDesdeHoy));
    const mensaje = `Hola, quiero inscribir a mi equipo en "${ev.titulo}". Lo vi en FichaBall.`;
    const whatsapp = local?.whatsapp ? `https://wa.me/${local.whatsapp}?text=${encodeURIComponent(mensaje)}` : "";
    const afiche = ev.imagen
        ? `<img src="${esc(ev.imagen)}" alt="Afiche de ${esc(ev.titulo)}" loading="lazy" decoding="async">`
        : `<span class="afiche-auto afiche-${CLASE_DEPORTE[ev.deporte] || "futbol"}" aria-hidden="true">
               <span class="afiche-auto-icono">${ICONO_DEPORTE[ev.deporte] || "🏆"}</span>
               <strong>${esc(ev.titulo)}</strong>
           </span>`;
    return `
        <article class="evento evento-cartel">
            <button type="button" class="evento-afiche" ${ev.imagen ? `data-afiche="${esc(ev.imagen)}" data-titulo="${esc(ev.titulo)}" aria-label="Ver el afiche de ${esc(ev.titulo)}"` : `tabindex="-1" aria-hidden="true"`}>
                ${afiche}
                <span class="evento-fecha"><strong>${fecha.getDate()}</strong><span>${MESES[fecha.getMonth()]}</span></span>
                ${ev.imagen ? `<span class="evento-afiche-ver">🔍 Ver afiche</span>` : ""}
            </button>
            <div class="evento-cuerpo">
                <div class="tarjeta-etiquetas">
                    <span class="etiqueta">${ICONO_DEPORTE[ev.deporte] || "🏆"} ${esc(ev.deporte)}</span>
                    <span class="etiqueta">${esc(ev.categoria)}</span>
                </div>
                <h3>${esc(ev.titulo)}</h3>
                <p class="tarjeta-dato">📍 ${esc(local?.nombre || "")}, ${esc(local?.distrito || "")}</p>
                <p class="evento-descripcion">${esc(ev.descripcion)}</p>
                <div class="evento-pie">
                    <span class="evento-precio">Inscripción <strong>${ev.costo ? soles(ev.costo) : "Gratis"}</strong></span>
                    ${whatsapp ? `<a class="boton boton-chico" href="${whatsapp}" target="_blank" rel="noopener">Inscribirme</a>` : ""}
                </div>
            </div>
        </article>`;
}

// Visor del afiche en grande (eventos)
let visorAfiche = null;
function abrirAfiche(src, titulo) {
    let visor = visorAfiche;
    if (!visor) {
        visor = visorAfiche = document.createElement("dialog");
        visor.className = "visor-afiche";
        visor.addEventListener("click", (e) => {
            if (e.target === visor || e.target.closest("[data-cerrar-visor]")) visor.close();
        });
        document.body.appendChild(visor);
    }
    visor.innerHTML = `<img src="${esc(src)}" alt="Afiche de ${esc(titulo)}"><button type="button" class="boton boton-chico" data-cerrar-visor>Cerrar</button>`;
    visor.showModal();
}
document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-afiche]");
    if (b) abrirAfiche(b.dataset.afiche, b.dataset.titulo || "");
});

// ---------- Modo claro / oscuro (se recuerda en este equipo) ----------
// El <head> de cada página ya aplica el tema guardado antes de pintar (así no parpadea).
function aplicarTema(tema) {
    const claro = tema === "claro";
    if (claro) document.documentElement.dataset.tema = "claro";
    else delete document.documentElement.dataset.tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", claro ? "#ffffff" : "#0a0a0a");
    document.querySelectorAll(".tema-boton").forEach((b) => {
        b.textContent = claro ? "🌙" : "☀️";
        const texto = claro ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
        b.setAttribute("aria-label", texto);
        b.title = texto;
    });
}
(function ponerBotonTema() {
    // va al costado del logo FichaBall: se agrupan logo + botón para no mover el resto de la cabecera
    const marca = document.querySelector(".cabecera > .marca");
    if (marca && !document.querySelector(".cabecera .tema-boton")) {
        const grupo = document.createElement("div");
        grupo.className = "cabecera-marca";
        marca.replaceWith(grupo);
        grupo.append(marca);
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "tema-boton";
        boton.addEventListener("click", () => {
            const nuevo = document.documentElement.dataset.tema === "claro" ? "oscuro" : "claro";
            Almacen.dispositivo.guardarTexto("fichaball_tema", nuevo);
            aplicarTema(nuevo);
        });
        grupo.append(boton);
    }
    aplicarTema(temaInicial());
    // si cambia el modo del celular y la persona no eligió uno, la página lo sigue
    window.matchMedia?.("(prefers-color-scheme: light)").addEventListener?.("change", () => {
        if (!Almacen.dispositivo.leerTexto("fichaball_tema")) aplicarTema(temaInicial());
    });
})();

// ---------- Búsqueda rápida (texto + botones de deporte) en Canchas, Retos y Eventos ----------
const normalizarTexto = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// true si todas las palabras buscadas aparecen en alguno de los campos (sin importar tildes ni mayúsculas)
function coincideBusqueda(consulta, ...campos) {
    const palabras = normalizarTexto(consulta).trim().split(/\s+/).filter(Boolean);
    if (!palabras.length) return true;
    const texto = normalizarTexto(campos.flat(Infinity).join(" "));
    return palabras.every((p) => texto.includes(p));
}

// Conecta la barra y los botones con el selector de deporte de la página (#f-deporte)
function activarBusquedaRapida(alBuscar) {
    const caja = document.querySelector(".busqueda-rapida");
    if (!caja) return;
    const entrada = caja.querySelector("input[type=search]");
    const selector = document.querySelector("#f-deporte");
    const pintar = () => caja.querySelectorAll("[data-deporte]").forEach((b) => {
        const activo = b.dataset.deporte === (selector?.value || "");
        b.classList.toggle("activo", activo);
        b.setAttribute("aria-pressed", activo);
    });
    caja.addEventListener("click", (e) => {
        const b = e.target.closest("[data-deporte]");
        if (!b || !selector) return;
        selector.value = b.dataset.deporte;
        selector.dispatchEvent(new Event("change", { bubbles: true }));
        pintar();
    });
    selector?.addEventListener("change", pintar);
    entrada.addEventListener("input", alBuscar);
    pintar();
}

// ---------- Cuentas (maqueta: se guardan en este navegador) ----------
// En la versión real esto lo hace Supabase Auth, con contraseñas cifradas en el servidor (RNF-03).
const EDAD_MINIMA = 18;            // RN-59
const VERSION_TERMINOS = "2026-11"; // RN-45: se guarda qué versión aceptó cada persona

function leerJSON(clave, vacio) {
    return Almacen.leer(clave, vacio);
}

// Devuelve false si el navegador no pudo guardar (por ejemplo, sin espacio por muchas fotos)
function guardarJSON(clave, valor) {
    return Almacen.guardar(clave, valor);
}

// Achica una imagen para guardarla en la maqueta (en la versión real se sube a Supabase Storage)
async function reducirImagen(archivo, ancho = 420, calidad = 0.7) {
    try {
        const img = await createImageBitmap(archivo);
        const escala = Math.min(1, ancho / img.width);
        const lienzo = document.createElement("canvas");
        lienzo.width = Math.round(img.width * escala);
        lienzo.height = Math.round(img.height * escala);
        lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
        return lienzo.toDataURL("image/jpeg", calidad);
    } catch {
        return null;
    }
}

const leerUsuarios = () => leerJSON("fichaball_usuarios", []);
const guardarUsuarios = (lista) => guardarJSON("fichaball_usuarios", lista);

function usuarioActual() {
    const correo = Almacen.dispositivo.leer("fichaball_sesion", null);
    const u = correo ? leerUsuarios().find((x) => x.correo === correo) || null : null;
    // RN-42: un encargado pausado, eliminado, o de un local suspendido u oculto pierde el acceso al instante
    if (u?.rol === "encargado") {
        const local = buscarLocal(u.localId);
        if (u.estado === "pausado" || !local || !localVisible(local)) return null;
    }
    return u;
}

function iniciarSesion(correo) {
    Almacen.dispositivo.guardar("fichaball_sesion", correo);
}

function cerrarSesion() {
    Almacen.dispositivo.borrar("fichaball_sesion");
}

function actualizarUsuario(cambios) {
    const lista = leerUsuarios();
    const u = lista.find((x) => x.correo === usuarioActual()?.correo);
    if (!u) return;
    Object.assign(u, cambios);
    guardarUsuarios(lista);
}

function edadDesde(fechaNacimiento) {
    const nac = desdeISO(fechaNacimiento);
    const hoy = new Date();
    let edad = hoy.getFullYear() - nac.getFullYear();
    if (hoy.getMonth() < nac.getMonth() || (hoy.getMonth() === nac.getMonth() && hoy.getDate() < nac.getDate())) edad--;
    return edad;
}

// Huella de la contraseña para no guardarla tal cual (solo para la maqueta)
async function huellaClave(texto) {
    if (window.crypto?.subtle) {
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
        return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 2166136261;
    for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return "fnv-" + h;
}

// Cuentas de prueba del dueño y su encargado. En la versión real el dueño lo crea el admin (RF-25)
// y el encargado lo crea el dueño desde su panel (RF-69).
const CUENTAS_DEMO = [
    { nombre: "Admin FichaBall", correo: "admin@fichaball.pe", clave: "admin1234", rol: "admin" },
    { nombre: "Juan Pérez", correo: "dueno@fichaball.pe", clave: "dueno1234", rol: "dueno", localId: "la-bombonera" },
    { nombre: "Pedro Ramos", correo: "encargado@fichaball.pe", clave: "encargado1234", rol: "encargado", localId: "la-bombonera" },
    { nombre: "Rosa Medina", correo: "golazo@fichaball.pe", clave: "golazo1234", rol: "dueno", localId: "el-golazo-supe" },
    { nombre: "Carlos Mendoza", correo: "cliente@fichaball.pe", clave: "cliente1234", rol: "cliente", celular: "941336811", nacimiento: "1995-06-15", terminos: { version: VERSION_TERMINOS, aceptado: "2026-11-01T00:00:00.000Z" } },
];

async function sembrarCuentasDemo() {
    const lista = leerUsuarios();
    const faltan = CUENTAS_DEMO.filter((d) => !lista.some((u) => u.correo === d.correo));
    if (!faltan.length) return;
    for (const d of faltan) {
        lista.push({ celular: "", ...d, clave: await huellaClave(d.clave), estado: "activo", correoVerificado: true, creado: new Date().toISOString(), favoritos: [], intereses: [] });
    }
    guardarUsuarios(lista);
}
const cuentasDemoListas = sembrarCuentasDemo();

const esPersonalDeLocal = (u) => u && (u.rol === "dueno" || u.rol === "encargado");
const panelDe = (u) => (u?.rol === "admin" ? "admin.html" : esPersonalDeLocal(u) ? "panel.html" : null);

// ---------- Cambios que hace el dueño desde su panel (maqueta) ----------
// Se guardan en este navegador y reemplazan los datos de ejemplo de ese local.
// En la versión real se guardan en la base de datos.
const leerLocalesEditados = () => leerJSON("fichaball_locales", {});
const leerEventosEditados = () => leerJSON("fichaball_eventos", {});

function guardarLocalEditado(local) {
    return guardarJSON("fichaball_locales", { ...leerLocalesEditados(), [local.id]: local });
}

function guardarEventosDeLocal(localId, eventos) {
    return guardarJSON("fichaball_eventos", { ...leerEventosEditados(), [localId]: eventos });
}

function diasDesdeHoy(iso) {
    return Math.round((desdeISO(iso) - desdeISO(hoyISO())) / 86400000);
}

// Locales creados por el admin (RF-25) y eliminados por el admin (RF-26)
const leerLocalesEliminados = () => leerJSON("fichaball_locales_eliminados", []);

// Todos los locales, también los suspendidos u ocultos. Los paneles trabajan con esta lista.
const TODOS_LOS_LOCALES = [];

(function aplicarCambiosDelDueno() {
    // Distritos y deportes que administra el admin (RF-28)
    const listas = leerJSON("fichaball_listas", null);
    if (listas) {
        DISTRITOS.splice(0, DISTRITOS.length, ...listas.distritos);
        Object.keys(DEPORTES).forEach((d) => delete DEPORTES[d]);
        Object.assign(DEPORTES, listas.deportes);
    }

    Object.values(leerLocalesEditados()).forEach((editado) => {
        const i = LOCALES.findIndex((l) => l.id === editado.id);
        if (i >= 0) LOCALES[i] = editado;
        else LOCALES.push(editado);
    });
    const eliminados = leerLocalesEliminados();
    for (let i = LOCALES.length - 1; i >= 0; i--) if (eliminados.includes(LOCALES[i].id)) LOCALES.splice(i, 1);

    // El sello verificado y el destacado se calculan, no se marcan a mano (RN-33, RN-35)
    LOCALES.forEach((l) => {
        l.verificado = esVerificado(l);
        l.destacado = l.verificado && l.plan === "pro";
    });
    TODOS_LOS_LOCALES.push(...LOCALES);

    // En las páginas públicas solo se muestran los locales activos y al día (RN-14, RN-32)
    if (!document.body?.hasAttribute("data-panel")) {
        for (let i = LOCALES.length - 1; i >= 0; i--) if (!localVisible(LOCALES[i])) LOCALES.splice(i, 1);
    }
    Object.entries(leerEventosEditados()).forEach(([localId, eventos]) => {
        for (let i = EVENTOS.length - 1; i >= 0; i--) if (EVENTOS[i].local === localId) EVENTOS.splice(i, 1);
        // RN-16: un evento se archiva solo al pasar su fecha
        eventos.forEach((ev) => {
            const dias = diasDesdeHoy(ev.fecha);
            if (dias >= 0) EVENTOS.push({ ...ev, diasDesdeHoy: dias });
        });
    });
    // Los eventos de un local que no se ve tampoco se muestran (RN-14)
    for (let i = EVENTOS.length - 1; i >= 0; i--) if (!LOCALES.some((l) => l.id === EVENTOS[i].local)) EVENTOS.splice(i, 1);
})();

// ---------- Analítica (RF-75) ----------
// Eventos: busqueda, vista_local, reserva_iniciada, captura_subida, reserva_confirmada, abandono.
// Se cuentan por día en este navegador (el admin los ve en Resumen) y, si la persona aceptó, van a Google Analytics.
const EVENTOS_ANALITICA = {
    busqueda: "Búsquedas",
    vista_local: "Vistas de locales",
    reserva_iniciada: "Reservas iniciadas",
    captura_subida: "Capturas subidas",
    reserva_confirmada: "Reservas confirmadas",
    abandono: "Abandonos (sin captura)",
};

function medir(evento, datos = {}) {
    const metricas = leerJSON("fichaball_metricas", {});
    const dia = (metricas[hoyISO()] ||= {});
    dia[evento] = (dia[evento] || 0) + 1;
    guardarJSON("fichaball_metricas", metricas);
    if (window.gtag) window.gtag("event", evento, datos);
}

// Google Analytics solo se carga con un código configurado y si la persona acepta (Ley 29733)
function iniciarAnalitica() {
    if (!GOOGLE_ANALYTICS_ID) return;
    const decision = Almacen.dispositivo.leer("fichaball_cookies", null);
    if (decision === "si") {
        const s = document.createElement("script");
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`;
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", GOOGLE_ANALYTICS_ID, { anonymize_ip: true });
        return;
    }
    if (decision === "no") return;
    document.body.insertAdjacentHTML("beforeend", `
        <div class="aviso-cookies" role="region" aria-label="Aviso de cookies">
            <p>Usamos Google Analytics para saber qué funciona y mejorar FichaBall. No vendemos tus datos. <a href="privacidad.html">Más información</a></p>
            <div class="acciones" style="margin:0">
                <button type="button" class="boton boton-chico" data-cookies="si">Aceptar</button>
                <button type="button" class="boton boton-chico boton-borde" data-cookies="no">No, gracias</button>
            </div>
        </div>`);
    document.querySelector(".aviso-cookies").addEventListener("click", (e) => {
        const b = e.target.closest("[data-cookies]");
        if (!b) return;
        Almacen.dispositivo.guardar("fichaball_cookies", b.dataset.cookies);
        document.querySelector(".aviso-cookies").remove();
        if (b.dataset.cookies === "si") iniciarAnalitica();
    });
}

// ---------- Campana de avisos en la cabecera ----------
function pintarCampana() {
    const u = usuarioActual();
    const acciones = document.querySelector(".cabecera-acciones");
    if (!u || !acciones) return;
    let campana = document.getElementById("campana");
    if (!campana) {
        acciones.insertAdjacentHTML("afterbegin", `
            <div class="campana-caja">
                <button type="button" class="campana" id="campana" aria-expanded="false" aria-controls="avisos-lista">🔔<b id="campana-cuenta"></b></button>
                <div class="avisos-lista oculto" id="avisos-lista"></div>
            </div>`);
        campana = document.getElementById("campana");
        campana.addEventListener("click", () => {
            const lista = document.getElementById("avisos-lista");
            const abrir = lista.classList.contains("oculto");
            lista.classList.toggle("oculto", !abrir);
            campana.setAttribute("aria-expanded", abrir);
            if (abrir) {
                pintarListaAvisos();
                marcarAvisosLeidos(u);
                pintarCampana();
            }
        });
        document.addEventListener("click", (e) => {
            if (!e.target.closest(".campana-caja")) {
                document.getElementById("avisos-lista").classList.add("oculto");
                campana.setAttribute("aria-expanded", "false");
            }
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") document.getElementById("avisos-lista").classList.add("oculto");
        });
    }
    const sinLeer = avisosDe(u).filter((a) => !a.leido).length;
    document.getElementById("campana-cuenta").textContent = sinLeer || "";
    campana.setAttribute("aria-label", sinLeer ? `Avisos: ${sinLeer} sin leer` : "Avisos");
}

function pintarListaAvisos() {
    const avisos = avisosDe(usuarioActual()).slice(0, 30);
    document.getElementById("avisos-lista").innerHTML = `
        <p class="avisos-titulo">Avisos</p>
        ${avisos.length
            ? avisos.map((a) => `
                <a class="aviso-item ${a.leido ? "" : "nuevo"}" href="${esc(a.enlace || "#")}">
                    <span>${esc(a.texto)}</span>
                    <small>${new Date(a.fecha).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}${a.canales.includes("correo") ? " · también por correo" : ""}</small>
                </a>`).join("")
            : `<p class="texto-suave" style="padding:12px 14px">No tienes avisos todavía.</p>`}`;
}

// Aviso en el celular (push) para dueños y encargados. En la maqueta usa las notificaciones del navegador;
// en la versión real llegan aunque la web esté cerrada (Web Push con service worker).
let avisosVistos = null;
function avisarConPush() {
    const u = usuarioActual();
    const nuevos = avisosDe(u).filter((a) => a.canales.includes("push"));
    if (avisosVistos && "Notification" in window && Notification.permission === "granted") {
        nuevos.filter((a) => !avisosVistos.has(a.id)).forEach((a) => {
            const n = new Notification("FichaBall", { body: a.texto, icon: "public/logo-marca.png", tag: a.id });
            n.onclick = () => { window.focus(); if (a.enlace) location.href = a.enlace; };
        });
    }
    avisosVistos = new Set(nuevos.map((a) => a.id));
}

// ---------- App instalable (PWA, Paso 1: RNF-09, RN-67) ----------
const esApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const esIPhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const PASOS_IPHONE = "En tu iPhone abre esta página en Safari, toca el botón Compartir (el cuadrado con la flecha hacia arriba) y elige «Agregar a pantalla de inicio».";

// El archivo de servicio hace que la web abra sin internet y pueda recibir avisos push.
// Solo funciona desde una dirección web (http/https), no abriendo el archivo directo del disco.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// ---------- Menú del celular y botón de cuenta ----------
document.addEventListener("DOMContentLoaded", () => {
    // Si hay sesión, "Ingresar" pasa a ser "Mi cuenta" (o "Mi panel" para el admin, los dueños y encargados)
    const u = usuarioActual();
    document.querySelectorAll(".cabecera-acciones .boton").forEach((b) => {
        const texto = !u ? "Ingresar" : panelDe(u) ? "Mi panel" : `Hola, ${u.nombre.split(" ")[0]}`;
        b.href = !u ? "ingresar.html" : panelDe(u) || "cuenta.html";
        b.classList.add("boton-cuenta");
        // solo el ícono; el texto queda como etiqueta para lectores de pantalla y al pasar el mouse
        b.setAttribute("aria-label", texto);
        b.title = texto;
        b.innerHTML = ICONO_CUENTA;
        // sin sesión, el ícono abre la ventana para ingresar o crear cuenta (en ingresar.html ya está el formulario)
        if (!u && !location.pathname.endsWith("ingresar.html")) {
            b.addEventListener("click", (e) => { e.preventDefault(); abrirAcceso(); });
        }
    });
    pintarCampana();
    avisarConPush();
    iniciarAnalitica();
    // Si llega un aviso desde otra pestaña, la campana se actualiza sola
    Almacen.alCambiar(["fichaball_avisos"], () => {
        pintarCampana();
        avisarConPush();
    });

    const boton = document.querySelector(".menu-boton");
    const menu = document.querySelector(".menu");
    if (boton && menu) {
        boton.addEventListener("click", () => {
            const abierto = menu.classList.toggle("abierto");
            boton.setAttribute("aria-expanded", abierto);
        });
    }
});

// ---------- Ventana para ingresar o crear cuenta (se abre con el ícono de la cabecera) ----------
const ICONO_CUENTA = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
let accesoListo = false;

function abrirAcceso(modo) {
    if (!accesoListo) {
        accesoListo = true;
        document.body.insertAdjacentHTML("beforeend", `
        <div class="acceso-modal" id="acceso-modal" role="dialog" aria-modal="true" aria-labelledby="acceso-titulo">
            <div class="acceso-panel">
                <button type="button" class="acceso-cerrar" id="acceso-cerrar" aria-label="Cerrar">✕</button>
                <h2 class="acceso-modal-titulo" id="acceso-titulo">Ingresar</h2>
                <p class="acceso-modal-sub" id="acceso-sub">Entra para ver tus reservas, favoritos y alertas.</p>
                <div class="acceso-cuerpo">
                    <aside class="acceso-lado">
                        <p class="acceso-lado-dato"><span>Con tu cuenta</span><strong>Guardas y reservas más rápido</strong></p>
                        <ul>
                            <li>Reservas e historial</li>
                            <li>Canchas favoritas</li>
                            <li>Retos con tu equipo</li>
                            <li>Alertas de campeonatos</li>
                        </ul>
                        <p class="acceso-lado-nota">Para reservar una cancha no necesitas cuenta.</p>
                        <div class="acceso-lado-locales">
                            <strong>¿Administras un local?</strong>
                            <p>Dueños, encargados y administrador entran aquí con el correo y la contraseña que les dieron: van directo a su panel.</p>
                            <a href="contacto.html?tipo=local">Pide la cuenta de tu local</a>
                        </div>
                    </aside>
                    <div class="acceso-forma">
                        <div class="pestanas-acceso" role="tablist">
                            <button type="button" class="pestana activa" id="tab-ingresar" role="tab" aria-selected="true">Ingresar</button>
                            <button type="button" class="pestana" id="tab-registro" role="tab" aria-selected="false">Crear cuenta</button>
                        </div>
                        <div class="formulario">
                            <button type="button" class="boton boton-google boton-ancho" id="btn-google">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.9l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>
                                Continuar con Google
                            </button>
                            <div id="aviso-google" aria-live="polite"></div>
                            <p class="separador">o con tu correo</p>
                            <form class="formulario" id="form-ingresar" novalidate>
                                <label class="campo">Correo
                                    <input type="email" id="i-correo" autocomplete="email" spellcheck="false" placeholder="Ej. tu@correo.com…">
                                </label>
                                <label class="campo">Contraseña
                                    <input type="password" id="i-clave" autocomplete="current-password">
                                </label>
                                <div id="error-ingresar" aria-live="polite"></div>
                                <button class="boton boton-ancho">Ingresar</button>
                                <button type="button" class="boton boton-borde boton-ancho" id="btn-olvide">Olvidé mi contraseña</button>
                            </form>
                            <form class="formulario oculto" id="form-registro" novalidate>
                                <label class="campo">Nombre completo
                                    <input type="text" id="r-nombre" autocomplete="name" maxlength="80" placeholder="Ej. Juan Pérez Rojas…">
                                </label>
                                <label class="campo">Correo
                                    <input type="email" id="r-correo" autocomplete="email" spellcheck="false" placeholder="Ej. tu@correo.com…">
                                </label>
                                <div class="rejilla-2">
                                    <label class="campo">Celular
                                        <input type="tel" id="r-celular" autocomplete="tel" inputmode="numeric" placeholder="Ej. 941 336 811…">
                                    </label>
                                    <label class="campo">Fecha de nacimiento
                                        <input type="date" id="r-nacimiento" autocomplete="bday">
                                    </label>
                                </div>
                                <p class="texto-suave" style="font-size:.82rem;margin-top:-6px">FichaBall es solo para mayores de 18 años.</p>
                                <label class="campo">Contraseña
                                    <input type="password" id="r-clave" autocomplete="new-password" minlength="8">
                                    <span style="font-weight:500">Mínimo 8 caracteres.</span>
                                </label>
                                <label class="check">
                                    <input type="checkbox" id="r-terminos">
                                    <span>Acepto los <a href="terminos.html" target="_blank" style="color:var(--verde)">términos y condiciones</a> y la <a href="privacidad.html" target="_blank" style="color:var(--verde)">política de privacidad</a>.</span>
                                </label>
                                <div id="error-registro" aria-live="polite"></div>
                                <button class="boton boton-ancho">Crear mi cuenta</button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>`);
        const modal = document.getElementById("acceso-modal");
        const cerrar = () => { modal.classList.remove("abierto"); document.body.style.overflow = ""; };
        document.getElementById("acceso-cerrar").addEventListener("click", cerrar);
        modal.addEventListener("click", (e) => { if (e.target === modal) cerrar(); });
        document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal.classList.contains("abierto")) cerrar(); });
        // la lógica de ingresar y crear cuenta es la misma de la página ingresar.html
        const script = document.createElement("script");
        script.src = "js/ingresar.js";
        script.onload = () => { if (modo) mostrarModo(modo); };
        document.body.append(script);
    } else if (modo && typeof mostrarModo === "function") {
        mostrarModo(modo);
    }
    document.getElementById("acceso-modal").classList.add("abierto");
    document.body.style.overflow = "hidden";
    setTimeout(() => document.getElementById("i-correo")?.focus(), 50);
}

// ---------- Música de fondo ----------
// Suena sola al abrir la web y se repite sin parar. Los navegadores no dejan sonar nada hasta que la
// persona toca la pantalla: si lo bloquean, arranca con el primer toque o tecla. El botón de abajo a la
// izquierda la apaga y la prende, y se recuerda en qué segundo iba al cambiar de página.
(() => {
    const ARCHIVO = "musica/musicafondo.mp3";
    // si la apagan, queda apagada solo mientras la pestaña siga abierta: en la próxima visita vuelve a sonar
    const leer = (k) => Almacen.dispositivo.leerPestana(k);
    const guardar = (k, v) => Almacen.dispositivo.guardarPestana(k, v);
    const audio = new Audio(ARCHIVO);
    audio.loop = true;
    audio.volume = 0.4;
    audio.preload = "auto";

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "musica-boton";
    const pintar = () => {
        const suena = !audio.paused && !audio.muted;
        boton.classList.toggle("apagada", !suena);
        boton.setAttribute("aria-pressed", suena);
        boton.setAttribute("aria-label", suena ? "Silenciar la música" : "Activar la música");
        boton.innerHTML = suena
            ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
            : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    };

    // retoma donde iba en la página anterior
    let anterior = 0;
    anterior = Number(Almacen.dispositivo.leerPestana("fichaball_musica_t")) || 0;
    audio.addEventListener("loadedmetadata", () => {
        if (anterior > 0 && isFinite(audio.duration)) audio.currentTime = anterior % audio.duration;
    }, { once: true });
    const recordar = () => Almacen.dispositivo.guardarPestana("fichaball_musica_t", audio.currentTime);
    audio.addEventListener("timeupdate", recordar);
    addEventListener("pagehide", recordar);
    audio.addEventListener("play", pintar);
    audio.addEventListener("pause", pintar);
    audio.addEventListener("volumechange", pintar);

    const sonar = () => { audio.muted = false; return audio.play().then(() => true, () => false); };
    boton.addEventListener("click", () => {
        if (audio.paused || audio.muted) { guardar("fichaball_musica", "si"); sonar(); }
        else { guardar("fichaball_musica", "no"); audio.pause(); }
    });

    const iniciar = () => {
        document.body.append(boton);
        pintar();
        if (leer("fichaball_musica") === "no") return;
        sonar().then((ok) => {
            if (ok) return;
            // bloqueada por el navegador: avanza en silencio y se activa con el primer toque, clic o tecla
            audio.muted = true;
            audio.play().catch(() => { /* ni en silencio: se activa con el primer gesto */ });
            // solo estos gestos cuentan para el navegador como "la persona tocó la página"
            // deslizar (scroll, rueda, dedo) también lo intenta: hay navegadores que lo permiten y otros no
            const eventos = ["pointerup", "touchend", "click", "keydown", "scroll", "wheel", "touchmove"];
            const alPrimerToque = (e) => {
                // el botón de música se maneja solo (si no, el mismo toque la prendería y la apagaría)
                if (boton.contains(e.target)) { eventos.forEach((n) => removeEventListener(n, alPrimerToque, true)); return; }
                if (leer("fichaball_musica") === "no") return;
                sonar().then((ok) => { if (ok) eventos.forEach((e) => removeEventListener(e, alPrimerToque, true)); });
            };
            eventos.forEach((e) => addEventListener(e, alPrimerToque, { capture: true, passive: true }));
        });
    };
    if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
})();
