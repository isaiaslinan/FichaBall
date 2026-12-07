// Mis equipos y retos (RF-43 a RF-46, RF-61, RF-63, RF-76 a RF-80, RF-89, RF-93, RN-20, RN-25, RN-47 a RN-49, RN-62, RN-64, RN-65)

const $ = (id) => document.getElementById(id);
const yo = usuarioActual();

if (!yo) location.replace("ingresar.html?volver=equipos.html");
else if (yo.rol !== "cliente") location.replace(panelDe(yo) || "cuenta.html");

// ---------- Avisos cortos y ventana ----------
const toast = document.createElement("div");
toast.className = "toast";
toast.setAttribute("role", "status");
toast.setAttribute("aria-live", "polite");
document.body.appendChild(toast);
let toastReloj = null;
function avisar(texto, tipo = "ok") {
    toast.textContent = texto;
    toast.className = `toast visible toast-${tipo}`;
    clearTimeout(toastReloj);
    toastReloj = setTimeout(() => toast.classList.remove("visible"), 4500);
}

let focoAnterior = null;
function abrirModal(html) {
    focoAnterior = document.activeElement;
    $("modal-caja").innerHTML = html;
    $("modal").classList.remove("oculto");
    document.body.style.overflow = "hidden";
    $("modal-caja").querySelector("input, select, textarea, button")?.focus();
}
function cerrarModal() {
    $("modal").classList.add("oculto");
    document.body.style.overflow = "";
    focoAnterior?.focus();
}
$("modal").addEventListener("click", (e) => {
    if (e.target.id === "modal" || e.target.closest("[data-cerrar]")) cerrarModal();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal").classList.contains("oculto")) cerrarModal();
});

function errorEn(caja, msg, campo) {
    $(caja).innerHTML = `<p class="aviso aviso-error">${msg}</p>`;
    if (campo) $(campo)?.focus();
    return false;
}

const horaCorta = (ms) => new Date(ms).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });

// Cambia un equipo guardado y vuelve a pintar
function cambiarEquipo(id, cambio) {
    const lista = leerEquipos();
    const eq = lista.find((e) => e.id === id);
    if (!eq) return null;
    cambio(eq);
    guardarEquipos(lista);
    return eq;
}

// =====================================================================
// CREAR EQUIPO (RF-61, RN-65)
// =====================================================================
$("q-deporte").innerHTML = Object.keys(DEPORTES).map((d) => `<option>${esc(d)}</option>`).join("");
$("q-distrito").innerHTML = DISTRITOS.map((d) => `<option>${esc(d)}</option>`).join("");
const llenarCategorias = () => {
    $("q-categoria").innerHTML = DEPORTES[$("q-deporte").value].categorias.map((c) => `<option>${c}</option>`).join("");
};
$("q-deporte").addEventListener("change", llenarCategorias);
llenarCategorias();

$("form-equipo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = $("q-nombre").value.trim();
    if (nombre.length < 3) return errorEn("error-equipo", "Escribe el nombre del equipo.", "q-nombre");
    const logoArchivo = $("q-logo").files[0];
    const logo = logoArchivo ? await reducirImagen(logoArchivo, 200, 0.8) : null;
    const eq = {
        id: `eq-${Date.now().toString(36)}`,
        nombre,
        deporte: $("q-deporte").value,
        categoria: $("q-categoria").value,
        distrito: $("q-distrito").value,
        logo,
        creador: yo.correo,
        creado: Date.now(),
        // El creador también es integrante; completa sus datos como los demás (RF-76)
        integrantes: [{ correo: yo.correo, estado: "aceptada", invitado: Date.now(), alta: Date.now() }],
    };
    guardarEquipos([...leerEquipos(), eq]);
    $("form-equipo").reset();
    llenarCategorias();
    $("error-equipo").innerHTML = "";
    pintarTodo();
    avisar("¡Equipo creado! Completa tus datos e invita a tus integrantes.");
    abrirDatos(eq.id, true);
});

