// Panel del dueño y del encargado
// (RF-16 a RF-24, RF-36, RF-49 a RF-51, RF-54, RF-55, RF-59, RF-69, RN-07, RN-13, RN-15, RN-16, RN-36, RN-41, RN-42)
// Maqueta: todo se guarda en este navegador. En la versión real los permisos los aplica
// la base de datos (RLS): un dueño o encargado solo puede leer y cambiar su propio local.

const $ = (id) => document.getElementById(id);
const yo = usuarioActual();
// El admin puede abrir el panel de cualquier local con panel.html?local=<id> (RF-27)
const esAdmin = yo?.rol === "admin";
const esDueno = yo?.rol === "dueno" || esAdmin;
const local = yo ? buscarLocal(esAdmin ? new URLSearchParams(location.search).get("local") : yo.localId) : null;
const YAPE_FICHABALL = CONFIG.yapeFichaball; // número de Yape de FichaBall para suscripciones (se cambia en js/config.js)
const DIAS_LETRA = ["D", "L", "M", "M", "J", "V", "S"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

if (!yo) location.replace("ingresar.html?volver=panel.html");

// Lo que haga cada persona queda con su nombre en el historial de la reserva
const quien = () => `${yo.nombre} (${esAdmin ? "admin" : esDueno ? "dueño" : "encargado"})`;

function guardarLocal() {
    if (guardarLocalEditado(local)) return true;
    avisar("No se pudo guardar: el navegador se quedó sin espacio. Quita algunas fotos e inténtalo otra vez.", "error");
    return false;
}

function delLocal(r) {
    return r.localId === local.id;
}

// ---------- Avisos cortos (abajo de la pantalla) ----------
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
    toastReloj = setTimeout(() => toast.classList.remove("visible"), 4000);
}

// ---------- Ventana emergente ----------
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

function opcionesHoras(desde, hasta, elegida) {
    let html = "";
    for (let h = desde; h <= hasta; h++) html += `<option value="${h}" ${h === elegida ? "selected" : ""}>${horaTexto(h)}</option>`;
    return html;
}

// =====================================================================
// INICIO Y PESTAÑAS
// =====================================================================
function iniciar() {
    document.title = `Panel de ${local.nombre} – FichaBall`;
    $("panel-titulo").textContent = local.nombre;
    $("panel-rol").textContent = `${yo.nombre} · ${esAdmin ? "Administrador" : esDueno ? "Dueño" : "Encargado"}`;
    $("btn-ver-local").href = `local.html?id=${local.id}`;
    $("btn-salir").addEventListener("click", () => {
        cerrarSesion();
        location.href = "index.html";
    });

    // RF-69: el encargado no ve ingresos, suscripción, datos de pago ni otros encargados
    if (!esDueno) document.querySelectorAll("[data-solo-dueno]").forEach((a) => a.remove());
    if (esDueno) document.querySelectorAll("[data-solo-encargado]").forEach((a) => a.remove());

    const avisos = [];
    if (esAdmin) avisos.push(`<p class="aviso aviso-info">Estás viendo este local como administrador. <a href="admin.html#locales" style="text-decoration:underline">Volver al panel del admin</a>.</p>`);
    if ((local.estado || "activo") === "suspendido") avisos.push(`<p class="aviso aviso-error">Este local está <strong>suspendido</strong> por FichaBall y no aparece en la web. Tus reservas confirmadas se mantienen.</p>`);
    else if (estadoSuscripcion(local) === "vencida") avisos.push(`<p class="aviso aviso-error">Tu local está <strong>oculto por falta de pago</strong>. Paga tu suscripción para volver a aparecer.</p>`);
    else if (estadoSuscripcion(local) === "gracia") avisos.push(`<p class="aviso aviso-alerta">Tu suscripción venció. Tienes hasta el ${fechaLarga(sumarDias(finSuscripcion(local), AJUSTES.diasGracia))} para pagar antes de que tu local se oculte.</p>`);
    if (esDueno && enLanzamiento()) {
        avisos.push(`<p class="aviso aviso-ok">🎉 Lanzamiento: usas FichaBall <strong>gratis con todas las funciones Pro</strong> hasta el ${fechaLarga(LANZAMIENTO_FIN)}.</p>`);
    }
    // 02, sección 11: en iPhone los avisos solo llegan si la web está instalada en la pantalla de inicio
    if (esIPhone() && !esApp()) avisos.push(`<p class="aviso aviso-info">📲 Para recibir avisos en tu iPhone, instala FichaBall: ${PASOS_IPHONE}</p>`);
    $("panel-aviso").innerHTML = avisos.join("");
    avisosProgramados();

    // Avisos en el celular (RF-67): el navegador pide permiso una vez
    if (!("Notification" in window)) $("btn-push").remove();
    else {
        const pintarPush = () => {
            $("btn-push").textContent = Notification.permission === "granted" ? "🔔 Avisos activados" : Notification.permission === "denied" ? "🔕 Avisos bloqueados en el navegador" : "🔔 Activar avisos en este equipo";
            $("btn-push").disabled = Notification.permission !== "default";
        };
        $("btn-push").addEventListener("click", async () => {
            await Notification.requestPermission();
            pintarPush();
            if (Notification.permission === "granted") new Notification("FichaBall", { body: "Listo: te avisaremos aquí cuando llegue una reserva.", icon: "public/logo-marca.png" });
        });
        pintarPush();
    }

    window.addEventListener("hashchange", mostrarSeccion);
    mostrarSeccion();
    pintarContadorPendientes();

    // Si un cliente sube su captura en otra pestaña, el panel se actualiza solo
    Almacen.alCambiar(["fichaball_reservas"], () => {
        pintarSeccion(seccionActual());
        pintarContadorPendientes();
    });
    setInterval(() => {
        pintarContadorPendientes();
        if (seccionActual() === "pendientes") pintarPendientes();
        if (seccionActual() === "resumen") pintarResumenEncargado(); // la cuenta regresiva y la línea de tiempo se mueven solas
        // cuando termina la hora de una reserva, su dinero pasa de «Ya recibido» a los ingresos de ese día
        if (seccionActual() === "ingresos" && firmaIngresos() !== ultimaFirmaIngresos) pintarIngresos();
    }, 30000);
}

// Avisos programados del local (02, sección 10). En la versión real los envía el servidor cada día.
function avisosProgramados() {
    if (!esDueno || esAdmin) return;
    const para = `local:${local.id}`;
    const faltaLanz = diasDesdeHoy(LANZAMIENTO_FIN);
    [30, 7].forEach((d) => {
        if (enLanzamiento() && faltaLanz <= d) notificar(para, `Faltan ${faltaLanz} días para que termine el lanzamiento gratis. Elige tu plan en Suscripción.`, { enlace: "panel.html#suscripcion", canales: ["web", "correo"], clave: `lanz-${d}-${local.id}` });
    });
    if (!enLanzamiento() && local.vence) {
        const falta = diasDesdeHoy(local.vence);
        [7, 1].forEach((d) => {
            if (falta >= 0 && falta <= d) notificar(para, `Tu suscripción vence en ${falta} día${falta === 1 ? "" : "s"}. Renueva para no perder tu lugar.`, { enlace: "panel.html#suscripcion", canales: ["web", "correo"], clave: `vence-${d}-${local.vence}-${local.id}` });
        });
    }
}

function fechaLarga(iso) {
    return desdeISO(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}

function seccionActual() {
    const pedida = location.hash.slice(1);
    return document.querySelector(`#panel-pestanas [data-seccion="${pedida}"]`) ? pedida : esDueno ? "agenda" : "resumen";
}

function mostrarSeccion() {
    const actual = seccionActual();
    document.querySelectorAll(".panel-seccion").forEach((s) => (s.hidden = s.id !== `sec-${actual}`));
    document.querySelectorAll("#panel-pestanas a").forEach((a) => {
        if (a.dataset.seccion === actual) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
    });
    document.querySelector("#panel-pestanas [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
    pintarSeccion(actual);
}

function pintarSeccion(nombre) {
    ({
        resumen: pintarResumenEncargado,
        agenda: pintarAgenda,
        pendientes: pintarPendientes,
        local: pintarLocal,
        canchas: pintarCanchas,
        eventos: pintarEventos,
        ingresos: pintarIngresos,
        bloqueos: pintarBloqueos,
        retos: pintarRetosPanel,
        suscripcion: pintarSuscripcion,
        encargados: pintarEncargados,
    })[nombre]?.();
}

function pintarContadorPendientes() {
    const n = reservasActualizadas().filter((r) => delLocal(r) && r.estado === "pendiente").length;
    $("cuenta-pendientes").textContent = n || "";
}

// =====================================================================
// AGENDA (RF-22, RF-23)
// =====================================================================
let agCancha = local?.canchas[0].id;
let agFecha = hoyISO();
let agVista = "dia";

const canchaAgenda = () => local.canchas.find((c) => c.id === agCancha) || local.canchas[0];

function horaPasada(fecha, h) {
    return fecha < hoyISO() || (fecha === hoyISO() && h < new Date().getHours());
}

function pintarAgenda() {
    const cancha = canchaAgenda();
    agCancha = cancha.id;
    $("agenda-canchas").innerHTML = local.canchas
        .map((c) => `<button type="button" class="pestana ${c.id === agCancha ? "activa" : ""}" data-id="${c.id}">${esc(c.nombre)}</button>`)
        .join("");
    $("vista-dia").classList.toggle("activa", agVista === "dia");
    $("vista-semana").classList.toggle("activa", agVista === "semana");

    let dias = "";
    for (let i = 0; i <= (local.anticipacionMax ?? ANTICIPACION_MAX_DIAS); i++) {
        const iso = sumarDias(hoyISO(), i);
        const d = desdeISO(iso);
        dias += `<button type="button" class="dia ${iso === agFecha ? "activo" : ""}" data-fecha="${iso}"><small>${i === 0 ? "Hoy" : i === 1 ? "Mañ" : DIAS_CORTOS[d.getDay()]}</small><strong>${d.getDate()}</strong></button>`;
    }
    $("agenda-dias").innerHTML = dias;
    $("agenda-dias").querySelector(".activo")?.scrollIntoView({ block: "nearest", inline: "center" });

    $("agenda-contenido").innerHTML = agVista === "dia" ? agendaDia(cancha, agFecha) : agendaSemana(cancha);
}

// Qué hay en una hora: una reserva real, una de ejemplo, libre o fuera de horario
function bloqueAgenda(cancha, fecha, h) {
    const tarifa = precioHora(cancha, h, fecha);
    if (!tarifa) return null;
    const r = reservaEnBloque(cancha.id, fecha, h);
    if (r) return { tipo: r.estado, r, tarifa };
    const sim = ocupacionSimulada(cancha.id, fecha, h);
    if (sim !== "libre") return { tipo: "ejemplo", tarifa };
    return { tipo: horaPasada(fecha, h) ? "pasada" : "libre", tarifa };
}

function agendaDia(cancha, fecha) {
    const puedePrecios = esDueno || esAdmin; // el encargado puede ocupar horas, pero no cambiar precios
    let filas = "";
    for (let h = cancha.abre; h < cancha.cierra; h++) {
        const b = bloqueAgenda(cancha, fecha, h);
        if (!b) continue;
        const r = b.r;
        const empieza = !r || !horasDeReserva(r).includes(h - 1); // una reserva de varias horas seguidas se muestra en su primera hora
        let estado = "";
        let accion = "";
        if (b.tipo === "libre") {
            estado = `<span class="agenda-libre-txt">Libre</span> <span class="agenda-precio">${soles(b.tarifa.precio)}</span>${b.tarifa.oferta ? ` <b class="etiqueta etiqueta-promo">OFERTA DEL DÍA</b>` : b.tarifa.promo ? ` <b class="etiqueta etiqueta-promo">PROMO</b>` : ""}`;
            accion = `<button type="button" class="boton boton-chico boton-borde" data-bloquear="${h}">Ocupado</button>
                ${!puedePrecios ? "" : b.tarifa.oferta
                    ? `<button type="button" class="boton boton-chico boton-borde" data-quitar-oferta="${h}">Quitar oferta</button>`
                    : `<button type="button" class="boton boton-chico boton-borde" data-oferta="${h}">Oferta</button>`}`;
        } else if (b.tipo === "pasada") {
            estado = `<span class="texto-suave">Libre (ya pasó)</span>`;
        } else if (b.tipo === "ejemplo") {
            estado = `<span class="texto-suave">Reservada (dato de ejemplo)</span>`;
        } else if (!empieza) {
            let ini = h;
            while (horasDeReserva(r).includes(ini - 1)) ini--;
            estado = `<span class="texto-suave">↳ sigue la reserva de ${horaTexto(ini)}</span>`;
        } else if (b.tipo === "bloqueo_manual") {
            estado = `<span class="estado estado-bloqueo">Ocupada</span> ${esc(r.motivo)}${r.nombre ? ` · ${esc(r.nombre)}` : ""}${r.monto ? ` <span class="pago-ok">✓ Ya pagó ${soles(r.monto)}</span>` : ""}`;
            accion = `<button type="button" class="boton boton-chico boton-borde" data-quitar="${r.codigo}">Quitar</button>`;
        } else if (b.tipo === "apartada") {
            estado = `<span class="estado estado-apartada">Apartada</span> ${esc(r.nombre)} está pagando`;
        } else if (b.tipo === "pendiente") {
            estado = `<span class="estado estado-pendiente">Por confirmar</span> ${esc(r.nombre)}`;
            accion = `<a class="boton boton-chico" href="#pendientes">Revisar</a>`;
        } else if (b.tipo === "confirmada") {
            estado = `<span class="estado estado-confirmada">Confirmada</span> ${esc(r.nombre)} · ${esc(r.celular)}${r.saldo > 0 ? ` · cobrar ${soles(r.saldo)}` : ""}`;
            accion = `<button type="button" class="boton boton-chico boton-borde" data-detalle="${r.codigo}">Ver</button>`;
        }
        filas += `
            <div class="agenda-fila agenda-${b.tipo}">
                <strong>${horaTexto(h)}</strong>
                <div>${estado}</div>
                <div>${accion}</div>
            </div>`;
    }
    return filas
        ? `<div class="caja agenda">${filas}</div>`
        : `<div class="caja"><p class="texto-suave">${esc(cancha.nombre)} no atiende el ${DIAS_LARGOS[desdeISO(fecha).getDay()]}. Puedes cambiarlo en <a href="#canchas" style="color:var(--verde)">Canchas y tarifas</a>.</p></div>`;
}

function agendaSemana(cancha) {
    let html = "";
    for (let i = 0; i < 7; i++) {
        const fecha = sumarDias(agFecha, i);
        let total = 0;
        let ocupadas = 0;
        const reservas = new Map();
        for (let h = cancha.abre; h < cancha.cierra; h++) {
            const b = bloqueAgenda(cancha, fecha, h);
            if (!b) continue;
            total++;
            if (!["libre", "pasada"].includes(b.tipo)) ocupadas++;
            if (b.r) reservas.set(b.r.codigo, b.r);
        }
        const lista = [...reservas.values()]
            .map((r) => `<li><span class="estado estado-${r.estado === "bloqueo_manual" ? "bloqueo" : r.estado}">${r.estado === "bloqueo_manual" ? "Bloqueo" : r.estado}</span> ${textoHoras(r)} · ${esc(r.nombre || r.motivo)}</li>`)
            .join("");
        html += `
            <button type="button" class="caja semana-dia" data-ir="${fecha}">
                <span class="semana-cabeza"><strong>${fechaTexto(fecha)}</strong><span class="texto-suave">${total ? `${ocupadas} de ${total} horas ocupadas` : "No atiende"}</span></span>
                ${total ? `<span class="barra-ocupacion"><i style="width:${Math.round((ocupadas / total) * 100)}%"></i></span>` : ""}
                ${lista ? `<ul class="semana-lista">${lista}</ul>` : ""}
            </button>`;
    }
    return `<div class="semana">${html}</div>`;
}

$("agenda-canchas").addEventListener("click", (e) => {
    const b = e.target.closest(".pestana");
    if (!b) return;
    agCancha = b.dataset.id;
    pintarAgenda();
});
$("agenda-dias").addEventListener("click", (e) => {
    const b = e.target.closest(".dia");
    if (!b) return;
    agFecha = b.dataset.fecha;
    pintarAgenda();
});
$("btn-precios").hidden = !(esDueno || esAdmin);
$("btn-precios").addEventListener("click", () => { if (esDueno || esAdmin) abrirCancha(canchaAgenda()); });
$("vista-dia").addEventListener("click", () => { agVista = "dia"; pintarAgenda(); });
$("vista-semana").addEventListener("click", () => { agVista = "semana"; pintarAgenda(); });

$("agenda-contenido").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.ir) {
        agFecha = t.dataset.ir;
        agVista = "dia";
        return pintarAgenda();
    }
    if (t.dataset.bloquear) return abrirBloqueo(Number(t.dataset.bloquear));
    if ((t.dataset.oferta || t.dataset.quitarOferta) && !(esDueno || esAdmin)) return;
    if (t.dataset.oferta) return abrirOferta(Number(t.dataset.oferta));
    if (t.dataset.quitarOferta) {
        const h = Number(t.dataset.quitarOferta);
        const c = canchaAgenda();
        c.ofertas = (c.ofertas || []).filter((o) => !(o.fecha === agFecha && h >= o.desde && h < o.hasta));
        if (guardarLocal()) avisar("Oferta quitada. La hora vuelve a su precio normal.");
        return pintarAgenda();
    }
    if (t.dataset.quitar && confirm("¿Quitar este bloqueo? La hora volverá a estar libre en la web.")) {
        cambiarEstado(t.dataset.quitar, "cancelada", quien(), "Bloqueo quitado por el local");
        avisar("Bloqueo quitado. La hora ya está libre en la web.");
        return pintarAgenda();
    }
    if (t.dataset.detalle) abrirDetalle(t.dataset.detalle);
});

