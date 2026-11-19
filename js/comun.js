// =====================================================================
// FUNCIONES COMUNES DE FUCHIBALL (las usan todas las páginas)
// =====================================================================

const PLAZO_APARTADO_MIN = 15;   // RN-05
const MAX_HORAS_RESERVA = 3;     // RN-02
const MAX_PENDIENTES = 2;        // RN-09
const ANTICIPACION_MIN_H = 1;    // RN-04
const ANTICIPACION_MAX_DIAS = 14;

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
function buscarLocal(id) {
    return LOCALES.find((l) => l.id === id);
}

function deportesDeLocal(local) {
    const set = new Set();
    local.canchas.forEach((c) => Object.keys(c.deportes).forEach((d) => set.add(d)));
    return [...set];
}

function precioHora(cancha, h) {
    const t = cancha.tarifas.find((t) => h >= t.desde && h < t.hasta);
    return t ? t : null;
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
    try {
        return JSON.parse(localStorage.getItem("fuchiball_reservas") || "[]");
    } catch {
        return [];
    }
}

function guardarReservas(lista) {
    try {
        localStorage.setItem("fuchiball_reservas", JSON.stringify(lista));
    } catch {
        /* sin almacenamiento: la maqueta sigue funcionando sin recordar reservas */
    }
}

// Aplica el vencimiento del apartado (RN-05): sin captura en 15 min pasa a "expirada".
function reservasActualizadas() {
    const ahora = Date.now();
    const lista = leerReservas();
    let cambio = false;
    lista.forEach((r) => {
        if (r.estado === "apartada" && ahora > r.vence) {
            r.estado = "expirada";
            cambio = true;
        }
    });
    if (cambio) guardarReservas(lista);
    return lista;
}

function buscarReserva(codigo) {
    return reservasActualizadas().find((r) => r.codigo === codigo.toUpperCase());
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
    if (fecha === hoyISO() && h < ahora.getHours() + ANTICIPACION_MIN_H + (ahora.getMinutes() > 0 ? 1 : 0)) {
        return "pasada";
    }
    const mia = reservasActualizadas().find(
        (r) => r.canchaId === cancha.id && r.fecha === fecha && h >= r.desde && h < r.hasta &&
            ["apartada", "pendiente", "confirmada"].includes(r.estado)
    );
    if (mia) return mia.estado === "apartada" ? "apartada" : "ocupada";
    return ocupacionSimulada(cancha.id, fecha, h);
}

function horasLibres(cancha, fecha, desde = 0, hasta = 24) {
    const libres = [];
    for (let h = Math.max(cancha.abre, desde); h < Math.min(cancha.cierra, hasta); h++) {
        if (precioHora(cancha, h) && estadoBloque(cancha, fecha, h) === "libre") libres.push(h);
    }
    return libres;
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

function tarjetaEvento(ev) {
    const local = buscarLocal(ev.local);
    const fecha = sumarDias(hoyISO(), ev.diasDesdeHoy);
    return `
        <article class="evento">
            <div class="evento-fecha">
                <strong>${desdeISO(fecha).getDate()}</strong>
                <span>${MESES[desdeISO(fecha).getMonth()]}</span>
            </div>
            <div>
                <div class="tarjeta-etiquetas">
                    <span class="etiqueta">${esc(ev.deporte)}</span>
                    <span class="etiqueta">${esc(ev.categoria)}</span>
                </div>
                <h3>${esc(ev.titulo)}</h3>
                <p class="tarjeta-dato">📍 ${esc(local.nombre)}, ${esc(local.distrito)} · Inscripción ${soles(ev.costo)}</p>
                <p>${esc(ev.descripcion)}</p>
            </div>
        </article>`;
}

// ---------- Menú del celular ----------
document.addEventListener("DOMContentLoaded", () => {
    const boton = document.querySelector(".menu-boton");
    const menu = document.querySelector(".menu");
    if (boton && menu) {
        boton.addEventListener("click", () => {
            const abierto = menu.classList.toggle("abierto");
            boton.setAttribute("aria-expanded", abierto);
        });
    }
});