// =====================================================================
// DATOS DEL INTEGRANTE (RF-76, RF-77, RF-80, RN-47, RN-49, RN-55)
// =====================================================================
// Revisa que la persona pueda estar en el equipo; devuelve el error o ""
function problemaIntegrante(eq, datos, correo) {
    const equipos = leerEquipos();
    // Un DNI solo puede pertenecer a una cuenta
    const otraCuenta = equipos.flatMap((e) => e.integrantes).find((i) => i.dni === datos.dni && i.correo !== correo);
    if (otraCuenta) return "Ese DNI ya está registrado con otra cuenta.";
    // Un DNI activo una sola vez por deporte y categoría (RF-77)
    const otroEquipo = equipos.find((e) => e.id !== eq.id && !e.eliminado && e.deporte === eq.deporte && e.categoria === eq.categoria &&
        e.integrantes.some((i) => i.dni === datos.dni && i.estado === "aceptada" && !i.baja));
    if (otroEquipo) return `Ese DNI ya está en el equipo «${otroEquipo.nombre}» de ${eq.deporte} ${eq.categoria.toLowerCase()}. Primero tiene que salir de ese equipo.`;
    // RN-49: quien salió de un equipo espera 30 días para entrar a otro del mismo deporte y categoría
    const salida = equipos.filter((e) => e.id !== eq.id && e.deporte === eq.deporte && e.categoria === eq.categoria)
        .flatMap((e) => e.integrantes).filter((i) => (i.dni === datos.dni || i.correo === correo) && i.baja)
        .map((i) => i.baja).sort((a, b) => b - a)[0];
    if (salida && Date.now() - salida < ESPERA_CAMBIO_DIAS * 86400000) {
        return `Saliste de un equipo de ${eq.deporte} ${eq.categoria.toLowerCase()} hace poco. Podrás entrar a otro desde el ${new Date(salida + ESPERA_CAMBIO_DIAS * 86400000).toLocaleDateString("es-PE", { day: "numeric", month: "long" })}.`;
    }
    // RF-80 / RN-47: mujeres solo mujeres; varones solo varones; mixto y gay aceptan a todos
    if (eq.categoria === "Mujeres" && datos.genero !== "Mujer") return "Este equipo es de la categoría mujeres.";
    if (eq.categoria === "Varones" && datos.genero !== "Varón") return "Este equipo es de la categoría varones.";
    if (edadDesde(datos.nacimiento) < EDAD_MINIMA) return `Los integrantes deben tener ${EDAD_MINIMA} años o más.`;
    return "";
}

// Formulario para que el integrante complete sus propios datos
function abrirDatos(equipoId, esNuevo = false) {
    const eq = leerEquipos().find((e) => e.id === equipoId);
    const mio = eq.integrantes.find((i) => i.correo === yo.correo) || {};
    abrirModal(`
        <h2 id="modal-titulo">${esNuevo ? "Tus datos de integrante" : `Unirme a ${esc(eq.nombre)}`}</h2>
        <p>${esc(eq.nombre)} · ${esc(eq.deporte)} ${esc(eq.categoria.toLowerCase())}. Tu DNI y tu fecha de nacimiento solo los ve el equipo de FichaBall; en público solo se muestra tu nombre.</p>
        <form class="formulario" id="form-datos" novalidate>
            <label class="campo">Nombre completo
                <input type="text" id="i-nombre" maxlength="60" autocomplete="name" value="${esc(mio.nombre || yo.nombre)}">
            </label>
            <div class="rejilla-2">
                <label class="campo">DNI
                    <input type="text" id="i-dni" inputmode="numeric" maxlength="8" autocomplete="off" value="${esc(mio.dni || "")}">
                </label>
                <label class="campo">Celular
                    <input type="tel" id="i-celular" inputmode="numeric" autocomplete="tel" value="${esc(mio.celular || yo.celular || "")}">
                </label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Género
                    <select id="i-genero">${GENEROS.map((g) => `<option ${mio.genero === g ? "selected" : ""}>${g}</option>`).join("")}</select>
                </label>
                <label class="campo">Fecha de nacimiento
                    <input type="date" id="i-nacimiento" value="${esc(mio.nacimiento || yo.nacimiento || "")}">
                </label>
            </div>
            ${yo.correoVerificado ? "" : `<p class="aviso aviso-alerta">Tu correo no está verificado: mientras tanto los retos de este equipo no suman puntos. Verifícalo en <a href="cuenta.html" style="text-decoration:underline">Mi cuenta</a>.</p>`}
            <div id="error-datos" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">${esNuevo ? "Guardar mis datos" : "Aceptar invitación"}</button>
                <button type="button" class="boton boton-borde" data-cerrar>${esNuevo ? "Después" : "Cancelar"}</button>
            </div>
        </form>`);

    $("form-datos").addEventListener("submit", (e) => {
        e.preventDefault();
        const err = (msg, campo) => errorEn("error-datos", msg, campo);
        const datos = {
            nombre: $("i-nombre").value.trim(),
            dni: $("i-dni").value.replace(/\D/g, ""),
            celular: normalizarCelular($("i-celular").value),
            genero: $("i-genero").value,
            nacimiento: $("i-nacimiento").value,
        };
        if (datos.nombre.split(/\s+/).length < 2) return err("Escribe tu nombre y apellido.", "i-nombre");
        if (!/^\d{8}$/.test(datos.dni)) return err("El DNI tiene 8 dígitos.", "i-dni");
        if (!datos.celular) return err("Escribe un celular de 9 dígitos que empiece con 9.", "i-celular");
        if (!datos.nacimiento) return err("Escribe tu fecha de nacimiento.", "i-nacimiento");
        const actual = leerEquipos().find((x) => x.id === equipoId);
        const problema = problemaIntegrante(actual, datos, yo.correo);
        if (problema) return err(problema);
        if (!esNuevo && integrantesActivos(actual).length >= MAX_PLANTEL) return err(`El equipo ya tiene ${MAX_PLANTEL} integrantes, el máximo.`);

        cambiarEquipo(equipoId, (eq) => {
            const i = eq.integrantes.find((x) => x.correo === yo.correo);
            Object.assign(i, datos, { estado: "aceptada", alta: i.alta || Date.now() });
        });
        if (!esNuevo) notificar(actual.creador, `${datos.nombre} aceptó unirse a ${actual.nombre}.`, { enlace: "equipos.html#mis-equipos" });
        cerrarModal();
        pintarTodo();
        avisar(esNuevo ? "Datos guardados." : `¡Ya eres parte de ${actual.nombre}!`);
    });
}