// ---------- Detalle de una reserva confirmada: cancelar, no vino, bloquear, reportar ----------
function abrirDetalle(codigo) {
    const r = reservasActualizadas().find((x) => x.codigo === codigo);
    if (!r) return;
    const empezo = r.fecha < hoyISO() || (r.fecha === hoyISO() && new Date().getHours() >= r.desde);
    const bloqueado = celularBloqueado(local.id, r.celular);
    abrirModal(`
        <h2 id="modal-titulo">${esc(r.nombre)}</h2>
        <div class="resumen">
            <div><span class="texto-suave">Cancha</span><span>${esc(r.canchaNombre)}</span></div>
            <div><span class="texto-suave">Día y hora</span><span>${fechaTexto(r.fecha)} · ${textoHoras(r)}</span></div>
            <div><span class="texto-suave">Celular</span><a href="${enlaceWhatsApp("51" + r.celular, `Hola ${r.nombre}, te escribo de ${local.nombre} por tu reserva ${r.codigo}.`)}" target="_blank" rel="noopener" style="color:var(--verde)">💬 ${esc(r.celular)}</a></div>
            <div><span class="texto-suave">Pagó por Yape</span><span>${soles(r.adelanto)}</span></div>
            <div><span class="texto-suave">Saldo en el local</span><strong>${soles(r.saldo)}</strong></div>
            <div><span class="texto-suave">Código</span><span>${r.codigo}</span></div>
        </div>
        <details class="historial"><summary>Historial</summary>
            <ul>${(r.historial || []).map((h) => `<li>${new Date(h.cuando).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · ${h.de || "nueva"} → ${h.a} · ${esc(h.quien)}${h.motivo ? ` · ${esc(h.motivo)}` : ""}</li>`).join("")}</ul>
        </details>
        <div class="acciones">
            ${empezo ? `<button type="button" class="boton boton-chico boton-borde" id="d-noshow">No vino</button>` : ""}
            <button type="button" class="boton boton-chico boton-borde" id="d-cancelar">Cancelar reserva</button>
            ${bloqueado ? "" : `<button type="button" class="boton boton-chico boton-borde" id="d-bloquear">Bloquear celular</button>`}
            <button type="button" class="boton boton-chico boton-borde" id="d-reportar">Reportar jugador</button>
        </div>
        <div id="d-formulario"></div>
        <button type="button" class="boton boton-ancho" data-cerrar style="margin-top:8px">Cerrar</button>`);

    $("d-noshow")?.addEventListener("click", () => {
        if (!confirm("¿Confirmas que el cliente no se presentó? Cuenta como falta para ese celular.")) return;
        cambiarEstado(r.codigo, "no_show", quien(), "El cliente no se presentó");
        cerrarModal();
        pintarAgenda();
        avisar("Marcado como no se presentó.");
    });
    $("d-bloquear")?.addEventListener("click", () => {
        if (!confirm(`¿Bloquear el celular ${r.celular}? No podrá reservar en tu local.`)) return;
        bloquearCelular(r.celular, "Bloqueado desde una reserva");
        cerrarModal();
        avisar(`El celular ${r.celular} ya no puede reservar en tu local.`);
    });
    // RF-70, RN-43: cancelar una reserva pagada exige motivo y deja la devolución pendiente
    $("d-cancelar").addEventListener("click", () => formularioMotivo("Motivo de la cancelación (el cliente lo verá)", "Cancelar reserva", (motivo) => {
        const actual = reservasActualizadas().find((x) => x.codigo === r.codigo);
        if (!ESTADOS_ACTIVOS.includes(actual.estado)) return avisar("Esta reserva ya cambió de estado.", "error");
        cambiarEstado(r.codigo, "cancelada", quien(), motivo, { motivo, devolucion: r.adelanto > 0 ? "pendiente" : undefined, canceladaEn: Date.now() });
        cerrarModal();
        pintarAgenda();
        pintarContadorPendientes();
        avisar(r.adelanto > 0 ? `Reserva cancelada. Devuélvele ${soles(r.adelanto)} por Yape y márcalo en Pendientes.` : "Reserva cancelada.");
    }));
    $("d-reportar").addEventListener("click", () => formularioMotivo("¿Qué pasó con este jugador?", "Enviar reporte", (motivo) => {
        crearReporte({ tipo: "jugador", autor: `local:${local.id}`, autorNombre: local.nombre, objetivo: r.celular, objetivoNombre: `${r.nombre} (${r.celular})`, localId: local.id, reserva: r.codigo, motivo: "Reporte de un local", descripcion: motivo });
        cerrarModal();
        avisar("Reporte enviado al equipo de FichaBall.");
    }));
}

function formularioMotivo(etiqueta, boton, alEnviar) {
    $("d-formulario").innerHTML = `
        <form class="formulario" id="form-motivo" novalidate>
            <label class="campo">${etiqueta}
                <textarea id="d-motivo" maxlength="300" style="min-height:80px"></textarea>
            </label>
            <div id="error-motivo" aria-live="polite"></div>
            <button class="boton">${boton}</button>
        </form>`;
    $("d-motivo").focus();
    $("form-motivo").addEventListener("submit", (e) => {
        e.preventDefault();
        const motivo = $("d-motivo").value.trim();
        if (motivo.length < 5) return errorEn("error-motivo", "Escribe el motivo en pocas palabras.", "d-motivo");
        alEnviar(motivo);
    });
}

// ---------- Cancelar las reservas del día en bloque (02, sección 11: corte de luz) ----------
// Un solo motivo para todas; cada una queda con devolución pendiente si pagó y cada cliente recibe su aviso.
$("btn-cancelar-dia").addEventListener("click", () => {
    const afectadas = (desdeH) => reservasActualizadas().filter((r) => delLocal(r) && r.fecha === agFecha && ["apartada", "pendiente", "confirmada"].includes(r.estado) && r.desde >= desdeH);
    let horas = "";
    for (let h = 0; h < 24; h++) horas += `<option value="${h}" ${h === 0 ? "selected" : ""}>${horaTexto(h)}</option>`;
    abrirModal(`
        <h2 id="modal-titulo">Cancelar las reservas del día</h2>
        <p>${fechaTexto(agFecha)} · todas las canchas de ${esc(local.nombre)}. Los bloqueos tuyos no se tocan.</p>
        <form class="formulario" id="form-cancelar-dia" novalidate>
            <label class="campo">Cancelar las que empiezan desde las
                <select id="cd-desde">${horas}</select>
            </label>
            <p class="aviso aviso-alerta" id="cd-cuenta" style="margin:0"></p>
            <label class="campo">Motivo (cada cliente lo verá)
                <textarea id="cd-motivo" maxlength="300" style="min-height:80px" placeholder="Ej. Corte de luz en la zona…"></textarea>
            </label>
            <div id="error-cd" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton" style="background:var(--rojo);border-color:var(--rojo);color:#fff">Cancelar todas</button>
                <button type="button" class="boton boton-borde" data-cerrar>Volver</button>
            </div>
        </form>`);
    const contar = () => {
        const n = afectadas(Number($("cd-desde").value)).length;
        $("cd-cuenta").textContent = n ? `Se cancelarán ${n} reserva${n === 1 ? "" : "s"}.` : "No hay reservas para cancelar desde esa hora.";
    };
    $("cd-desde").addEventListener("change", contar);
    contar();
    $("form-cancelar-dia").addEventListener("submit", (e) => {
        e.preventDefault();
        const lista = afectadas(Number($("cd-desde").value));
        const motivo = $("cd-motivo").value.trim();
        if (!lista.length) return errorEn("error-cd", "No hay reservas para cancelar desde esa hora.", "cd-desde");
        if (motivo.length < 5) return errorEn("error-cd", "Escribe el motivo: cada cliente lo verá.", "cd-motivo");
        lista.forEach((r) => cambiarEstado(r.codigo, "cancelada", quien(), motivo, { motivo, devolucion: r.adelanto > 0 && r.estado !== "apartada" ? "pendiente" : undefined, canceladaEn: Date.now() }));
        cerrarModal();
        pintarAgenda();
        pintarContadorPendientes();
        avisar(`${lista.length} reserva${lista.length === 1 ? "" : "s"} cancelada${lista.length === 1 ? "" : "s"}. Devuelve los adelantos por Yape y márcalos en Pendientes.`);
    });
});

// ---------- Oferta de un solo día: baja el precio de una o más horas libres solo para esta fecha ----------
// Para ofertas que se repiten cada semana usa «Precios y ofertas» (franjas con la casilla de promoción).
function abrirOferta(desde) {
    const cancha = canchaAgenda();
    const normal = precioHora({ ...cancha, ofertas: [] }, desde, agFecha).precio;
    let ultima = desde;
    while (ultima + 1 < cancha.cierra && bloqueAgenda(cancha, agFecha, ultima + 1)?.tipo === "libre" && !bloqueAgenda(cancha, agFecha, ultima + 1).tarifa.oferta) ultima++;
    abrirModal(`
        <h2 id="modal-titulo">Poner una oferta</h2>
        <p>${esc(cancha.nombre)} · ${fechaTexto(agFecha)} desde las ${horaTexto(desde)}. Precio normal: <strong>${soles(normal)}</strong>. La oferta vale solo para este día.</p>
        <form class="formulario" id="form-oferta" novalidate>
            <label class="campo">Hasta
                <select id="o-hasta">${opcionesHoras(desde + 1, ultima + 1, desde + 1)}</select>
            </label>
            <label class="campo">Precio de oferta por hora (S/)
                <input type="number" id="o-precio" min="1" step="1" inputmode="numeric" placeholder="Ej. ${Math.max(Math.round(normal * 0.8), 1)}">
            </label>
            <div id="error-oferta" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">Poner oferta</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);
    $("form-oferta").addEventListener("submit", (e) => {
        e.preventDefault();
        const hasta = Number($("o-hasta").value);
        const precio = Number($("o-precio").value);
        if (!(precio > 0)) return errorEn("error-oferta", "Escribe el precio de la oferta en soles, por ejemplo 35.", "o-precio");
        if (precio >= normal) return errorEn("error-oferta", `Una oferta debe costar menos que el precio normal (${soles(normal)}).`, "o-precio");
        cancha.ofertas = [...(cancha.ofertas || []).filter((o) => o.fecha >= hoyISO()), { fecha: agFecha, desde, hasta, precio }];
        if (!guardarLocal()) return;
        cerrarModal();
        pintarAgenda();
        avisar(`Oferta puesta: ${rangoTexto(desde, hasta)} a ${soles(precio)} por hora. Los clientes la ven con la etiqueta PROMO.`);
    });
}

// ---------- Bloqueo manual (RF-22, RF-55) ----------
function abrirBloqueo(desde) {
    const cancha = canchaAgenda();
    // Puede bloquear varias horas seguidas mientras sigan libres
    let ultima = desde;
    while (ultima + 1 < cancha.cierra && bloqueAgenda(cancha, agFecha, ultima + 1)?.tipo === "libre") ultima++;

    abrirModal(`
        <h2 id="modal-titulo">Marcar hora como ocupada</h2>
        <p>${esc(cancha.nombre)} · ${fechaTexto(agFecha)} desde las ${horaTexto(desde)}. Úsalo cuando alguien reservó por teléfono, en el local o ya te pagó, para que nadie más la tome en la web.</p>
        <form class="formulario" id="form-bloqueo" novalidate>
            <label class="campo">Hasta
                <select id="b-hasta">${opcionesHoras(desde + 1, ultima + 1, desde + 1)}</select>
            </label>
            <label class="campo">Motivo
                <select id="b-motivo">
                    <option>Ya pagó por Yape</option>
                    <option>Ya pagó en efectivo</option>
                    <option>Reserva por teléfono</option>
                    <option>Reserva en el local</option>
                    <option>Mantenimiento</option>
                    <option>Otro</option>
                </select>
            </label>
            <label class="campo">Nombre de quien reservó (opcional)
                <input type="text" id="b-nombre" maxlength="60" autocomplete="off">
            </label>
            <label class="campo">Celular (opcional)
                <input type="tel" id="b-celular" inputmode="numeric" autocomplete="off">
            </label>
            <label class="campo">Monto que ya pagó (opcional, cuenta en tus ingresos)
                <input type="number" id="b-monto" min="0" step="1" inputmode="numeric" placeholder="Ej. 80">
            </label>
            <div id="error-bloqueo" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">Bloquear</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);

    $("form-bloqueo").addEventListener("submit", (e) => {
        e.preventDefault();
        const hasta = Number($("b-hasta").value);
        const celularTexto = $("b-celular").value.trim();
        const celular = celularTexto ? normalizarCelular(celularTexto) : "";
        const monto = $("b-monto").value === "" ? 0 : Number($("b-monto").value);
        if (celularTexto && !celular) return errorEn("error-bloqueo", "Escribe un celular de 9 dígitos que empiece con 9, o déjalo vacío.", "b-celular");
        if (!(monto >= 0) || monto > 5000) return errorEn("error-bloqueo", "Escribe el monto en soles, sin letras (por ejemplo 80), o déjalo vacío.", "b-monto");

        // Nunca doble reserva: se vuelve a revisar justo antes de guardar
        for (let h = desde; h < hasta; h++) {
            if (bloqueAgenda(cancha, agFecha, h)?.tipo !== "libre") {
                cerrarModal();
                pintarAgenda();
                return avisar("Esa hora acaba de ocuparse. Elige otra.", "error");
            }
        }
        const lista = reservasActualizadas();
        lista.push({
            codigo: nuevoCodigo(),
            localId: local.id,
            canchaId: cancha.id,
            canchaNombre: cancha.nombre,
            fecha: agFecha,
            desde, hasta,
            total: monto, adelanto: 0, saldo: 0, monto,
            motivo: $("b-motivo").value,
            nombre: $("b-nombre").value.trim(),
            celular,
            estado: "bloqueo_manual",
            creada: Date.now(),
            historial: [{ de: null, a: "bloqueo_manual", quien: quien(), motivo: $("b-motivo").value, cuando: Date.now() }],
        });
        guardarReservas(lista);
        cerrarModal();
        pintarAgenda();
        avisar(`Listo: ${rangoTexto(desde, hasta)} quedó bloqueada y ya no se puede reservar en la web.`);
    });
}

// =====================================================================
// RESERVAS POR CONFIRMAR (RF-21, RN-07, RN-41)
// =====================================================================
// número que acompaña al título; se pone ámbar cuando hay algo por hacer
function marcarChip(id, n) {
    const chip = document.getElementById(id);
    if (!chip) return;
    chip.textContent = n;
    chip.classList.toggle("hay", n > 0);
}

function pintarPendientes() {
    const lista = reservasActualizadas()
        .filter((r) => delLocal(r) && r.estado === "pendiente")
        .sort((a, b) => (a.fecha + String(a.desde).padStart(2, "0")).localeCompare(b.fecha + String(b.desde).padStart(2, "0")));

    $("lista-pendientes").innerHTML = lista.length
        ? lista.map((r) => `
            <article class="caja pendiente">
                ${r.captura
                    ? `<button type="button" class="pendiente-captura" data-ver="${r.codigo}" aria-label="Ver captura en grande"><img src="${r.captura}" alt="Captura de Yape de ${esc(r.nombre)}"></button>`
                    : `<div class="pendiente-captura sin-captura">Sin vista previa</div>`}
                <div>
                    ${r.sospechosa ? `<p class="aviso aviso-alerta" style="margin-top:0">⚠️ <strong>Revisa bien:</strong> este número de operación o esta imagen ya se usó en otra reserva.</p>` : ""}
                    <h3>${esc(r.nombre)}</h3>
                    <div class="resumen" style="margin:8px 0">
                        <div><span class="texto-suave">Cancha</span><span>${esc(r.canchaNombre)}</span></div>
                        <div><span class="texto-suave">Día y hora</span><span>${fechaTexto(r.fecha)} · ${textoHoras(r)}</span></div>
                        <div><span class="texto-suave">N.º de operación</span><strong>${esc(r.operacion)}</strong></div>
                        <div><span class="texto-suave">Debió yapearte</span><strong>${soles(r.adelanto)}</strong></div>
                        ${r.saldo > 0 ? `<div><span class="texto-suave">Saldo en el local</span><span>${soles(r.saldo)}</span></div>` : ""}
                        <div><span class="texto-suave">Código</span><span>${r.codigo}</span></div>
                    </div>
                    <div class="acciones" style="margin-bottom:0">
                        <button type="button" class="boton boton-chico" data-confirmar="${r.codigo}">✔ Confirmar</button>
                        <button type="button" class="boton boton-chico boton-borde" data-rechazar="${r.codigo}">Rechazar</button>
                        <a class="boton boton-chico boton-borde" target="_blank" rel="noopener" href="${enlaceWhatsApp("51" + r.celular, `Hola ${r.nombre}, te escribo de ${local.nombre} por tu reserva ${r.codigo} en FichaBall.`)}">💬 ${esc(r.celular)}</a>
                    </div>
                </div>
            </article>`).join("")
        : `<div class="vacio-lindo"><span class="vacio-icono">✓</span><strong>Todo al día</strong><p>No tienes reservas por confirmar. Cuando un cliente suba su captura de Yape, aparecerá aquí.</p></div>`;
    marcarChip("chip-pendientes", lista.length);
    pintarContadorPendientes();
    pintarDevoluciones();
}

function pintarDevoluciones() {
    const lista = reservasActualizadas().filter((r) => delLocal(r) && ["pendiente", "reportada"].includes(r.devolucion));
    $("lista-devoluciones").innerHTML = lista.length
        ? `<div class="caja">${lista.map((r) => `
            <div class="fila-dato encargado">
                <span><strong>${esc(r.nombre)}</strong> · ${soles(r.adelanto)}<br><span class="texto-suave">${fechaTexto(r.fecha)} ${horaTexto(r.desde)} · Yape ${esc(r.celular)}${r.devolucion === "reportada" ? " · ⚠️ el cliente reportó que no la recibió" : ""}</span></span>
                ${r.devolucion === "pendiente" ? `<button type="button" class="boton boton-chico" data-devuelta="${r.codigo}">Ya la devolví</button>` : ""}
            </div>`).join("")}</div>`
        : `<div class="vacio-lindo"><span class="vacio-icono">💸</span><strong>Sin devoluciones</strong><p>No tienes dinero por devolver. Si cancelas una reserva ya pagada, aparecerá aquí.</p></div>`;
    marcarChip("chip-devoluciones", lista.length);
}

$("lista-devoluciones").addEventListener("click", (e) => {
    const t = e.target.closest("[data-devuelta]");
    if (!t || !confirm("¿Confirmas que ya le devolviste el dinero por Yape?")) return;
    const lista = reservasActualizadas();
    const r = lista.find((x) => x.codigo === t.dataset.devuelta);
    r.devolucion = "devuelta";
    r.historial = [...(r.historial || []), { de: "cancelada", a: "cancelada", quien: quien(), motivo: "Devolución hecha", cuando: Date.now() }];
    guardarReservas(lista);
    if (r.correo) notificar(r.correo, `${local.nombre} marcó que te devolvió ${soles(r.adelanto)}. Confirma si te llegó.`, { enlace: `reserva.html?codigo=${r.codigo}`, canales: ["web", "correo"] });
    pintarDevoluciones();
    avisar("Devolución marcada. El cliente podrá confirmar que la recibió.");
});

// =====================================================================
// CELULARES BLOQUEADOS (RF-39, RN-10, RN-11)
// =====================================================================
function bloquearCelular(celular, motivo) {
    guardarBloqueos([...leerBloqueos(), { localId: local.id, celular, motivo, automatico: false, activo: true, fecha: Date.now(), por: quien() }]);
}

function pintarBloqueos() {
    const lista = leerBloqueos().filter((b) => b.localId === local.id && b.activo);
    $("lista-bloqueos").innerHTML = lista.length
        ? `<div class="caja">${lista.map((b) => `
            <div class="fila-dato encargado">
                <span><strong>${esc(b.celular)}</strong><br><span class="texto-suave">${esc(b.motivo)} · ${b.automatico ? "automático" : "manual"} · ${new Date(b.fecha).toLocaleDateString("es-PE")}</span></span>
                <button type="button" class="boton boton-chico boton-borde" data-desbloquear="${esc(b.celular)}">Desbloquear</button>
            </div>`).join("")}</div>`
        : `<div class="caja"><p class="texto-suave">No tienes celulares bloqueados.</p></div>`;
}

$("lista-bloqueos").addEventListener("click", (e) => {
    const t = e.target.closest("[data-desbloquear]");
    if (!t) return;
    // Al desbloquear, las faltas anteriores ya no cuentan para un nuevo bloqueo automático
    guardarBloqueos(leerBloqueos().map((b) => (b.localId === local.id && b.celular === t.dataset.desbloquear && b.activo ? { ...b, activo: false, desbloqueado: Date.now() } : b)));
    pintarBloqueos();
    avisar(`El celular ${t.dataset.desbloquear} puede volver a reservar.`);
});

$("form-bloquear-celular").addEventListener("submit", (e) => {
    e.preventDefault();
    const celular = normalizarCelular($("bl-celular").value);
    if (!celular) return errorEn("error-bloquear", "Escribe un celular de 9 dígitos que empiece con 9.", "bl-celular");
    if (celularBloqueado(local.id, celular)) return errorEn("error-bloquear", "Ese celular ya está bloqueado.", "bl-celular");
    bloquearCelular(celular, $("bl-motivo").value.trim() || "Bloqueo manual");
    $("form-bloquear-celular").reset();
    $("error-bloquear").innerHTML = "";
    pintarBloqueos();
    avisar(`El celular ${celular} ya no puede reservar en tu local.`);
});

$("lista-pendientes").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const r = reservasActualizadas().find((x) => x.codigo === (t.dataset.confirmar || t.dataset.rechazar || t.dataset.ver));
    if (!r) return;

    if (t.dataset.ver) {
        return abrirModal(`
            <h2 id="modal-titulo">Captura de ${esc(r.nombre)}</h2>
            <img src="${r.captura}" alt="Captura de Yape" class="captura-grande">
            <p style="margin-top:12px">N.º de operación: <strong>${esc(r.operacion)}</strong> · ${soles(r.adelanto)}</p>
            <button type="button" class="boton boton-ancho" data-cerrar>Cerrar</button>`);
    }
    if (r.estado !== "pendiente") {
        pintarPendientes();
        return avisar("Esta reserva ya cambió de estado.", "error");
    }
    if (t.dataset.confirmar) {
        cambiarEstado(r.codigo, "confirmada", quien());
        pintarPendientes();
        return avisar(`Reserva de ${r.nombre} confirmada. La hora queda ocupada.`);
    }
    // RN-07: rechazar exige un motivo
    abrirModal(`
        <h2 id="modal-titulo">Rechazar reserva</h2>
        <p>${esc(r.nombre)} · ${fechaTexto(r.fecha)} ${textoHoras(r)}. La hora volverá a quedar libre.</p>
        <form class="formulario" id="form-rechazo" novalidate>
            <label class="campo">Motivo (el cliente lo verá)
                <select id="x-motivo">
                    <option>No encontré el pago en mi Yape</option>
                    <option>El monto no coincide</option>
                    <option>El número de operación no coincide</option>
                    <option value="otro">Otro motivo</option>
                </select>
            </label>
            <label class="campo oculto" id="x-otro-campo">Escribe el motivo
                <input type="text" id="x-otro" maxlength="140">
            </label>
            <div id="error-rechazo" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton" style="background:var(--rojo);border-color:var(--rojo);color:#fff">Rechazar</button>
                <button type="button" class="boton boton-borde" data-cerrar>Volver</button>
            </div>
        </form>`);
    $("x-motivo").addEventListener("change", () => $("x-otro-campo").classList.toggle("oculto", $("x-motivo").value !== "otro"));
    $("form-rechazo").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const motivo = $("x-motivo").value === "otro" ? $("x-otro").value.trim() : $("x-motivo").value;
        if (motivo.length < 5) return errorEn("error-rechazo", "Escribe el motivo para que el cliente sepa qué pasó.", "x-otro");
        cambiarEstado(r.codigo, "rechazada", quien(), motivo, { motivo });
        cerrarModal();
        pintarPendientes();
        avisar("Reserva rechazada. La hora quedó libre.");
    });
});