// =====================================================================
// INVITACIONES PARA MÍ (RN-64)
// =====================================================================
function pintarInvitaciones() {
    const mias = leerEquipos().filter((e) => !e.eliminado && e.integrantes.some((i) => i.correo === yo.correo && i.estado === "pendiente" && i.vence > Date.now()));
    $("invitaciones").innerHTML = mias.length
        ? `<h2 class="panel-subtitulo">Invitaciones para ti</h2>
           ${mias.map((e) => `
            <article class="caja invitacion">
                <div>
                    <h3>${esc(e.nombre)}</h3>
                    <p class="texto-suave">${esc(e.deporte)} ${esc(e.categoria.toLowerCase())} · ${esc(e.distrito)} · vence el ${new Date(e.integrantes.find((i) => i.correo === yo.correo).vence).toLocaleDateString("es-PE", { day: "numeric", month: "long" })}</p>
                </div>
                <div class="acciones" style="margin:0">
                    <button type="button" class="boton boton-chico" data-unirme="${e.id}">Aceptar</button>
                    <button type="button" class="boton boton-chico boton-borde" data-rechazar-inv="${e.id}">Rechazar</button>
                </div>
            </article>`).join("")}`
        : "";
}

$("invitaciones").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.unirme) return abrirDatos(t.dataset.unirme);
    if (t.dataset.rechazarInv) {
        const eq = cambiarEquipo(t.dataset.rechazarInv, (q) => { q.integrantes = q.integrantes.filter((i) => i.correo !== yo.correo); });
        notificar(eq.creador, `${yo.nombre} rechazó la invitación a ${eq.nombre}.`, { enlace: "equipos.html#mis-equipos" });
        pintarTodo();
    }
});