// =====================================================================
// MI LOCAL (RF-16, RF-18, RF-20, RF-36, RN-13, RN-15)
// =====================================================================
const VIDEO_PERMITIDO = /^https:\/\/(www\.|m\.|vm\.)?(youtube\.com|youtu\.be|tiktok\.com|instagram\.com)\//i;

function pintarLocal() {
    $("l-nombre").value = local.nombre;
    $("l-descripcion").value = local.descripcion;
    $("l-direccion").value = local.direccion;
    $("l-lat").value = local.lat;
    $("l-lng").value = local.lng;
    $("l-mapa").href = enlaceComoLlegar(local);
    $("l-whatsapp").value = local.whatsapp.replace(/^51/, "");
    $("l-servicios").innerHTML = SERVICIOS.map((s) => `
        <label class="check"><input type="checkbox" value="${esc(s)}" ${local.servicios.includes(s) ? "checked" : ""}> ${esc(s)}</label>`).join("");
    $("l-yape").value = local.yape;
    $("l-titular").value = local.yapeTitular;
    $("l-adelanto").value = String(local.adelanto);
    $("l-politica").value = local.politica;
    $("l-ant-min").value = local.anticipacionMin ?? ANTICIPACION_MIN_H;
    $("l-ant-max").value = local.anticipacionMax ?? ANTICIPACION_MAX_DIAS;
    $("error-local").innerHTML = "";
    pintarMedios();
}

function pintarMedios() {
    const topes = topesDe(local);
    const fotos = local.fotos || [];
    $("l-topes").textContent = `Hasta ${topes.fotos} fotos y ${topes.videos} videos con tu plan${enLanzamiento() ? " (Pro durante el lanzamiento)" : ""}. La portada es la foto que ven los clientes en la lista de canchas: elige la que mejor represente tu local con la estrella ★. Las fotos y videos se guardan al instante.`;
    $("l-fotos").innerHTML = fotos.length
        ? fotos.map((src, i) => `
            <figure>
                <img src="${src}" alt="Foto ${i + 1}">
                ${i === 0 ? `<figcaption>Portada</figcaption>` : ""}
                <div class="fotos-botones">
                    ${i === 0 ? "" : `<button type="button" data-portada="${i}" aria-label="Usar la foto ${i + 1} como portada" title="Hacer portada">★</button>`}
                    <button type="button" data-mover="${i}" data-paso="-1" aria-label="Mover foto ${i + 1} a la izquierda" ${i === 0 ? "disabled" : ""}>←</button>
                    <button type="button" data-mover="${i}" data-paso="1" aria-label="Mover foto ${i + 1} a la derecha" ${i === fotos.length - 1 ? "disabled" : ""}>→</button>
                    <button type="button" data-borrar="${i}" aria-label="Quitar foto ${i + 1}">✕</button>
                </div>
            </figure>`).join("")
        : `<p class="texto-suave">Aún no subes fotos. Mientras tanto se muestra un dibujo de cancha.</p>`;
    $("l-subir-fotos").disabled = fotos.length >= topes.fotos;
    $("l-videos").innerHTML = local.videos.map((v, i) => `
        <div class="fila-dato"><a href="${esc(v)}" target="_blank" rel="noopener" class="enlace-video">🎬 ${esc(v)}</a>
            <button type="button" class="boton boton-chico boton-borde" data-quitar-video="${i}">Quitar</button></div>`).join("");
    $("l-agregar-video").disabled = local.videos.length >= topes.videos;
    $("l-qr-vista").innerHTML = local.qr
        ? `<img class="qr qr-imagen" src="${local.qr}" alt="Tu QR de Yape">`
        : `<div class="qr-vacio">Sin QR</div>`;
}

$("l-subir-fotos").addEventListener("change", async () => {
    const topes = topesDe(local);
    const archivos = [...$("l-subir-fotos").files];
    local.fotos = local.fotos || [];
    const espacio = topes.fotos - local.fotos.length;
    for (const f of archivos.slice(0, espacio)) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) continue;
        const foto = await reducirImagen(f, 800, 0.72);
        if (foto) local.fotos.push(foto);
    }
    $("l-subir-fotos").value = "";
    if (guardarLocal()) {
        avisar(archivos.length > espacio ? `Se agregaron ${Math.max(espacio, 0)} fotos: tu plan permite ${topes.fotos} en total.` : "Fotos agregadas.", archivos.length > espacio ? "error" : "ok");
    }
    pintarMedios();
});

$("l-fotos").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.portada !== undefined) {
        // la foto elegida pasa al primer lugar: es la que se ve en las tarjetas de canchas
        const [elegida] = local.fotos.splice(Number(t.dataset.portada), 1);
        local.fotos.unshift(elegida);
    } else if (t.dataset.borrar !== undefined) {
        local.fotos.splice(Number(t.dataset.borrar), 1);
    } else {
        const i = Number(t.dataset.mover);
        const j = i + Number(t.dataset.paso);
        [local.fotos[i], local.fotos[j]] = [local.fotos[j], local.fotos[i]];
    }
    guardarLocal();
    pintarMedios();
});

$("l-agregar-video").addEventListener("click", () => {
    const url = $("l-video-nuevo").value.trim();
    if (!VIDEO_PERMITIDO.test(url)) {
        $("l-video-nuevo").focus();
        return avisar("Pega un enlace de YouTube, TikTok o Instagram que empiece con https://", "error");
    }
    if (local.videos.length >= topesDe(local).videos) return avisar(`Tu plan permite ${topesDe(local).videos} videos.`, "error");
    local.videos.push(url);
    $("l-video-nuevo").value = "";
    if (guardarLocal()) avisar("Video agregado.");
    pintarMedios();
});

$("l-videos").addEventListener("click", (e) => {
    const t = e.target.closest("[data-quitar-video]");
    if (!t) return;
    local.videos.splice(Number(t.dataset.quitarVideo), 1);
    guardarLocal();
    pintarMedios();
});

$("l-qr").addEventListener("change", async () => {
    const f = $("l-qr").files[0];
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return avisar("El QR debe ser una imagen JPG, PNG o WEBP.", "error");
    const qr = await reducirImagen(f, 500, 0.9);
    if (!qr) return avisar("No se pudo leer la imagen. Prueba con otra captura del QR.", "error");
    local.qr = qr;
    $("l-qr").value = "";
    if (guardarLocal()) avisar("QR de Yape guardado. Tus clientes lo verán al pagar.");
    pintarMedios();
});

$("form-local").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = (msg, campo) => errorEn("error-local", msg, campo);
    const nombre = $("l-nombre").value.trim();
    const lat = Number($("l-lat").value.replace(",", "."));
    const lng = Number($("l-lng").value.replace(",", "."));
    const whatsapp = normalizarCelular($("l-whatsapp").value);
    const yape = normalizarCelular($("l-yape").value);
    const antMin = Number($("l-ant-min").value);
    const antMax = Number($("l-ant-max").value);
    const politica = $("l-politica").value.trim();

    if (nombre.length < 3) return err("Escribe el nombre del local.", "l-nombre");
    if ($("l-direccion").value.trim().length < 5) return err("Escribe la dirección para que los clientes lleguen.", "l-direccion");
    if (!$("l-lat").value || !(lat >= -90 && lat <= 90)) return err("La latitud debe ser un número, por ejemplo -10.7539.", "l-lat");
    if (!$("l-lng").value || !(lng >= -180 && lng <= 180)) return err("La longitud debe ser un número, por ejemplo -77.7606.", "l-lng");
    if (!whatsapp) return err("Escribe el WhatsApp del local: 9 dígitos que empiecen con 9.", "l-whatsapp");
    if (!yape) return err("Escribe tu número de Yape: 9 dígitos que empiecen con 9.", "l-yape");
    if ($("l-titular").value.trim().length < 3) return err("Escribe el nombre que aparece en tu Yape, para que el cliente confirme que paga a la persona correcta.", "l-titular");
    if (politica.length < 10) return err("Escribe tu política de cancelación. El cliente la ve antes de pagar.", "l-politica");
    if (!Number.isInteger(antMin) || antMin < 0 || antMin > 24) return err("La anticipación mínima va de 0 a 24 horas.", "l-ant-min");
    if (!Number.isInteger(antMax) || antMax < 1 || antMax > 60) return err("Los días adelante van de 1 a 60.", "l-ant-max");

    Object.assign(local, {
        nombre,
        descripcion: $("l-descripcion").value.trim(),
        direccion: $("l-direccion").value.trim(),
        lat, lng,
        whatsapp: "51" + whatsapp,
        servicios: [...$("l-servicios").querySelectorAll("input:checked")].map((i) => i.value),
        yape: yape.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3"),
        yapeTitular: $("l-titular").value.trim(),
        adelanto: Number($("l-adelanto").value),
        politica,
        anticipacionMin: antMin,
        anticipacionMax: antMax,
    });
    if (!guardarLocal()) return;
    $("panel-titulo").textContent = local.nombre;
    pintarLocal();
    $("error-local").innerHTML = `<p class="aviso aviso-ok">Cambios guardados. <a href="local.html?id=${local.id}" style="text-decoration:underline">Ver cómo se ve tu local</a>.</p>`;
});

// =====================================================================
// CANCHAS Y TARIFAS (RF-17, RF-19, RF-59, RN-36, RN-65)
// =====================================================================
function diasTexto(dias) {
    if (!dias || dias.length === 7) return "Todos los días";
    const orden = [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d));
    if (orden.join() === "1,2,3,4,5") return "Lunes a viernes";
    if (orden.join() === "6,0") return "Sábado y domingo";
    return orden.map((d) => DIAS_CORTOS[d]).join(", ");
}

function pintarCanchas() {
    $("lista-canchas").innerHTML = local.canchas.map((c) => `
        <article class="caja cancha-panel">
            <div class="cancha-cabeza">
                <h3>${esc(c.nombre)}</h3>
                <div class="acciones" style="margin:0">
                    <button type="button" class="boton boton-chico" data-editar="${c.id}">Editar</button>
                    <button type="button" class="boton boton-chico boton-borde" data-eliminar="${c.id}">Eliminar</button>
                </div>
            </div>
            <p class="texto-suave">${Object.entries(c.deportes).map(([d, f]) => `${d} ${f.join(" / ")}`).join(" · ")}</p>
            <p class="texto-suave">${esc(c.superficie)} · ${c.techada ? "Techada" : "Al aire libre"} · ${c.luz ? "Con iluminación" : "Sin iluminación"} · Atiende ${rangoTexto(c.abre, c.cierra)}</p>
            <table class="tabla">
                <thead><tr><th>Días</th><th>Horas</th><th>Precio</th></tr></thead>
                <tbody>${c.tarifas.map((t) => `
                    <tr><td>${diasTexto(t.dias)}</td><td>${rangoTexto(t.desde, t.hasta)}</td>
                    <td><strong>${soles(t.precio)}</strong>${t.promo ? ` <b class="etiqueta etiqueta-promo">PROMO</b>` : ""}</td></tr>`).join("")}
                </tbody>
            </table>
        </article>`).join("");
}

$("lista-canchas").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.editar) return abrirCancha(local.canchas.find((c) => c.id === t.dataset.editar));
    if (t.dataset.eliminar) {
        const c = local.canchas.find((x) => x.id === t.dataset.eliminar);
        if (local.canchas.length === 1) return avisar("Tu local necesita al menos una cancha. Edítala en vez de eliminarla.", "error");
        const futuras = reservasActualizadas().filter((r) => r.canchaId === c.id && r.fecha >= hoyISO() && ESTADOS_ACTIVOS.includes(r.estado));
        if (futuras.length) return avisar(`${c.nombre} tiene ${futuras.length} reserva(s) por jugar. Espera a que pasen antes de eliminarla.`, "error");
        if (!confirm(`¿Eliminar ${c.nombre}? Dejará de verse en la web.`)) return;
        local.canchas = local.canchas.filter((x) => x.id !== c.id);
        if (guardarLocal()) avisar(`${c.nombre} eliminada.`);
        pintarCanchas();
    }
});

$("btn-nueva-cancha").addEventListener("click", () => abrirCancha(null));

function filaTarifa(t = { dias: [0, 1, 2, 3, 4, 5, 6], desde: 8, hasta: 18, precio: 50, promo: false }) {
    const dias = t.dias || [0, 1, 2, 3, 4, 5, 6];
    return `
        <fieldset class="tarifa-fila">
            <legend class="texto-suave">Franja</legend>
            <div class="dias-semana">
                ${[1, 2, 3, 4, 5, 6, 0].map((d) => `
                    <label title="${DIAS_LARGOS[d]}"><input type="checkbox" value="${d}" ${dias.includes(d) ? "checked" : ""}><span>${DIAS_LETRA[d]}</span></label>`).join("")}
            </div>
            <div class="tarifa-datos">
                <label class="campo">Desde<select data-campo="desde">${opcionesHoras(0, 23, t.desde)}</select></label>
                <label class="campo">Hasta<select data-campo="hasta">${opcionesHoras(1, 24, t.hasta)}</select></label>
                <label class="campo">Precio S/<input type="number" data-campo="precio" min="1" step="1" inputmode="numeric" value="${t.precio}"></label>
            </div>
            <div class="tarifa-pie">
                <label class="check"><input type="checkbox" data-campo="promo" ${t.promo ? "checked" : ""}> Hora PROMO</label>
                <button type="button" class="boton boton-chico boton-borde" data-quitar-franja>Quitar franja</button>
            </div>
        </fieldset>`;
}