// =====================================================================
// MIS EQUIPOS (RF-61, RF-76, RF-78, RF-79, RN-47, RN-64)
// =====================================================================
function pintarEquipos() {
    const equipos = leerEquipos().filter((e) => !e.eliminado && e.integrantes.some((i) => i.correo === yo.correo && i.estado === "aceptada" && !i.baja));
    $("lista-equipos").innerHTML = equipos.length
        ? equipos.map((e) => {
            const soyCreador = e.creador === yo.correo;
            const activos = integrantesActivos(e);
            const pendientes = e.integrantes.filter((i) => i.estado === "pendiente" && !i.baja);
            const s = estadisticasEquipo(e.id);
            const yoSinDatos = !e.integrantes.find((i) => i.correo === yo.correo)?.dni;
            return `
                <article class="caja equipo">
                    <div class="equipo-cabeza">
                        ${e.logo ? `<img class="equipo-logo" src="${e.logo}" alt="">` : `<span class="equipo-logo equipo-logo-vacio">${esc(e.nombre[0])}</span>`}
                        <div>
                            <h3>${esc(e.nombre)}</h3>
                            <p class="texto-suave">${esc(e.deporte)} ${esc(e.categoria.toLowerCase())} · ${esc(e.distrito)} · ${activos.length} de ${MAX_PLANTEL} integrantes${soyCreador ? " · eres el creador" : ""}</p>
                        </div>
                    </div>
                    ${yoSinDatos ? `<p class="aviso aviso-alerta">Completa tus datos de integrante para poder jugar retos. <button type="button" class="boton boton-chico" data-mis-datos="${e.id}" style="margin-left:6px">Completar</button></p>` : ""}
                    ${activos.length < minPlantel(e.deporte) ? `<p class="aviso aviso-info">Necesitas al menos ${minPlantel(e.deporte)} integrantes activos para jugar retos de ${esc(e.deporte)}.</p>` : ""}
                    ${equipoSumaPuntos(e) ? "" : `<p class="texto-suave" style="font-size:.88rem">⚠️ Por ahora los retos de este equipo no suman puntos: hay integrantes sin correo verificado o invitaciones pendientes.</p>`}
                    <p class="equipo-stats">${s.jugados} jugados · ${s.ganados} ganados · ${s.empatados} empatados · ${s.perdidos} perdidos · ${s.cancelados} cancelados · ${s.noShows} no-shows</p>
                    <ul class="integrantes">
                        ${activos.map((i) => `
                            <li>
                                <span>${esc(i.nombre || i.correo)}${i.correo === e.creador ? " ⭐" : ""}${!i.dni ? ` <small class="texto-suave">(sin datos)</small>` : ""}
                                    ${soyCreador && i.celular ? `<small class="texto-suave">· ${esc(i.celular)}</small>` : ""}
                                    ${i.correo === yo.correo && i.dni ? `<small class="texto-suave">· DNI ${esc(i.dni)}</small>` : ""}</span>
                                ${soyCreador && i.correo !== yo.correo ? `<button type="button" class="boton boton-chico boton-borde" data-quitar="${e.id}" data-correo="${esc(i.correo)}">Quitar</button>` : ""}
                            </li>`).join("")}
                        ${soyCreador ? pendientes.map((i) => `
                            <li class="pendiente-inv">
                                <span>✉️ ${esc(i.correo)} <small class="texto-suave">· ${i.vence > Date.now() ? `invitación pendiente, vence el ${new Date(i.vence).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}` : "invitación vencida"}</small></span>
                                <span class="acciones" style="margin:0">
                                    <button type="button" class="boton boton-chico boton-borde" data-reenviar="${e.id}" data-correo="${esc(i.correo)}">Reenviar</button>
                                    <button type="button" class="boton boton-chico boton-borde" data-retirar="${e.id}" data-correo="${esc(i.correo)}">Retirar</button>
                                    <button type="button" class="boton boton-chico boton-borde" data-simular="${e.id}" data-correo="${esc(i.correo)}" title="Solo para probar la maqueta">🧪 Simular que aceptó</button>
                                </span>
                            </li>`).join("") : ""}
                    </ul>
                    ${soyCreador ? `
                        <form class="fila-agregar" data-invitar="${e.id}" novalidate>
                            <label class="campo">Invitar por correo
                                <input type="email" name="correo" autocomplete="off" spellcheck="false" placeholder="amigo@correo.com">
                            </label>
                            <button class="boton boton-chico">Invitar</button>
                        </form>` : ""}
                    <div class="acciones" style="margin-bottom:0">
                        <a class="boton boton-chico boton-borde" href="equipo.html?id=${e.id}">Ver perfil público</a>
                        ${soyCreador ? "" : `<button type="button" class="boton boton-chico boton-borde" data-salir="${e.id}">Salir del equipo</button>`}
                    </div>
                </article>`;
        }).join("")
        : `<div class="caja"><p class="texto-suave">Todavía no tienes equipo. Créalo abajo o pide a un amigo que te invite.</p></div>`;
}

$("lista-equipos").addEventListener("submit", (e) => {
    const form = e.target.closest("[data-invitar]");
    if (!form) return;
    e.preventDefault();
    const correo = form.correo.value.trim().toLowerCase();
    const eq = leerEquipos().find((x) => x.id === form.dataset.invitar);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return avisar("Escribe un correo válido.", "error");
    if (eq.integrantes.some((i) => i.correo === correo && !i.baja)) return avisar("Esa persona ya está en el equipo o tiene una invitación.", "error");
    if (eq.integrantes.filter((i) => !i.baja).length >= MAX_PLANTEL) return avisar(`El equipo puede tener máximo ${MAX_PLANTEL} integrantes.`, "error");
    cambiarEquipo(eq.id, (q) => {
        q.integrantes = q.integrantes.filter((i) => i.correo !== correo);
        q.integrantes.push({ correo, estado: "pendiente", invitado: Date.now(), vence: Date.now() + VENCE_INVITACION_DIAS * 86400000 });
    });
    // En la versión real se envía un correo con el enlace para crear la cuenta o aceptar
    notificar(correo, `${yo.nombre} te invitó al equipo ${eq.nombre} (${eq.deporte} ${eq.categoria.toLowerCase()}). Acepta en Mis equipos.`, { enlace: "equipos.html#invitaciones", canales: ["correo", "web"] });
    pintarTodo();
    avisar(`Invitación enviada a ${correo}. Vence en ${VENCE_INVITACION_DIAS} días.`);
});