function abrirCancha(cancha) {
    const c = cancha || { nombre: `Cancha ${local.canchas.length + 1}`, deportes: {}, superficie: SUPERFICIES[0], techada: false, luz: true, abre: 8, cierra: 23, tarifas: [{ dias: [0, 1, 2, 3, 4, 5, 6], desde: 8, hasta: 18, precio: 50 }, { dias: [0, 1, 2, 3, 4, 5, 6], desde: 18, hasta: 23, precio: 70 }] };
    abrirModal(`
        <h2 id="modal-titulo">${cancha ? "Editar cancha" : "Nueva cancha"}</h2>
        <form class="formulario" id="form-cancha" novalidate>
            <label class="campo">Nombre o número de la cancha
                <input type="text" id="c-nombre" maxlength="40" value="${esc(c.nombre)}" placeholder="Ej. Cancha 1…">
                <span style="font-weight:500">Es lo que ven los clientes al reservar: «Cancha 1», «Cancha 2»…</span>
            </label>
            <fieldset class="campo">
                <legend>Deportes y formatos que se juegan aquí</legend>
                ${Object.entries(DEPORTES).map(([d, info]) => `
                    <div class="deporte-formatos">
                        <strong>${d}</strong>
                        <div class="checks">${info.formatos.map((f) => `
                            <label class="check"><input type="checkbox" data-deporte="${d}" value="${f}" ${c.deportes[d]?.includes(f) ? "checked" : ""}> ${f}</label>`).join("")}
                        </div>
                    </div>`).join("")}
            </fieldset>
            <label class="campo">Superficie
                <select id="c-superficie">${SUPERFICIES.map((s) => `<option ${s === c.superficie ? "selected" : ""}>${s}</option>`).join("")}</select>
            </label>
            <div class="checks">
                <label class="check"><input type="checkbox" id="c-techada" ${c.techada ? "checked" : ""}> Techada</label>
                <label class="check"><input type="checkbox" id="c-luz" ${c.luz ? "checked" : ""}> Con iluminación</label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Abre a las<select id="c-abre">${opcionesHoras(0, 23, c.abre)}</select></label>
                <label class="campo">Cierra a las<select id="c-cierra">${opcionesHoras(1, 24, c.cierra)}</select></label>
            </div>
            <div>
                <h3 class="panel-mini">Tarifas por franja</h3>
                <p class="texto-suave" style="font-size:.88rem">Las horas que no tengan precio un día no se podrán reservar ese día. Cambiar un precio no afecta las reservas ya hechas.</p>
                <div id="c-tarifas">${c.tarifas.map(filaTarifa).join("")}</div>
                <button type="button" class="boton boton-chico boton-borde" id="c-agregar-franja" style="margin-top:8px">+ Agregar franja</button>
            </div>
            <div id="error-cancha" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">Guardar cancha</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);

    $("c-agregar-franja").addEventListener("click", () => {
        $("c-tarifas").insertAdjacentHTML("beforeend", filaTarifa());
    });
    $("c-tarifas").addEventListener("click", (e) => {
        if (e.target.closest("[data-quitar-franja]")) e.target.closest(".tarifa-fila").remove();
    });

    $("form-cancha").addEventListener("submit", (e) => {
        e.preventDefault();
        const err = (msg, campo) => errorEn("error-cancha", msg, campo);
        const nombre = $("c-nombre").value.trim();
        const deportes = {};
        document.querySelectorAll("#form-cancha [data-deporte]:checked").forEach((i) => {
            (deportes[i.dataset.deporte] ||= []).push(i.value);
        });
        const abre = Number($("c-abre").value);
        const cierra = Number($("c-cierra").value);
        const tarifas = [...document.querySelectorAll("#c-tarifas .tarifa-fila")].map((f) => ({
            dias: [...f.querySelectorAll(".dias-semana input:checked")].map((i) => Number(i.value)),
            desde: Number(f.querySelector('[data-campo="desde"]').value),
            hasta: Number(f.querySelector('[data-campo="hasta"]').value),
            precio: Number(f.querySelector('[data-campo="precio"]').value),
            promo: f.querySelector('[data-campo="promo"]').checked,
        }));

        if (nombre.length < 2) return err("Ponle un nombre a la cancha, por ejemplo «Cancha 1».", "c-nombre");
        if (local.canchas.some((x) => x.nombre.toLowerCase() === nombre.toLowerCase() && x.id !== cancha?.id)) return err("Ya tienes una cancha con ese nombre.", "c-nombre");
        if (!Object.keys(deportes).length) return err("Marca al menos un deporte y formato.");
        if (abre >= cierra) return err("La hora de cierre debe ser después de la de apertura.", "c-cierra");
        if (!tarifas.length) return err("Agrega al menos una franja con precio.", "c-agregar-franja");

        for (const [n, t] of tarifas.entries()) {
            const cual = `La franja ${n + 1}`;
            if (!t.dias.length) return err(`${cual} no tiene días marcados.`);
            if (t.desde >= t.hasta) return err(`${cual}: la hora final debe ser después de la inicial.`);
            if (t.desde < abre || t.hasta > cierra) return err(`${cual} está fuera del horario de atención (${rangoTexto(abre, cierra)}).`);
            if (!(t.precio > 0) || t.precio > 1000) return err(`${cual}: escribe un precio en soles entre 1 y 1000.`);
        }
        // No pueden cruzarse dos franjas el mismo día (02, sección 4)
        for (let i = 0; i < tarifas.length; i++) {
            for (let j = i + 1; j < tarifas.length; j++) {
                const a = tarifas[i];
                const b = tarifas[j];
                const dia = a.dias.find((d) => b.dias.includes(d));
                if (dia !== undefined && a.desde < b.hasta && b.desde < a.hasta) {
                    return err(`Las franjas ${i + 1} y ${j + 1} se cruzan el ${DIAS_LARGOS[dia]}. Cambia sus horas o sus días.`);
                }
            }
        }

        // Caso límite (02, sección 11): no se puede guardar un horario o unas tarifas que dejen reservas sin cancha disponible
        if (cancha) {
            const nueva = { tarifas };
            const afectadas = reservasActualizadas().filter((r) => r.canchaId === cancha.id && r.fecha >= hoyISO() && ESTADOS_ACTIVOS.includes(r.estado) &&
                horasDeReserva(r).some((h) => h < abre || h >= cierra || !precioHora(nueva, h, r.fecha)));
            if (afectadas.length) {
                return err(`${afectadas.length} reserva${afectadas.length === 1 ? "" : "s"} (${afectadas.slice(0, 3).map((r) => `${fechaTexto(r.fecha).toLowerCase()} ${horaTexto(r.desde)}`).join(", ")}${afectadas.length > 3 ? "…" : ""}) quedaría${afectadas.length === 1 ? "" : "n"} fuera del horario o sin precio. Cancélalas primero desde la Agenda, o cambia el horario.`);
            }
        }

        const datos = {
            nombre, deportes, abre, cierra,
            superficie: $("c-superficie").value,
            techada: $("c-techada").checked,
            luz: $("c-luz").checked,
            tarifas: tarifas
                .sort((a, b) => a.desde - b.desde)
                .map((t) => ({ ...t, dias: t.dias.length === 7 ? undefined : t.dias.sort(), promo: t.promo || undefined })),
        };
        if (cancha) Object.assign(cancha, datos);
        else local.canchas.push({ id: `${local.id}-${Date.now().toString(36)}`, ...datos });
        if (!guardarLocal()) return;
        cerrarModal();
        pintarCanchas();
        pintarAgenda();
        avisar(`${nombre} guardada. Ya se ve así en la web.`);
    });
}

// =====================================================================
// EVENTOS Y CAMPEONATOS (RF-24, RN-16, RN-65)
// =====================================================================
function eventosDelLocal() {
    const guardados = leerEventosEditados()[local.id];
    if (guardados) return guardados;
    return EVENTOS.filter((ev) => ev.local === local.id).map(({ diasDesdeHoy: d, ...ev }) => ({ ...ev, fecha: sumarDias(hoyISO(), d) }));
}

const eventoActivo = (ev) => ev.fecha >= hoyISO();

function pintarEventos() {
    const lista = eventosDelLocal().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const activos = lista.filter(eventoActivo).length;
    const tope = topesDe(local).eventos;
    $("eventos-topes").textContent = `Tienes ${activos} de ${tope} eventos activos permitidos por tu plan. Un evento se archiva solo cuando pasa su fecha.`;
    $("btn-nuevo-evento").disabled = activos >= tope;
    $("lista-eventos-panel").innerHTML = lista.length
        ? lista.map((ev) => `
            <article class="caja evento-panel ${eventoActivo(ev) ? "" : "archivado"}">
                <div class="tarjeta-etiquetas">
                    <span class="etiqueta">${esc(ev.deporte)}</span><span class="etiqueta">${esc(ev.categoria)}</span>
                    ${eventoActivo(ev) ? "" : `<span class="etiqueta">Archivado</span>`}
                </div>
                <h3>${esc(ev.titulo)}</h3>
                <p class="texto-suave">${fechaLarga(ev.fecha)} · Inscripción ${soles(ev.costo)}</p>
                <div class="acciones" style="margin-bottom:0">
                    ${eventoActivo(ev) ? `<button type="button" class="boton boton-chico" data-editar-evento="${ev.id}">Editar</button>` : ""}
                    <button type="button" class="boton boton-chico boton-borde" data-borrar-evento="${ev.id}">Eliminar</button>
                </div>
            </article>`).join("")
        : `<div class="caja"><p class="texto-suave">Aún no publicas eventos. Un campeonato atrae equipos nuevos a tu local.</p></div>`;
}

$("btn-nuevo-evento").addEventListener("click", () => abrirEvento(null));

$("lista-eventos-panel").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const lista = eventosDelLocal();
    if (t.dataset.editarEvento) return abrirEvento(lista.find((ev) => ev.id === t.dataset.editarEvento));
    if (t.dataset.borrarEvento && confirm("¿Eliminar este evento? Dejará de verse en la web.")) {
        guardarEventosDeLocal(local.id, lista.filter((ev) => ev.id !== t.dataset.borrarEvento));
        pintarEventos();
        avisar("Evento eliminado.");
    }
});

function abrirEvento(evento) {
    const ev = evento || { titulo: "", deporte: Object.keys(DEPORTES)[0], categoria: "", fecha: sumarDias(hoyISO(), 7), costo: 0, descripcion: "" };
    let imagen = ev.imagen || null;
    abrirModal(`
        <h2 id="modal-titulo">${evento ? "Editar evento" : "Publicar evento"}</h2>
        <form class="formulario" id="form-evento" novalidate>
            <label class="campo">Título
                <input type="text" id="v-titulo" maxlength="70" value="${esc(ev.titulo)}" placeholder="Ej. Copa Verano Fútbol 6…">
            </label>
            <div class="rejilla-2">
                <label class="campo">Deporte
                    <select id="v-deporte">${Object.keys(DEPORTES).map((d) => `<option ${d === ev.deporte ? "selected" : ""}>${d}</option>`).join("")}</select>
                </label>
                <label class="campo">Categoría
                    <select id="v-categoria"></select>
                </label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Fecha
                    <input type="date" id="v-fecha" min="${hoyISO()}" value="${ev.fecha}">
                </label>
                <label class="campo">Inscripción por equipo (S/)
                    <input type="number" id="v-costo" min="0" step="1" inputmode="numeric" value="${ev.costo}">
                </label>
            </div>
            <label class="campo">Bases y premios
                <textarea id="v-descripcion" maxlength="600" style="min-height:100px">${esc(ev.descripcion)}</textarea>
            </label>
            <label class="campo">Afiche o cartel del torneo (recomendado)
                <input type="file" id="v-imagen" accept="image/jpeg,image/png,image/webp">
            </label>
            <p class="texto-suave" style="font-size:.85rem;margin-top:-6px">Es lo primero que ven los equipos. Mejor en vertical (por ejemplo 1080 × 1350). Si no subes uno, armamos uno automático con el nombre del torneo.</p>
            <img id="v-vista" class="vista-previa ${imagen ? "" : "oculto"}" src="${imagen || ""}" alt="Afiche del evento">
            <div id="error-evento" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">${evento ? "Guardar evento" : "Publicar"}</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);

    // RN-65: solo las categorías que existen para cada deporte
    const llenarCategorias = () => {
        $("v-categoria").innerHTML = DEPORTES[$("v-deporte").value].categorias
            .map((c) => `<option ${c === ev.categoria ? "selected" : ""}>${c}</option>`).join("");
    };
    $("v-deporte").addEventListener("change", llenarCategorias);
    llenarCategorias();

    $("v-imagen").addEventListener("change", async () => {
        const f = $("v-imagen").files[0];
        if (!f) return;
        imagen = await reducirImagen(f, 1000, 0.8);
        $("v-vista").src = imagen || "";
        $("v-vista").classList.toggle("oculto", !imagen);
    });

    $("form-evento").addEventListener("submit", (e) => {
        e.preventDefault();
        const err = (msg, campo) => errorEn("error-evento", msg, campo);
        const titulo = $("v-titulo").value.trim();
        const fecha = $("v-fecha").value;
        const costo = Number($("v-costo").value);
        if (titulo.length < 5) return err("Escribe un título para el evento.", "v-titulo");
        if (!fecha || fecha < hoyISO()) return err("Elige una fecha de hoy en adelante.", "v-fecha");
        if (!(costo >= 0) || costo > 10000) return err("Escribe el costo de inscripción en soles (0 si es gratis).", "v-costo");
        if ($("v-descripcion").value.trim().length < 10) return err("Cuenta las bases: formato, premios y cómo inscribirse.", "v-descripcion");

        const lista = eventosDelLocal();
        const datos = {
            titulo, fecha, costo, imagen,
            deporte: $("v-deporte").value,
            categoria: $("v-categoria").value,
            descripcion: $("v-descripcion").value.trim(),
        };
        if (evento) Object.assign(lista.find((x) => x.id === evento.id), datos);
        else {
            if (lista.filter(eventoActivo).length >= topesDe(local).eventos) return err(`Tu plan permite ${topesDe(local).eventos} eventos activos.`);
            lista.push({ id: `ev-${Date.now().toString(36)}`, local: local.id, ...datos });
        }
        if (!guardarEventosDeLocal(local.id, lista)) return err("No se pudo guardar: el navegador se quedó sin espacio. Prueba sin imagen.");
        const avisados = evento ? 0 : alertarInteresados(datos);
        cerrarModal();
        pintarEventos();
        avisar(evento ? "Evento actualizado." : `¡Evento publicado! Se avisó a ${avisados} cliente${avisados === 1 ? "" : "s"} con ese interés.`);
    });
}

// RN-17: avisa a los clientes cuyo interés coincide con el evento
function alertarInteresados(ev) {
    return alertarIntereses({
        distrito: local.distrito, deporte: ev.deporte, categoria: ev.categoria, enlace: "eventos.html",
        texto: `🏆 Nuevo campeonato en ${local.distrito}: ${ev.titulo} (${ev.deporte} ${ev.categoria.toLowerCase()}), ${fechaLarga(ev.fecha)}.`,
    });
}

// =====================================================================
// RESULTADOS DE RETOS (RF-62, RF-69, RN-23, RN-62)
// =====================================================================
const finReto = (r) => inicioReto(r) + 3600000;

function retosDelLocal() {
    const reservas = reservasActualizadas();
    return retosActualizados().filter((r) => {
        const res = r.reservaCodigo && reservas.find((x) => x.codigo === r.reservaCodigo);
        return res && delLocal(res) && ["confirmado", "jugado"].includes(r.estado);
    });
}

function pintarRetosPanel() {
    const lista = retosDelLocal().sort((a, b) => inicioReto(a) - inicioReto(b));
    const porRegistrar = lista.filter((r) => r.estado === "jugado" && !r.resultado);
    const proximos = lista.filter((r) => r.estado === "confirmado");
    const registrados = lista.filter((r) => r.resultado).reverse().slice(0, 10);
    const opciones = (r) => [
        ["gana_creador", `Ganó ${r.equipoNombre}`], ["gana_rival", `Ganó ${r.rivalNombre}`], ["empate", "Empate"],
        ["noshow_creador", `${r.equipoNombre} no se presentó`], ["noshow_rival", `${r.rivalNombre} no se presentó`],
    ];
    const vs = (r) => `<div class="vs"><strong>${esc(r.equipoNombre)}</strong><span>VS</span><strong>${esc(r.rivalNombre)}</strong></div>`;
    const datos = (r) => `<p class="reto-meta"><span>${esc(r.deporte)} ${esc(r.formato)}</span><span>${esc(r.categoria)}</span><span>${fechaTexto(r.fecha)} · ${horaTexto(r.hora)}</span></p>`;
    marcarChip("chip-retos", porRegistrar.length);
    $("lista-retos-panel").innerHTML = `
        <h3 class="panel-mini">Por registrar <span class="chip-cuenta ${porRegistrar.length ? "hay" : ""}">${porRegistrar.length}</span></h3>
        ${porRegistrar.length ? porRegistrar.map((r) => {
            const limite = finReto(r) + PLAZO_RESULTADO_H * 3600000;
            const vencido = Date.now() > limite;
            return `
                <article class="caja reto-panel reto-tarjeta ${vencido ? "vencido" : ""}">
                    ${vs(r)}
                    ${datos(r)}
                    ${vencido
                        ? `<p class="aviso aviso-alerta">Pasaron las ${PLAZO_RESULTADO_H} horas para registrar el resultado. Si hace falta, el admin lo corrige.</p>`
                        : `<p class="reto-plazo">⏱ Te quedan <b>${cuentaRegresiva(limite - Date.now())}</b> para registrar el resultado</p>
                        <div class="fila-agregar">
                            <label class="campo">¿Quién ganó?
                                <select data-resultado-de="${r.id}">${opciones(r).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</select>
                            </label>
                            <button type="button" class="boton boton-chico" data-registrar="${r.id}">Registrar</button>
                        </div>`}
                </article>`;
        }).join("") : `<div class="vacio-lindo"><span class="vacio-icono">🏁</span><strong>Nada por registrar</strong><p>Cuando dos equipos jueguen un reto en tu local, aparecerá aquí para que anotes quién ganó.</p></div>`}

        <h3 class="panel-mini" style="margin-top:26px">Próximos retos en tu local <span class="chip-cuenta">${proximos.length}</span></h3>
        ${proximos.length ? proximos.map((r) => `
            <article class="caja reto-tarjeta proximo">${vs(r)}${datos(r)}</article>`).join("")
            : `<div class="vacio-lindo"><span class="vacio-icono">⚽</span><strong>Sin retos próximos</strong><p>Cuando dos equipos confirmen un reto en tu local, lo verás aquí con su fecha y hora.</p></div>`}

        ${registrados.length ? `<h3 class="panel-mini" style="margin-top:26px">Resultados registrados</h3>${registrados.map((r) => `
            <article class="caja reto-tarjeta registrado">${vs(r)}
                <p class="reto-resultado">🏁 ${esc(opciones(r).find(([v]) => v === r.resultado)[1])}</p>
                <p class="texto-suave" style="text-align:center">${fechaTexto(r.fecha)} · por ${esc(r.resultadoPor)}${r.sumaPuntos ? "" : " · no suma puntos"}</p>
            </article>`).join("")}` : ""}`;
}

$("lista-retos-panel").addEventListener("click", (e) => {
    const t = e.target.closest("[data-registrar]");
    if (!t) return;
    const lista = leerRetosGuardados();
    const r = lista.find((x) => x.id === t.dataset.registrar);
    if (!r || r.resultado || r.estado !== "jugado") return pintarRetosPanel();
    const resultado = document.querySelector(`[data-resultado-de="${r.id}"]`).value;
    const texto = document.querySelector(`[data-resultado-de="${r.id}"]`).selectedOptions[0].textContent;
    if (!confirm(`¿Registrar «${texto}»? Los dos equipos lo verán.`)) return;
    Object.assign(r, {
        resultado,
        resultadoPor: quien(),
        resultadoEn: Date.now(),
        // RN-62: suma puntos solo si en este momento ambos equipos tienen a todos sus integrantes verificados; no se recalcula después
        sumaPuntos: equipoSumaPuntos(buscarEquipo(r.equipoId)) && equipoSumaPuntos(buscarEquipo(r.rivalEquipoId)),
    });
    guardarRetos(lista);
    avisarRetoA(r, "ambos", `🏁 Resultado del reto ${r.equipoNombre} vs ${r.rivalNombre}: ${texto}.`);
    // RN-23: un no-show en reto sanciona al usuario
    if (resultado.startsWith("noshow_")) sancionHasta(resultado === "noshow_creador" ? r.creador : r.rivalCreador);
    pintarRetosPanel();
    avisar("Resultado registrado. Los dos equipos ya lo ven.");
});

// =====================================================================
// MI TURNO — inicio del encargado: lo que pasa hoy en el local, en vivo (sin ingresos, RF-69)
// =====================================================================
const inicioDeReserva = (r) => desdeISO(r.fecha).setHours(horasDeReserva(r)[0]);

function cuentaRegresiva(ms) {
    const min = Math.max(Math.round(ms / 60000), 0);
    if (min < 1) return "menos de 1 min";
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
    const d = Math.floor(h / 24);
    return `${d} día${d === 1 ? "" : "s"}`;
}

function pintarResumenEncargado() {
    const ahora = new Date();
    const hoy = hoyISO();
    const hora = ahora.getHours();
    const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
    const reservas = reservasActualizadas().filter(delLocal);
    const confirmadas = reservas.filter((r) => r.estado === "confirmada");

    // partido en juego ahora y el que sigue
    const enJuego = confirmadas.find((r) => r.fecha === hoy && horasDeReserva(r).includes(hora));
    const proxima = confirmadas
        .filter((r) => inicioDeReserva(r) > ahora.getTime())
        .sort((a, b) => inicioDeReserva(a) - inicioDeReserva(b))[0];

    const pendientes = reservas.filter((r) => r.estado === "pendiente").length;
    const confirmadasHoy = confirmadas.filter((r) => r.fecha === hoy).sort((a, b) => a.desde - b.desde);
    let libresHoy = 0;
    local.canchas.forEach((c) => { for (let h = c.abre; h < c.cierra; h++) if (bloqueAgenda(c, hoy, h)?.tipo === "libre") libresHoy++; });
    const retosPorRegistrar = retosDelLocal().filter((r) => r.estado === "jugado" && !r.resultado).length;

    // tarjeta principal: el partido de ahora o el próximo
    const tarjetaPartido = (r, etiqueta, enVivo) => {
        const cuando = enVivo ? "Está jugando ahora" : r.fecha === hoy ? `Empieza en ${cuentaRegresiva(inicioDeReserva(r) - ahora.getTime())}` : `${fechaTexto(r.fecha)}, ${horaTexto(horasDeReserva(r)[0])}`;
        return `
            <article class="turno-partido ${enVivo ? "en-vivo" : ""}">
                <span class="turno-etiqueta">${enVivo ? '<i class="punto-vivo"></i>' : ""}${etiqueta}</span>
                <strong class="turno-cuando">${cuando}</strong>
                <p><b>${esc(r.canchaNombre)}</b> · ${textoHoras(r)}</p>
                <p class="texto-suave">${esc(r.nombre)}${r.celular ? " · " + esc(r.celular) : ""}</p>
                <p class="turno-cobro">${r.saldo > 0 ? `Cobrar al llegar: <b>${soles(r.saldo)}</b>` : "Pagó todo por Yape ✓"}</p>
                <div class="turno-acciones">
                    <button type="button" class="boton boton-chico" data-detalle="${r.codigo}">Ver reserva</button>
                    ${r.celular ? `<a class="boton boton-chico boton-borde" href="https://wa.me/51${esc(r.celular)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
                </div>
            </article>`;
    };
    const principal = enJuego
        ? tarjetaPartido(enJuego, "En juego", true)
        : proxima ? tarjetaPartido(proxima, "Próximo partido", false)
        : `<article class="turno-partido vacio"><span class="turno-etiqueta">Próximo partido</span><strong class="turno-cuando">Sin partidos confirmados</strong><p class="texto-suave">Cuando haya una reserva confirmada, aparece aquí con su cuenta regresiva.</p></article>`;

    // línea de tiempo de hoy, una fila por cancha
    const lineas = local.canchas.map((c) => {
        let bloques = "";
        for (let h = c.abre; h < c.cierra; h++) {
            const b = bloqueAgenda(c, hoy, h);
            if (!b) continue;
            const nombres = { libre: "Libre", apartada: "Apartada (pagando)", pendiente: "Por confirmar", confirmada: "Confirmada", bloqueo_manual: "Ocupada por el local", pasada: "Ya pasó", ejemplo: "Reservada" };
            bloques += `<a href="#agenda" class="hb hb-${b.tipo} ${h === hora ? "hb-ahora" : ""}" title="${horaTexto(h)}: ${nombres[b.tipo] || b.tipo}">${h % 12 === 0 ? 12 : h % 12}</a>`;
        }
        return `<div class="turno-fila"><strong>${esc(c.nombre)}</strong><div class="turno-tira">${bloques}</div></div>`;
    }).join("");

    // llegadas de hoy
    const llegadas = confirmadasHoy.length ? confirmadasHoy.map((r) => {
        const pasada = r.hasta <= hora;
        return `<div class="fila-dato turno-llegada ${pasada ? "ya-paso" : ""}">
            <span><strong>${textoHoras(r)}</strong> · ${esc(r.canchaNombre)}<br><span class="texto-suave">${esc(r.nombre)}${r.saldo > 0 && !pasada ? ` · cobrar ${soles(r.saldo)}` : ""}</span></span>
            <button type="button" class="boton boton-chico boton-borde" data-detalle="${r.codigo}">Ver</button>
        </div>`;
    }).join("") : `<p class="texto-suave">Hoy no hay reservas confirmadas.</p>`;

    $("resumen-contenido").innerHTML = `
        <div class="turno-cabeza">
            <div>
                <p class="turno-saludo">${saludo}, ${esc(yo.nombre.split(" ")[0])} 👋</p>
                <p class="texto-suave">${DIAS_LARGOS[ahora.getDay()][0].toUpperCase() + DIAS_LARGOS[ahora.getDay()].slice(1)} ${ahora.getDate()} de ${MESES_LARGOS[ahora.getMonth()]} · tu turno en ${esc(local.nombre)}</p>
            </div>
            <div class="turno-reloj" id="reloj" aria-label="Hora actual">${ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>
        </div>

        <div class="turno-rejilla">
            ${principal}
            <div class="turno-datos">
                <a class="turno-dato ${pendientes ? "pide" : ""}" href="#pendientes"><strong>${pendientes}</strong><span>Por confirmar</span></a>
                <a class="turno-dato" href="#agenda"><strong>${libresHoy}</strong><span>Horas libres hoy</span></a>
                <div class="turno-dato"><strong>${confirmadasHoy.length}</strong><span>Reservas de hoy</span></div>
                <a class="turno-dato ${retosPorRegistrar ? "pide" : ""}" href="#retos"><strong>${retosPorRegistrar}</strong><span>Retos por registrar</span></a>
            </div>
        </div>

        <div class="caja turno-linea">
            <h2>Hoy en tu local</h2>
            ${lineas || '<p class="texto-suave">Ninguna cancha atiende hoy.</p>'}
            <div class="g-leyenda turno-leyenda">
                <span><i class="hb-libre"></i>Libre</span><span><i class="hb-confirmada"></i>Confirmada</span>
                <span><i class="hb-pendiente"></i>Por confirmar</span><span><i class="hb-bloqueo_manual"></i>Ocupada</span>
            </div>
        </div>

        <div class="turno-doble">
            <div class="caja"><h2>Llegadas de hoy</h2>${llegadas}</div>
            <div class="caja turno-atajos">
                <h2>Atajos</h2>
                <a class="boton boton-borde" href="#agenda">Ocupar una hora</a>
                <a class="boton boton-borde" href="#pendientes">Revisar pendientes${pendientes ? ` (${pendientes})` : ""}</a>
                <a class="boton boton-borde" href="#retos">Resultados de retos${retosPorRegistrar ? ` (${retosPorRegistrar})` : ""}</a>
                <a class="boton boton-borde" href="#bloqueos">Ver bloqueos</a>
            </div>
        </div>`;
}

// el detalle de una reserva se abre desde esta pantalla igual que desde la agenda
$("resumen-contenido").addEventListener("click", (e) => {
    const t = e.target.closest("[data-detalle]");
    if (t) abrirDetalle(t.dataset.detalle);
});
// el reloj corre solo, cada segundo
setInterval(() => {
    const el = document.getElementById("reloj");
    if (el) el.textContent = new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}, 1000);

// =====================================================================
// INGRESOS (RF-54, RF-55) — solo el dueño
// =====================================================================
// Ingresos = total de completadas + adelanto de no-shows + monto de bloqueos manuales (02, sección 9)
function ingresoDe(r) {
    const jugada = r.fecha < hoyISO() || (r.fecha === hoyISO() && r.hasta <= new Date().getHours());
    if (r.estado === "confirmada" && jugada) return { yape: r.adelanto, local: r.saldo };
    if (r.estado === "no_show") return { yape: r.adelanto, local: 0 };
    if (r.estado === "bloqueo_manual" && r.monto) return /yape/i.test(r.motivo || "") ? { yape: r.monto, local: 0 } : { yape: 0, local: r.monto };
    return null;
}

// ---------- Consulta de ingresos: por período (hoy, fechas o mes) y por tipo de pago ----------
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
const textoMes = (ym) => `${MESES_LARGOS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
// "2026-11" -> ["2026-11-01", "2026-11-30"]
const rangoDeMes = (ym) => [ym + "-01", fechaISO(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0))];
// años que se pueden consultar: desde 2025 hasta el año actual (cada enero aparece el nuevo año solo)
const PRIMER_ANIO = 2025;
const aniosConsulta = () => {
    const ultimo = Math.max(desdeISO(hoyISO()).getFullYear(), PRIMER_ANIO);
    return Array.from({ length: ultimo - PRIMER_ANIO + 1 }, (_, i) => PRIMER_ANIO + i);
};
// los 12 meses de un año: ["2026-01", …, "2026-12"]
const mesesDelAnio = (anio) => Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, "0")}`);

function rangoConsulta(tipo, desdeInput, hastaInput, mes) {
    const hoy = hoyISO();
    if (tipo === "hoy") return [hoy, hoy];
    if (tipo === "mes") return rangoDeMes(mes);
    return [desdeInput, hastaInput];
}

function consultaHtml() {
    const hoy = hoyISO();
    return `
        <div class="caja consulta-ingresos" style="margin-top:12px">
            <h2>¿Cuánto gané?</h2>
            <div class="consulta-filtros">
                <label class="campo">Período
                    <select id="q-rango">
                        <option value="hoy" selected>Hoy</option>
                        <option value="mes">Por mes…</option>
                        <option value="otro">De una fecha a otra…</option>
                    </select>
                </label>
                <label class="campo q-mes oculto">Mes
                    <select id="q-mes">${MESES_LARGOS.map((nombre, i) => `<option value="${String(i + 1).padStart(2, "0")}" ${i === desdeISO(hoy).getMonth() ? "selected" : ""}>${nombre[0].toUpperCase() + nombre.slice(1)}</option>`).join("")}</select>
                </label>
                <label class="campo q-mes oculto">Año
                    <select id="q-anio">${aniosConsulta().map((a) => `<option value="${a}" ${a === desdeISO(hoy).getFullYear() ? "selected" : ""}>${a}</option>`).join("")}</select>
                </label>
                <label class="campo q-fecha oculto">Desde
                    <input type="date" id="q-desde" value="${sumarDias(hoy, -6)}">
                </label>
                <label class="campo q-fecha oculto">Hasta
                    <input type="date" id="q-hasta" value="${hoy}">
                </label>
                <label class="campo">Tipo de pago
                    <select id="q-tipo">
                        <option value="todos">Todo lo cobrado</option>
                        <option value="yape">Solo Yape</option>
                        <option value="efectivo">Solo efectivo / en el local</option>
                    </select>
                </label>
            </div>
            <div id="q-resultado" aria-live="polite"></div>
        </div>`;
}

function activarConsulta(reservas) {
    // movimientos de un período según el tipo de pago elegido
    const calcular = (desde, hasta, filtro) => {
        const filas = [];
        reservas.forEach((r) => {
            if (r.fecha < desde || r.fecha > hasta) return;
            const i = ingresoDe(r);
            if (!i) return;
            if (filtro === "yape" && !i.yape) return;
            if (filtro === "efectivo" && !i.local) return;
            filas.push({ r, yape: filtro === "efectivo" ? 0 : i.yape, local: filtro === "yape" ? 0 : i.local, etiqueta: r.estado === "bloqueo_manual" ? r.motivo : r.estado === "no_show" ? "No vino (adelanto)" : "Reserva jugada" });
        });
        filas.sort((a, b) => (a.r.fecha + String(a.r.desde).padStart(2, "0")).localeCompare(b.r.fecha + String(b.r.desde).padStart(2, "0")));
        return { filas, yape: filas.reduce((t, f) => t + f.yape, 0), local: filas.reduce((t, f) => t + f.local, 0) };
    };

    const pintar = () => {
        const tipo = $("q-rango").value;
        document.querySelectorAll(".consulta-ingresos .q-mes").forEach((c) => c.classList.toggle("oculto", tipo !== "mes"));
        $("q-desde").closest(".campo").classList.toggle("oculto", tipo !== "otro");
        $("q-hasta").closest(".campo").classList.toggle("oculto", tipo !== "otro");
        const ym = `${$("q-anio").value}-${$("q-mes").value}`;
        const [desde, hasta] = rangoConsulta(tipo, $("q-desde").value, $("q-hasta").value, ym);
        if (!desde || !hasta) return ($("q-resultado").innerHTML = `<p class="aviso aviso-alerta">Elige las dos fechas.</p>`);
        if (desde > hasta) return ($("q-resultado").innerHTML = `<p class="aviso aviso-alerta">La fecha «Desde» debe ser antes o igual que «Hasta».</p>`);

        const filtro = $("q-tipo").value;
        const { filas, yape, local } = calcular(desde, hasta, filtro);
        const titulo = tipo === "mes" ? textoMes(ym) : desde === hasta ? fechaTexto(desde) : `${fechaTexto(desde)} al ${fechaTexto(hasta)}`;
        const que = { todos: "Total cobrado", yape: "Cobrado por Yape", efectivo: "Cobrado en efectivo"}[filtro];

        // al elegir «Por mes», también se ve el año completo mes por mes
        let resumenMeses = "";
        if (tipo === "mes") {
            const anio = $("q-anio").value;
            const meses = mesesDelAnio(anio).map((m) => ({ m, ...calcular(...rangoDeMes(m), filtro) }));
            const sumaYape = meses.reduce((t, x) => t + x.yape, 0);
            const sumaLocal = meses.reduce((t, x) => t + x.local, 0);
            resumenMeses = `
            <h3 style="margin:16px 0 4px;font-size:1.2rem">Año ${anio}, mes por mes</h3>
            <div class="tabla-scroll"><table class="tabla">
                <thead><tr><th>Mes</th><th>Yape</th><th>Efectivo / en el local</th><th>Total</th></tr></thead>
                <tbody>${meses.map((x) => `<tr class="${x.m === ym ? "fila-elegida" : ""}"><td>${MESES_LARGOS[Number(x.m.slice(5, 7)) - 1]}</td><td>${soles(x.yape)}</td><td>${soles(x.local)}</td><td><strong>${soles(x.yape + x.local)}</strong></td></tr>`).join("")}
                <tr class="fila-total"><td><strong>Total ${anio}</strong></td><td><strong>${soles(sumaYape)}</strong></td><td><strong>${soles(sumaLocal)}</strong></td><td><strong>${soles(sumaYape + sumaLocal)}</strong></td></tr></tbody>
            </table></div>`;
        }

        $("q-resultado").innerHTML = `
            <div class="estadistica consulta-total">
                <span class="texto-suave">${que} · ${titulo}</span>
                <strong>${soles(yape + local)}</strong>
                <small>Yape ${soles(yape)} · Efectivo / en el local ${soles(local)} · ${filas.length} movimiento${filas.length === 1 ? "" : "s"}</small>
            </div>
            ${filas.length ? `
            <div class="tabla-scroll"><table class="tabla">
                <thead><tr><th>Día</th><th>Hora</th><th>Cancha</th><th>Cliente</th><th>Detalle</th><th>Monto</th></tr></thead>
                <tbody>${filas.map((f) => `<tr><td>${fechaTexto(f.r.fecha)}</td><td>${textoHoras(f.r)}</td><td>${esc(f.r.canchaNombre || "")}</td><td>${esc(f.r.nombre || "—")}</td><td>${esc(f.etiqueta)}</td><td><strong>${soles(f.yape + f.local)}</strong></td></tr>`).join("")}</tbody>
            </table></div>` : `<p class="texto-suave" style="margin-top:8px">No hay movimientos con esos filtros.</p>`}
            ${resumenMeses}`;
    };
    ["q-rango", "q-mes", "q-anio", "q-desde", "q-hasta", "q-tipo"].forEach((id) => $(id).addEventListener("change", pintar));
    pintar();
}

// ---------- Gráficos del dashboard ----------
// Barras apiladas: abajo lo cobrado por Yape, arriba lo cobrado en efectivo / en el local.
function graficoBarras({ etiquetas, yape, local, resaltar = -1, titulos, W = 640 }) {
    const H = 250, izq = 66, der = 10, arriba = 22, abajo = 40;
    const area = H - arriba - abajo;
    const totales = yape.map((y, i) => y + local[i]);
    const mayor = Math.max(...totales, 0);
    const pasos = [40, 80, 100, 200, 400, 800, 1000, 2000, 4000, 8000, 10000, 20000, 40000, 80000];
    const tope = mayor === 0 ? 100 : pasos.find((p) => p >= mayor * 1.05) || Math.ceil(mayor / 40000) * 40000;
    const y = (v) => arriba + area - (v / tope) * area;
    const ranura = (W - izq - der) / etiquetas.length;
    const ancho = Math.min(ranura * 0.58, 46);
    const corto = (v) => (v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + " mil" : String(Math.round(v)));

    let guias = "";
    for (let k = 0; k <= 4; k++) {
        const v = (tope / 4) * k;
        guias += `<line class="g-guia" x1="${izq}" x2="${W - der}" y1="${y(v)}" y2="${y(v)}"/><text class="g-eje" x="${izq - 8}" y="${y(v) + 4}" text-anchor="end">${k === 0 ? "0" : "S/ " + corto(v)}</text>`;
    }
    const columnas = etiquetas.map((et, i) => {
        const x = izq + i * ranura + (ranura - ancho) / 2;
        const yH = (yape[i] / tope) * area, lH = (local[i] / tope) * area;
        const base = arriba + area;
        const partes = [];
        if (yape[i] > 0) partes.push(`<rect class="g-yape" x="${x}" y="${base - yH}" width="${ancho}" height="${yH}" rx="${local[i] > 0 ? 0 : 4}"/>`);
        if (local[i] > 0) partes.push(`<rect class="g-local" x="${x}" y="${base - yH - lH}" width="${ancho}" height="${lH}" rx="4"/>`);
        if (!totales[i]) partes.push(`<rect class="g-cero" x="${x}" y="${base - 3}" width="${ancho}" height="3" rx="1.5"/>`);
        const valor = totales[i] ? `<text class="g-valor" x="${x + ancho / 2}" y="${base - yH - lH - 7}" text-anchor="middle">${corto(totales[i])}</text>` : "";
        return `<g class="g-col ${i === resaltar ? "es-hoy" : ""}">
            <title>${titulos[i]}: ${soles(totales[i])} (Yape ${soles(yape[i])}, efectivo ${soles(local[i])})</title>
            <rect class="g-fondo" x="${izq + i * ranura + 2}" y="${arriba - 6}" width="${ranura - 4}" height="${area + 6}" rx="6"/>
            ${partes.join("")}${valor}
            <text class="g-etiqueta" x="${x + ancho / 2}" y="${H - 14}" text-anchor="middle">${et}</text>
        </g>`;
    }).join("");
    const vacio = mayor === 0 ? `<text class="g-vacio" x="${(izq + W - der) / 2}" y="${arriba + area / 2}" text-anchor="middle">Todavía no hay ingresos en este período</text>` : "";
    return `<svg class="grafico-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras de ingresos. ${etiquetas.map((e, i) => titulos[i] + " " + soles(totales[i])).join(", ")}">${guias}${columnas}${vacio}</svg>`;
}

// Gráfico circular: qué parte se cobró por Yape y qué parte en efectivo / en el local
function graficoDona(x) {
    const total = x.yape + x.local;
    const r = 54, c = 2 * Math.PI * r;
    const pYape = total ? x.yape / total : 0;
    const arco = (frac, desfase, clase) => frac > 0 ? `<circle class="${clase}" cx="70" cy="70" r="${r}" fill="none" stroke-width="18" stroke-dasharray="${frac * c} ${c}" stroke-dashoffset="${-desfase * c}" transform="rotate(-90 70 70)"/>` : "";
    return `
        <div class="dona">
            <svg viewBox="0 0 140 140" role="img" aria-label="Reparto de lo cobrado: Yape ${soles(x.yape)}, efectivo ${soles(x.local)}">
                <circle cx="70" cy="70" r="${r}" fill="none" stroke-width="18" class="d-fondo"/>
                ${arco(pYape, 0, "d-yape")}${arco(total ? 1 - pYape : 0, pYape, "d-local")}
                <text x="70" y="68" text-anchor="middle" class="d-total">${total ? soles(total).replace(".00", "") : "S/ 0"}</text>
                <text x="70" y="86" text-anchor="middle" class="d-sub">${total ? "cobrado" : "sin datos"}</text>
            </svg>
            <ul class="dona-leyenda">
                <li><i class="g-yape"></i><span>Yape</span><strong>${soles(x.yape)}</strong><small>${total ? Math.round(pYape * 100) : 0} %</small></li>
                <li><i class="g-local"></i><span>Efectivo / local</span><strong>${soles(x.local)}</strong><small>${total ? 100 - Math.round(pYape * 100) : 0} %</small></li>
            </ul>
        </div>`;
}

// Filtro de canchas del dashboard: "" = total de todas las canchas
let ingCancha = "";
$("ingresos-contenido").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ing-cancha]");
    if (!b) return;
    ingCancha = b.dataset.ingCancha;
    pintarIngresos();
});

// Cuántos movimientos ya cuentan como ingreso; si cambia, hay que volver a dibujar
let ultimaFirmaIngresos = "";
const firmaIngresos = () => String(reservasActualizadas().filter((r) => delLocal(r) && ingresoDe(r)).length);

function pintarIngresos() {
    if (!esDueno) return;
    ultimaFirmaIngresos = firmaIngresos();
    // guarda lo que el dueño eligió en «¿Cuánto gané?» para no perderlo al volver a dibujar
    const IDS_CONSULTA = ["q-rango", "q-mes", "q-anio", "q-desde", "q-hasta", "q-tipo"];
    const eleccion = IDS_CONSULTA.map((id) => $(id)?.value);
    const hoy = hoyISO();
    const lunes = sumarDias(hoy, -((desdeISO(hoy).getDay() + 6) % 7));
    const inicioMes = hoy.slice(0, 8) + "01";
    const reservas = reservasActualizadas().filter(delLocal);
    if (!local.canchas.some((c) => c.id === ingCancha)) ingCancha = ""; // la cancha ya no existe
    const reservasF = ingCancha ? reservas.filter((r) => r.canchaId === ingCancha) : reservas;
    const periodos = [
        ["Hoy", hoy, hoy],
        ["Esta semana", lunes, sumarDias(lunes, 6)],
        ["Este mes", inicioMes, hoy.slice(0, 8) + "31"],
    ];

    const sumaEn = (lista) => (desde, hasta, canchaId) => lista.reduce((acc, r) => {
        if (r.fecha < desde || r.fecha > hasta || (canchaId && r.canchaId !== canchaId)) return acc;
        const i = ingresoDe(r);
        if (i) { acc.yape += i.yape; acc.local += i.local; }
        return acc;
    }, { yape: 0, local: 0 });
    const suma = sumaEn(reservasF);         // lo que se ve según el filtro de canchas
    const sumaTodas = sumaEn(reservas);     // para comparar canchas entre sí

    // confirmadas que todavía no se juegan: el saldo se cobra en el local y el adelanto ya llegó por Yape
    const porJugar = reservasF.filter((r) => r.estado === "confirmada" && !ingresoDe(r));
    const porCobrar = porJugar.reduce((s, r) => s + r.saldo, 0);
    const yaRecibido = porJugar.reduce((s, r) => s + r.adelanto, 0);

    // ---- cifras de cada tarjeta ----
    const [hoyS, semanaS, mesS] = periodos.map(([, d, h]) => suma(d, h));
    const total = (x) => x.yape + x.local;
    // el mes pasado, para comparar
    const dm = desdeISO(hoy);
    const mesPasado = suma(fechaISO(new Date(dm.getFullYear(), dm.getMonth() - 1, 1)), fechaISO(new Date(dm.getFullYear(), dm.getMonth(), 0)));
    const cambioMes = total(mesPasado) > 0 ? Math.round(((total(mesS) - total(mesPasado)) / total(mesPasado)) * 100) : null;
    // reparto Yape / efectivo en una barra (si no hay nada, queda vacía)
    const reparto = (x) => {
        const t = total(x);
        return `<span class="kpi-barra" aria-hidden="true"><i class="kpi-yape" style="width:${t ? (x.yape / t) * 100 : 0}%"></i><i class="kpi-local" style="width:${t ? (x.local / t) * 100 : 0}%"></i></span>`;
    };
    const detalle = (x) => `<small><span class="par"><span class="punto punto-yape"></span>Yape ${soles(x.yape)}</span><span class="par"><span class="punto punto-local"></span>Local ${soles(x.local)}</span></small>`;

    // ---- datos de los gráficos ----
    const dias7 = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
    const d7 = dias7.map((d) => suma(d, d));
    const suma7 = d7.reduce((t, v) => t + total(v), 0);
    const anioActual = String(desdeISO(hoy).getFullYear());
    const m12 = mesesDelAnio(anioActual).map((m) => suma(...rangoDeMes(m)));
    const sumaAnioActual = m12.reduce((t, v) => t + total(v), 0);
    const leyendaGrafico = `<div class="g-leyenda"><span><i class="g-yape"></i>Yape</span><span><i class="g-local"></i>Efectivo / en el local</span></div>`;

    const selectorCanchas = local.canchas.length < 2 ? "" : `
        <div class="filtro-canchas" role="group" aria-label="Ver ingresos por cancha">
            <span class="texto-suave">Ver ingresos de:</span>
            <div class="pestanas">
                <button type="button" class="pestana ${ingCancha === "" ? "activa" : ""}" data-ing-cancha="" aria-pressed="${ingCancha === ""}">Total canchas</button>
                ${local.canchas.map((c) => `<button type="button" class="pestana ${ingCancha === c.id ? "activa" : ""}" data-ing-cancha="${c.id}" aria-pressed="${ingCancha === c.id}">${esc(c.nombre)}</button>`).join("")}
            </div>
        </div>`;

    $("ingresos-contenido").innerHTML = `
        ${selectorCanchas}
        ${consultaHtml().replace(' style="margin-top:12px"', '')}

        <div class="caja" style="margin-top:12px">
            <h2>Este mes por cancha</h2>
            ${(() => {
                const filas = local.canchas.map((c) => ({ c, s: sumaTodas(inicioMes, hoy.slice(0, 8) + "31", c.id) }));
                const maxC = Math.max(...filas.map((f) => total(f.s)), 1);
                return `<table class="tabla tabla-canchas">
                <thead><tr><th>Cancha</th><th>Yape</th><th>En el local</th><th>Total</th></tr></thead>
                <tbody>${filas.map(({ c, s }) => `<tr><td>${esc(c.nombre)}</td><td>${soles(s.yape)}</td><td>${soles(s.local)}</td><td><strong>${soles(total(s))}</strong><span class="mini-barra" aria-hidden="true"><i style="width:${(total(s) / maxC) * 100}%"></i></span></td></tr>`).join("")}</tbody>
            </table>`;
            })()}
        </div>
        <div class="estadisticas kpis" style="margin-top:14px">
            <div class="caja estadistica kpi kpi-principal">
                <span class="kpi-etiqueta">Hoy · ${DIAS_LARGOS[dm.getDay()]} ${dm.getDate()} de ${MESES_LARGOS[dm.getMonth()]}</span>
                <strong>${soles(total(hoyS))}</strong>
                ${reparto(hoyS)}
                ${detalle(hoyS)}
            </div>
            <div class="caja estadistica kpi">
                <span class="kpi-etiqueta">Esta semana</span>
                <strong>${soles(total(semanaS))}</strong>
                ${reparto(semanaS)}
                ${detalle(semanaS)}
            </div>
            <div class="caja estadistica kpi">
                <span class="kpi-etiqueta">Este mes</span>
                <strong>${soles(total(mesS))}</strong>
                ${reparto(mesS)}
                ${detalle(mesS)}
                ${cambioMes === null ? "" : `<span class="kpi-cambio ${cambioMes >= 0 ? "sube" : "baja"}">${cambioMes >= 0 ? "▲" : "▼"} ${Math.abs(cambioMes)} % que el mes pasado</span>`}
            </div>
            <div class="caja estadistica kpi kpi-ambar">
                <span class="kpi-etiqueta">Ya recibido por Yape</span>
                <strong>${soles(yaRecibido)}</strong>
                <small>${porJugar.length} reserva${porJugar.length === 1 ? "" : "s"} confirmada${porJugar.length === 1 ? "" : "s"} por jugar</small>
            </div>
            <div class="caja estadistica kpi kpi-ambar">
                <span class="kpi-etiqueta">Por cobrar en el local</span>
                <strong>${soles(porCobrar)}</strong>
                <small>Saldos de reservas que aún no se juegan</small>
            </div>
        </div>

        <div class="graficos">
            <div class="caja grafico">
                <div class="grafico-cabeza">
                    <h2>Últimos 7 días</h2>
                    <span class="texto-suave">Total ${soles(suma7)}</span>
                </div>
                ${graficoBarras({ etiquetas: dias7.map((d) => DIAS_CORTOS[desdeISO(d).getDay()] + " " + desdeISO(d).getDate()), yape: d7.map((v) => v.yape), local: d7.map((v) => v.local), resaltar: 6, titulos: dias7.map((d) => fechaTexto(d)) })}
                ${leyendaGrafico}
            </div>
            <div class="caja grafico grafico-dona">
                <div class="grafico-cabeza"><h2>Hoy</h2><span class="texto-suave">${DIAS_LARGOS[dm.getDay()]} ${dm.getDate()}</span></div>
                ${graficoDona(hoyS)}
            </div>
        </div>
        <div class="caja grafico" style="margin-top:12px">
            <div class="grafico-cabeza">
                <h2>Año ${anioActual}, mes por mes</h2>
                <span class="texto-suave">Total ${soles(sumaAnioActual)}</span>
            </div>
            <div class="grafico-scroll">${graficoBarras({ etiquetas: MESES_LARGOS.map((m) => m.slice(0, 3)), yape: m12.map((v) => v.yape), local: m12.map((v) => v.local), resaltar: dm.getMonth(), W: 1000, titulos: MESES_LARGOS.map((m) => m[0].toUpperCase() + m.slice(1) + " " + anioActual) })}</div>
            ${leyendaGrafico}
        </div>

        <p class="texto-suave" style="font-size:.88rem;margin-top:10px">Los ingresos de Hoy, Esta semana y Este mes cuentan las reservas confirmadas que ya se jugaron, el adelanto de quien no se presentó y las horas ocupadas en las que anotaste un monto. Mientras una reserva confirmada no se juega, su pago aparece en «Ya recibido por Yape». Las reservas de ejemplo de la maqueta no suman.</p>
        ${estadisticasPro(reservas)}`;
    activarConsulta(reservasF);
    if (eleccion[0] !== undefined) {
        IDS_CONSULTA.forEach((id, i) => { if (eleccion[i]) $(id).value = eleccion[i]; });
        $("q-rango").dispatchEvent(new Event("change"));
    }
}

// =====================================================================
// ESTADÍSTICAS PRO (RF-57): ocupación por día y hora, horas más pedidas y clientes frecuentes
// =====================================================================
const DIAS_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // lunes a domingo
const PERIODO_ESTADISTICAS = 90;           // días hacia atrás

function estadisticasPro(reservas) {
    if (topesDe(local) !== PLANES.pro) {
        return `<div class="caja" style="margin-top:12px"><h2>Estadísticas</h2><p class="texto-suave">La ocupación por día y hora, las horas más pedidas y tus clientes frecuentes están en el plan Pro. Cámbialo en <a href="#suscripcion" style="color:var(--verde)">Suscripción</a>.</p></div>`;
    }
    const desde = sumarDias(hoyISO(), -PERIODO_ESTADISTICAS);
    const hasta = hoyISO();
    // Reservas que ocuparon la cancha (las canceladas, rechazadas o vencidas no cuentan)
    const usadas = reservas.filter((r) => r.fecha >= desde && r.fecha <= hasta && ["confirmada", "completada", "no_show", "bloqueo_manual"].includes(r.estado));

    // Horas ocupadas y horas que se podían reservar, por día de la semana y hora
    const abre = Math.min(...local.canchas.map((c) => c.abre));
    const cierra = Math.max(...local.canchas.map((c) => c.cierra));
    const ocupadas = {};
    const posibles = {};
    for (let i = 0; i <= PERIODO_ESTADISTICAS; i++) {
        const fecha = sumarDias(desde, i);
        const dia = desdeISO(fecha).getDay();
        local.canchas.forEach((c) => {
            for (let h = c.abre; h < c.cierra; h++) if (precioHora(c, h, fecha)) posibles[`${dia}-${h}`] = (posibles[`${dia}-${h}`] || 0) + 1;
        });
    }
    usadas.forEach((r) => {
        const dia = desdeISO(r.fecha).getDay();
        for (const h of horasDeReserva(r)) ocupadas[`${dia}-${h}`] = (ocupadas[`${dia}-${h}`] || 0) + 1;
    });
    const pct = (k) => (posibles[k] ? Math.round(((ocupadas[k] || 0) / posibles[k]) * 100) : null);

    // Mapa de calor: un solo color, más brillante = más ocupado. 5 niveles de 0 % a la ocupación más alta del local
    const valores = Object.keys(posibles).map(pct).filter((p) => p !== null);
    const maxPct = Math.max(1, ...valores);
    const nivel = (p) => (p === null ? "fuera" : p === 0 ? 0 : Math.min(5, Math.ceil((p / maxPct) * 5)));
    let celdas = `<span></span>${DIAS_SEMANA.map((d) => `<span class="calor-dia">${DIAS_CORTOS[d]}</span>`).join("")}`;
    let filasTabla = "";
    for (let h = abre; h < cierra; h++) {
        celdas += `<span class="calor-hora">${horaTexto(h).replace(":00", "").replace(". m.", "m")}</span>`;
        filasTabla += `<tr><td>${horaTexto(h)}</td>`;
        DIAS_SEMANA.forEach((d) => {
            const p = pct(`${d}-${h}`);
            const texto = p === null ? `${DIAS_LARGOS[d]} ${horaTexto(h)}: no atiende` : `${DIAS_LARGOS[d]} ${horaTexto(h)}: ${p} % ocupado (${ocupadas[`${d}-${h}`] || 0} de ${posibles[`${d}-${h}`]} horas)`;
            celdas += `<span class="calor-celda calor-${nivel(p)}" tabindex="0" data-tip="${texto}" aria-label="${texto}"></span>`;
            filasTabla += `<td>${p === null ? "—" : `${p} %`}</td>`;
        });
        filasTabla += "</tr>";
    }

    // Horas más pedidas: una sola serie, un solo color
    const porHora = {};
    usadas.filter((r) => r.estado !== "bloqueo_manual").forEach((r) => {
        for (const h of horasDeReserva(r)) porHora[h] = (porHora[h] || 0) + 1;
    });
    const top = Object.entries(porHora).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maximo = top[0]?.[1] || 1;

    // Clientes frecuentes por celular (el dueño ve nombre y celular solo de sus reservas, RN-25)
    const clientes = {};
    usadas.filter((r) => r.celular && r.estado !== "bloqueo_manual").forEach((r) => {
        const c = (clientes[r.celular] ||= { nombre: r.nombre, celular: r.celular, veces: 0, ultima: r.fecha });
        c.veces++;
        if (r.fecha > c.ultima) c.ultima = r.fecha;
    });
    const frecuentes = Object.values(clientes).sort((a, b) => b.veces - a.veces).slice(0, 8);

    return `
        <h2 class="panel-subtitulo" style="margin-top:26px">Estadísticas <span class="etiqueta etiqueta-destacado" style="vertical-align:middle">Pro</span></h2>
        <p class="texto-suave" style="margin-bottom:10px">Últimos ${PERIODO_ESTADISTICAS} días · ${usadas.length} reserva${usadas.length === 1 ? "" : "s"} y bloqueos.</p>
        <div class="caja">
            <h2>Ocupación por día y hora</h2>
            <div class="calor-scroll">
                <div class="calor" id="mapa-calor" style="grid-template-rows:auto repeat(${cierra - abre}, 1fr)">${celdas}</div>
            </div>
            <div class="calor-leyenda" aria-hidden="true">
                <span>0 %</span>${[0, 1, 2, 3, 4, 5].map((n) => `<i class="calor-${n}"></i>`).join("")}<span>${maxPct} %</span>
                <span class="calor-fuera-leyenda"><i class="calor-fuera"></i> No atiende</span>
            </div>
            <details class="tabla-detalle">
                <summary>Ver como tabla</summary>
                <div class="tabla-scroll"><table class="tabla tabla-numeros">
                    <thead><tr><th>Hora</th>${DIAS_SEMANA.map((d) => `<th>${DIAS_CORTOS[d]}</th>`).join("")}</tr></thead>
                    <tbody>${filasTabla}</tbody>
                </table></div>
            </details>
        </div>
        <div class="rejilla-resumen">
            <div class="caja">
                <h2>Horas más pedidas</h2>
                ${top.length
                    ? `<ul class="barras">${top.map(([h, n]) => `
                        <li><span class="barras-etiqueta">${horaTexto(Number(h))}</span>
                            <span class="barras-pista"><i style="width:${(n / maximo) * 100}%"></i></span>
                            <span class="barras-valor">${n}</span></li>`).join("")}</ul>`
                    : `<p class="texto-suave">Aún no hay reservas para calcularlo.</p>`}
            </div>
            <div class="caja">
                <h2>Clientes frecuentes</h2>
                ${frecuentes.length
                    ? `<table class="tabla tabla-numeros"><thead><tr><th>Cliente</th><th>Reservas</th><th>Última</th></tr></thead><tbody>
                        ${frecuentes.map((c) => `<tr><td>${esc(c.nombre)}<br><a href="${enlaceWhatsApp("51" + c.celular, `Hola ${c.nombre}, te escribimos de ${local.nombre}.`)}" target="_blank" rel="noopener" class="texto-suave">${esc(c.celular)}</a></td><td>${c.veces}</td><td>${fechaTexto(c.ultima)}</td></tr>`).join("")}
                       </tbody></table>`
                    : `<p class="texto-suave">Aún no hay clientes con reservas.</p>`}
            </div>
        </div>`;
}

// Tooltip del mapa de calor: al pasar el mouse o con el teclado
const tipCalor = document.createElement("div");
tipCalor.className = "calor-tip oculto";
tipCalor.setAttribute("role", "tooltip");
document.body.appendChild(tipCalor);
["mouseover", "focusin"].forEach((ev) => document.addEventListener(ev, (e) => {
    const celda = e.target.closest?.(".calor-celda");
    if (!celda) return;
    const r = celda.getBoundingClientRect();
    tipCalor.textContent = celda.dataset.tip;
    tipCalor.classList.remove("oculto");
    tipCalor.style.left = `${Math.min(window.innerWidth - tipCalor.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tipCalor.offsetWidth / 2))}px`;
    tipCalor.style.top = `${r.top + window.scrollY - tipCalor.offsetHeight - 8}px`;
}));
["mouseout", "focusout"].forEach((ev) => document.addEventListener(ev, (e) => {
    if (e.target.closest?.(".calor-celda")) tipCalor.classList.add("oculto");
}));

// =====================================================================
// SUSCRIPCIÓN (RF-49, RF-50, RF-51, RN-30, RN-31) — solo el dueño
// =====================================================================
function pintarSuscripcion() {
    if (!esDueno) return;
    const pago = local.pagoSuscripcion;
    const plan = (p) => `
        <label class="caja plan ${local.plan === p ? "elegido" : ""}">
            <input type="radio" name="plan" value="${p}" ${(local.plan || "basico") === p ? "checked" : ""}>
            <strong>${PLANES[p].nombre}</strong>
            <span class="plan-precio">${soles(PLANES[p].precio)}<small> / mes</small></span>
            <ul>
                <li>Reservas, calendario y cobro por Yape</li>
                <li>Sello «Local verificado» mientras estés al día</li>
                <li>Dashboard de ingresos y horas promo</li>
                <li>${PLANES[p].fotos} fotos y ${PLANES[p].videos} video${PLANES[p].videos > 1 ? "s" : ""}</li>
                <li>${PLANES[p].eventos} evento${PLANES[p].eventos > 1 ? "s" : ""} activo${PLANES[p].eventos > 1 ? "s" : ""}</li>
                ${p === "pro" ? "<li>Estadísticas de ocupación y clientes frecuentes</li><li>Local destacado: primero en tu distrito</li>" : ""}
            </ul>
        </label>`;

    $("suscripcion-contenido").innerHTML = `
        ${enLanzamiento()
            ? `<p class="aviso aviso-ok">Estás en el <strong>lanzamiento gratis</strong> hasta el ${fechaLarga(LANZAMIENTO_FIN)}, con todas las funciones Pro. Durante el lanzamiento no se muestra el sello de verificado. Al terminar tendrás 7 días para elegir tu plan y pagar.</p>`
            : ""}
        ${!enLanzamiento() ? `<p class="aviso ${estadoSuscripcion(local) === "vigente" ? "aviso-ok" : "aviso-alerta"}">Plan ${PLANES[local.plan || "basico"].nombre} · ${NOMBRES_SUSCRIPCION[estadoSuscripcion(local)]} · vence el ${fechaLarga(finSuscripcion(local))}${local.verificado ? " · ✔ Local verificado" : ""}</p>` : ""}
        ${pago ? `<p class="aviso aviso-info">Enviaste el pago del plan ${PLANES[pago.plan].nombre} el ${fechaLarga(pago.fecha)}. El equipo de FichaBall lo está revisando; al aprobarlo tu suscripción vale 30 días.</p>` : ""}
        ${local.pagoRechazado ? `<p class="aviso aviso-error">Tu último pago fue rechazado: ${esc(local.pagoRechazado)}</p>` : ""}
        <form id="form-suscripcion" class="formulario" novalidate>
            <div class="planes">${plan("basico")}${plan("pro")}</div>
            <div class="caja formulario">
                <h2>Pagar con Yape</h2>
                <p class="texto-suave">Yapea el monto del plan al número de FichaBall y sube tu captura.</p>
                <p class="yape-numero">${YAPE_FICHABALL}</p>
                <label class="campo">Captura del pago
                    <input type="file" id="s-captura" accept="image/jpeg,image/png,image/webp">
                </label>
                <div id="error-suscripcion" aria-live="polite"></div>
                <button class="boton">Enviar pago</button>
            </div>
        </form>`;

    $("form-suscripcion").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = $("s-captura").files[0];
        if (!f) return errorEn("error-suscripcion", "Sube la captura de tu pago de Yape.", "s-captura");
        if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return errorEn("error-suscripcion", "La captura debe ser una imagen JPG, PNG o WEBP.", "s-captura");
        const elegido = document.querySelector('input[name="plan"]:checked').value;
        local.pagoSuscripcion = { plan: elegido, fecha: hoyISO(), captura: await reducirImagen(f), estado: "pendiente" };
        if (!guardarLocal()) return;
        notificar("admin", `${local.nombre} subió el pago del plan ${PLANES[elegido].nombre} (${soles(PLANES[elegido].precio)}).`, { enlace: "admin.html#suscripciones", canales: ["web", "correo"] });
        pintarSuscripcion();
        avisar("Pago enviado. Te avisaremos cuando el admin lo apruebe.");
    });
}

// =====================================================================
// ENCARGADOS (RF-69, RN-42) — solo el dueño
// =====================================================================
const misEncargados = () => leerUsuarios().filter((u) => u.rol === "encargado" && u.localId === local.id);

function pintarEncargados() {
    if (!esDueno) return;
    const lista = misEncargados();
    $("lista-encargados").innerHTML = lista.length
        ? `<div class="caja">${lista.map((u) => `
            <div class="fila-dato encargado">
                <span><strong>${esc(u.nombre)}</strong><br><span class="texto-suave">${esc(u.correo)}</span></span>
                <span class="acciones" style="margin:0">
                    <span class="estado ${u.estado === "pausado" ? "estado-cancelada" : "estado-confirmada"}">${u.estado === "pausado" ? "Pausado" : "Activo"}</span>
                    <button type="button" class="boton boton-chico boton-borde" data-pausar="${esc(u.correo)}">${u.estado === "pausado" ? "Activar" : "Pausar"}</button>
                    <button type="button" class="boton boton-chico boton-borde" data-borrar-encargado="${esc(u.correo)}">Eliminar</button>
                </span>
            </div>`).join("")}</div>`
        : `<div class="caja"><p class="texto-suave">Aún no tienes encargados.</p></div>`;
    $("form-encargado").classList.toggle("oculto", lista.length >= MAX_ENCARGADOS);
    $("error-encargado").innerHTML = "";
}

$("lista-encargados").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const correo = t.dataset.pausar || t.dataset.borrarEncargado;
    const usuarios = leerUsuarios();
    const u = usuarios.find((x) => x.correo === correo && x.rol === "encargado" && x.localId === local.id);
    if (!u) return;
    if (t.dataset.pausar) {
        u.estado = u.estado === "pausado" ? "activo" : "pausado";
        guardarUsuarios(usuarios);
        avisar(u.estado === "pausado" ? `${u.nombre} ya no puede entrar hasta que lo actives.` : `${u.nombre} puede volver a entrar.`);
    } else {
        if (!confirm(`¿Eliminar el acceso de ${u.nombre}? No podrá volver a entrar.`)) return;
        guardarUsuarios(usuarios.filter((x) => x !== u));
        avisar(`Acceso de ${u.nombre} eliminado.`);
    }
    pintarEncargados();
});

$("form-encargado").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = (msg, campo) => errorEn("error-encargado", msg, campo);
    const nombre = $("e-nombre").value.trim();
    const correo = $("e-correo").value.trim().toLowerCase();
    const clave = $("e-clave").value;
    if (misEncargados().length >= MAX_ENCARGADOS) return err(`Puedes tener máximo ${MAX_ENCARGADOS} encargados.`);
    if (nombre.split(/\s+/).length < 2) return err("Escribe el nombre y apellido del encargado.", "e-nombre");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return err("Escribe un correo válido, por ejemplo pedro@correo.com.", "e-correo");
    if (leerUsuarios().some((u) => u.correo === correo)) return err("Ya existe una cuenta con ese correo en FichaBall. Usa otro.", "e-correo");
    if (clave.length < 8) return err("La contraseña temporal debe tener al menos 8 caracteres.", "e-clave");

    guardarUsuarios([...leerUsuarios(), {
        nombre, correo,
        clave: await huellaClave(clave),
        rol: "encargado",
        localId: local.id,
        estado: "activo",
        celular: "",
        correoVerificado: false,
        creado: new Date().toISOString(),
        creadoPor: yo.correo,
        favoritos: [], intereses: [],
    }]);
    $("form-encargado").reset();
    pintarEncargados();
    avisar(`Acceso creado. Pásale a ${nombre.split(" ")[0]} su correo y contraseña para que entre en Ingresar.`);
});

// =====================================================================
// ARRANQUE: solo dueños y encargados ven el panel
// =====================================================================
if (yo && (esPersonalDeLocal(yo) || esAdmin) && local) {
    iniciar();
} else if (esAdmin) {
    location.replace("admin.html#locales");
} else if (yo) {
    [...$("contenido-principal").children].forEach((el) => el.classList.add("oculto"));
    $("contenido-principal").insertAdjacentHTML("afterbegin", `
        <h1 class="pagina-titulo">Panel del local</h1>
        <p class="pagina-sub">Esta sección es solo para dueños de locales y sus encargados. Si tienes un local y quieres publicarlo gratis, escríbenos.</p>
        <a class="boton" href="contacto.html?tipo=local">Quiero publicar mi local</a>`);
}