$("lista-equipos").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const correo = t.dataset.correo;
    if (t.dataset.misDatos) return abrirDatos(t.dataset.misDatos, true);
    if (t.dataset.reenviar) {
        const eq = cambiarEquipo(t.dataset.reenviar, (q) => { q.integrantes.find((i) => i.correo === correo).vence = Date.now() + VENCE_INVITACION_DIAS * 86400000; });
        notificar(correo, `Recordatorio: ${yo.nombre} te invitó al equipo ${eq.nombre}.`, { enlace: "equipos.html#invitaciones", canales: ["correo", "web"] });
        avisar("Invitación reenviada.");
    }
    if (t.dataset.retirar) {
        cambiarEquipo(t.dataset.retirar, (q) => { q.integrantes = q.integrantes.filter((i) => i.correo !== correo); });
        avisar("Invitación retirada.");
    }
    if (t.dataset.quitar) {
        if (!confirm("¿Quitar a este integrante del equipo?")) return;
        cambiarEquipo(t.dataset.quitar, (q) => { q.integrantes.find((i) => i.correo === correo).baja = Date.now(); });
        avisar("Integrante quitado. Podrá entrar a otro equipo de esta categoría en 30 días.");
    }
    if (t.dataset.salir) {
        if (!confirm(`¿Salir del equipo? No podrás entrar a otro de la misma categoría por ${ESPERA_CAMBIO_DIAS} días.`)) return;
        const eq = cambiarEquipo(t.dataset.salir, (q) => { q.integrantes.find((i) => i.correo === yo.correo).baja = Date.now(); });
        notificar(eq.creador, `${yo.nombre} salió de ${eq.nombre}.`, { enlace: "equipos.html#mis-equipos" });
        avisar("Saliste del equipo.");
    }
    // Solo para probar la maqueta sin crear varias cuentas: llena datos de ejemplo
    if (t.dataset.simular) {
        cambiarEquipo(t.dataset.simular, (q) => {
            const n = q.integrantes.filter((i) => i.estado === "aceptada").length + 1;
            const genero = q.categoria === "Mujeres" ? "Mujer" : q.categoria === "Varones" ? "Varón" : n % 2 ? "Mujer" : "Varón";
            Object.assign(q.integrantes.find((i) => i.correo === correo), {
                estado: "aceptada", alta: Date.now(), nombre: `Jugador${genero === "Mujer" ? "a" : ""} de prueba ${n}`,
                dni: String(40000000 + Math.floor(Math.random() * 9999999)), celular: `9${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
                genero, nacimiento: "1996-04-12", simulado: true,
            });
        });
        avisar("Integrante de prueba agregado.");
    }
    pintarTodo();
});

// =====================================================================
// MIS RETOS (RF-43 a RF-46, RF-63, RN-20, RN-21, RN-25)
// =====================================================================
const NOMBRES_ESTADO = { abierto: "Abierto", aceptado: "Aceptado", confirmado: "Confirmado", jugado: "Jugado", expirado: "Expirado", cancelado: "Cancelado" };
const CLASE_ESTADO = { abierto: "estado-pendiente", aceptado: "estado-apartada", confirmado: "estado-confirmada", jugado: "estado-confirmada", expirado: "estado-expirada", cancelado: "estado-cancelada" };
const NOMBRES_RESULTADO = (r) => ({
    gana_creador: `Ganó ${r.equipoNombre}`, gana_rival: `Ganó ${r.rivalNombre}`, empate: "Empate",
    noshow_creador: `${r.equipoNombre} no se presentó`, noshow_rival: `${r.rivalNombre} no se presentó`,
});

// Canchas del distrito del reto que admiten su deporte y formato y están libres a esa hora (RN-21)
function canchasParaReto(r) {
    const opciones = [];
    LOCALES.filter((l) => l.distrito === r.distrito).forEach((l) => l.canchas.forEach((c) => {
        if (!c.deportes[r.deporte]?.includes(r.formato)) return;
        if (!precioHora(c, r.hora, r.fecha) || estadoBloque(c, r.fecha, r.hora) !== "libre") return;
        opciones.push({ local: l, cancha: c, precio: precioHora(c, r.hora, r.fecha).precio, preferida: c.id === r.canchaPreferida });
    }));
    return opciones.sort((a, b) => b.preferida - a.preferida || a.precio - b.precio);
}

function tarjetaMiReto(r) {
    const soyCreador = r.creador === yo.correo;
    const rival = soyCreador ? r.rivalNombre : r.equipoNombre;
    const reserva = r.reservaCodigo ? buscarReserva(r.reservaCodigo) : null;
    const local = reserva ? buscarLocal(reserva.localId) : null;
    let cuerpo = "";

    if (r.estado === "abierto") {
        cuerpo = `<p class="texto-suave">Esperando que un equipo lo acepte. Expira ${AJUSTES.retoAnticipacionH} h antes del partido.</p>`;
    } else if (r.estado === "aceptado" && soyCreador) {
        const canchas = canchasParaReto(r);
        const enCurso = reserva?.estado === "apartada";
        cuerpo = `
            <p class="aviso aviso-alerta">⏰ ${esc(r.rivalNombre)} aceptó. Reserva la cancha antes de las <strong>${horaCorta(r.limite)}</strong> o el reto se cancela solo.
                <br><strong class="contador-reto" data-limite="${r.limite}">--:--</strong></p>
            ${enCurso ? `<p class="aviso aviso-info">Tienes una hora apartada en ${esc(buscarLocal(reserva.localId).nombre)}. <a href="reserva.html?codigo=${reserva.codigo}" style="text-decoration:underline">Paga y sube tu captura</a>.</p>` : ""}
            ${!enCurso ? (canchas.length
                ? `<p class="texto-suave" style="margin-top:6px">Canchas libres en ${esc(r.distrito)} a las ${horaTexto(r.hora)}:</p>
                   <ul class="canchas-reto">${canchas.slice(0, 6).map((o) => `
                    <li><span>${o.preferida ? "⭐ " : ""}<strong>${esc(o.local.nombre)}</strong> – ${esc(o.cancha.nombre)} · ${soles(o.precio)}</span>
                        <a class="boton boton-chico" href="local.html?id=${o.local.id}&reto=${r.id}&fecha=${r.fecha}&cancha=${o.cancha.id}">Reservar</a></li>`).join("")}</ul>`
                : `<p class="aviso aviso-error">No hay canchas libres en ${esc(r.distrito)} para esa hora y formato. Puedes cancelar sin sanción.</p>
                   <button type="button" class="boton boton-chico" data-sin-canchas="${r.id}">Cancelar: no hay canchas</button>`) : ""}`;
    } else if (r.estado === "aceptado") {
        cuerpo = `<p class="texto-suave">${esc(r.equipoNombre)} tiene hasta las ${horaCorta(r.limite)} para reservar la cancha. Te avisaremos.</p>`;
    } else if (r.estado === "confirmado" || r.estado === "jugado") {
        // RF-45 / RN-25: con el reto confirmado ambos ven la cancha y el contacto del otro equipo
        const contacto = soyCreador ? r.rivalCelular : leerEquipos().find((e) => e.id === r.equipoId)?.integrantes.find((i) => i.correo === r.creador)?.celular;
        cuerpo = `
            ${local ? `<p>🏟️ <strong>${esc(local.nombre)}</strong> – ${esc(reserva.canchaNombre)}<br><span class="texto-suave">${esc(local.direccion)}</span></p>` : ""}
            <div class="acciones" style="margin-bottom:0">
                ${local ? `<a class="boton boton-chico boton-borde" target="_blank" rel="noopener" href="${enlaceComoLlegar(local)}">🧭 Cómo llegar</a>` : ""}
                ${contacto ? `<a class="boton boton-chico" target="_blank" rel="noopener" href="${enlaceWhatsApp("51" + contacto, `Hola, somos ${soyCreador ? r.equipoNombre : r.rivalNombre}, nos toca el reto en FichaBall.`)}">💬 WhatsApp de ${esc(rival)}</a>` : ""}
            </div>
            ${r.resultado ? `<p class="resultado-reto">🏁 ${esc(NOMBRES_RESULTADO(r)[r.resultado])}</p>${r.resultadoReportado ? `<p class="texto-suave">Reportaste este resultado. El equipo de FichaBall lo revisará.</p>` : (Date.now() - r.resultadoEn <= PLAZO_REPORTE_H * 3600000 ? `<button type="button" class="boton boton-chico boton-borde" data-reportar-resultado="${r.id}">No estoy de acuerdo</button>` : `<p class="texto-suave" style="font-size:.88rem">Ya pasaron las ${PLAZO_REPORTE_H} horas para reportar este resultado.</p>`)}` : r.estado === "jugado" ? `<p class="texto-suave" style="margin-top:8px">El local registrará el resultado.</p>` : ""}`;
    } else {
        cuerpo = `<p class="texto-suave">${esc(r.motivo || "")}</p>`;
    }

    const puedeCancelar = ["abierto", "aceptado", "confirmado"].includes(r.estado);
    return `
        <article class="caja mi-reto">
            <div class="cancha-cabeza">
                <h3>${esc(r.equipoNombre)}${r.rivalNombre ? ` vs ${esc(r.rivalNombre)}` : ""}</h3>
                <span class="estado ${CLASE_ESTADO[r.estado]}">${NOMBRES_ESTADO[r.estado]}</span>
            </div>
            <p class="texto-suave">${esc(r.deporte)} ${esc(r.formato)} ${esc(r.categoria.toLowerCase())} · ${fechaTexto(r.fecha)} ${horaTexto(r.hora)} · ${esc(r.distrito)}${r.apuesta ? ` · punta ${soles(r.apuesta)}` : ""}</p>
            ${cuerpo}
            ${puedeCancelar ? `<button type="button" class="boton boton-chico boton-borde" data-cancelar-reto="${r.id}" style="margin-top:10px">Cancelar reto</button>` : ""}
        </article>`;
}

function pintarMisRetos() {
    const mios = retosActualizados().filter((r) => r.creador === yo.correo || r.rivalCreador === yo.correo)
        .sort((a, b) => ["aceptado", "confirmado", "abierto", "jugado"].indexOf(a.estado) - ["aceptado", "confirmado", "abierto", "jugado"].indexOf(b.estado) || inicioReto(a) - inicioReto(b));
    $("lista-mis-retos").innerHTML = mios.length
        ? mios.map(tarjetaMiReto).join("")
        : `<div class="caja"><p class="texto-suave">No tienes retos. <a href="retos.html" style="color:var(--verde)">Publica uno o acepta uno de la cartelera</a>.</p></div>`;
    actualizarContadores();
}

// Cuenta regresiva del plazo para reservar
function actualizarContadores() {
    document.querySelectorAll("[data-limite]").forEach((el) => {
        const resta = Number(el.dataset.limite) - Date.now();
        if (resta <= 0) return pintarMisRetos();
        const m = Math.floor(resta / 60000);
        el.textContent = `Quedan ${m} min ${String(Math.floor((resta % 60000) / 1000)).padStart(2, "0")} s`;
    });
}
setInterval(actualizarContadores, 1000);

$("lista-mis-retos").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const lista = leerRetosGuardados();
    const r = lista.find((x) => x.id === (t.dataset.cancelarReto || t.dataset.sinCanchas || t.dataset.reportarResultado));
    if (!r) return;
    const soy = r.creador === yo.correo ? "creador" : "rival";

    if (t.dataset.sinCanchas) {
        // Caso límite: sin canchas libres en el distrito, el creador cancela sin sanción
        if (!confirm("¿Cancelar el reto porque no hay canchas libres? No cuenta como falta.")) return;
        cerrarReto(r, "cancelado", "Sin canchas disponibles");
        guardarRetos(lista);
        avisarRetoA(r, "rival", `El reto contra ${r.equipoNombre} se canceló: no había canchas libres en ${r.distrito}.`);
        return pintarMisRetos();
    }
    // RF-63: si un equipo no está de acuerdo con el resultado, lo reporta y el admin decide
    if (t.dataset.reportarResultado) {
        abrirModal(`
            <h2 id="modal-titulo">Reportar resultado</h2>
            <p>${esc(r.equipoNombre)} vs ${esc(r.rivalNombre)} · ${esc(NOMBRES_RESULTADO(r)[r.resultado])}</p>
            <form class="formulario" id="form-rep-resultado" novalidate>
                <label class="campo">¿Qué pasó?
                    <textarea id="rr-texto" maxlength="400" style="min-height:90px"></textarea>
                </label>
                <div id="error-rr" aria-live="polite"></div>
                <div class="acciones" style="margin-bottom:0">
                    <button class="boton">Enviar reporte</button>
                    <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
                </div>
            </form>`);
        return $("form-rep-resultado").addEventListener("submit", (ev) => {
            ev.preventDefault();
            const texto = $("rr-texto").value.trim();
            if (texto.length < 10) return errorEn("error-rr", "Cuéntanos qué pasó en pocas palabras.", "rr-texto");
            if (reportesDeLaSemana(yo.correo) >= MAX_REPORTES_SEMANA) return errorEn("error-rr", `Ya enviaste ${MAX_REPORTES_SEMANA} reportes esta semana.`);
            const reserva = buscarReserva(r.reservaCodigo);
            crearReporte({ tipo: "resultado", autor: yo.correo, autorNombre: yo.nombre, objetivo: r.id, objetivoNombre: `${r.equipoNombre} vs ${r.rivalNombre}`, localId: reserva?.localId, reserva: r.reservaCodigo, motivo: "Resultado en desacuerdo", descripcion: texto });
            const actual = leerRetosGuardados();
            actual.find((x) => x.id === r.id).resultadoReportado = true;
            guardarRetos(actual);
            cerrarModal();
            avisar("Reporte enviado. El admin decide.");
            pintarMisRetos();
        });
    }
    // RF-46: cancelar con aviso; después de aceptado cuenta en la reputación del equipo
    if (!confirm(r.estado === "confirmado" ? "¿Cancelar el reto? Cuenta en la reputación de tu equipo. La reserva de la cancha no se cancela sola." : "¿Cancelar el reto?")) return;
    const otro = soy === "creador" ? "rival" : "creador";
    if (soy === "rival" && r.estado === "aceptado" && inicioReto(r) - Date.now() > AJUSTES.retoAnticipacionH * 3600000) {
        // Caso límite: si el rival cancela antes de que el creador reserve y faltan más de 3 h, el reto vuelve a abierto
        const nombre = r.rivalNombre;
        ["rivalEquipoId", "rivalNombre", "rivalCreador", "rivalCelular", "aceptado", "limite", "aviso15"].forEach((k) => delete r[k]);
        cerrarReto(r, "abierto", `${nombre} canceló; el reto vuelve a la cartelera`);
        notificar(r.creador, `${nombre} canceló. Tu reto volvió a la cartelera.`, { enlace: "equipos.html#mis-retos", canales: ["web", "correo"] });
    } else {
        cerrarReto(r, "cancelado", `Cancelado por ${soy === "creador" ? r.equipoNombre : r.rivalNombre}`, r.estado === "abierto" ? "" : soy);
        avisarRetoA(r, otro, `${soy === "creador" ? r.equipoNombre : r.rivalNombre} canceló el reto del ${fechaTexto(r.fecha).toLowerCase()} a las ${horaTexto(r.hora)}.`);
    }
    guardarRetos(lista);
    pintarMisRetos();
});

// =====================================================================
function pintarTodo() {
    pintarInvitaciones();
    pintarMisRetos();
    pintarEquipos();
}

if (yo?.rol === "cliente") {
    pintarTodo();
    Almacen.alCambiar(["fichaball_equipos", "fichaball_retos", "fichaball_reservas"], () => pintarTodo());
}
