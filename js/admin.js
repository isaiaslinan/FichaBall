// Panel del administrador (RF-25 a RF-29, RF-49 a RF-53, RF-60, RF-71, RF-94, RN-14, RN-30 a RN-34, RN-44)
// Maqueta: todo se guarda en este navegador. En la versión real solo el rol admin puede leer
// y cambiar estos datos, y lo controla la base de datos (RLS).

const $ = (id) => document.getElementById(id);
const yo = usuarioActual();
const quien = () => `${yo.nombre} (admin)`;
const CATEGORIAS = ["Varones", "Mujeres", "Mixto", "Gay"];

if (!yo) location.replace("ingresar.html?volver=admin.html");
else if (yo.rol !== "admin") location.replace(panelDe(yo) || "cuenta.html");

// ---------- Avisos cortos y ventana emergente ----------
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

// Pide un motivo en la ventana y luego ejecuta la acción
function pedirMotivo(titulo, etiqueta, boton, alEnviar) {
    abrirModal(`
        <h2 id="modal-titulo">${titulo}</h2>
        <form class="formulario" id="form-motivo" novalidate>
            <label class="campo">${etiqueta}
                <textarea id="m-motivo" maxlength="300" style="min-height:90px"></textarea>
            </label>
            <div id="error-motivo" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">${boton}</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);
    $("form-motivo").addEventListener("submit", (e) => {
        e.preventDefault();
        const motivo = $("m-motivo").value.trim();
        if (motivo.length < 5) return errorEn("error-motivo", "Escribe el motivo en pocas palabras.", "m-motivo");
        cerrarModal();
        alEnviar(motivo);
    });
}

const fechaLarga = (iso) => desdeISO(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
const fechaHora = (ms) => new Date(ms).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function guardarLocal(local) {
    if (guardarLocalEditado(local)) return true;
    avisar("No se pudo guardar: el navegador se quedó sin espacio.", "error");
    return false;
}

// =====================================================================
// PESTAÑAS
// =====================================================================
function seccionActual() {
    const pedida = location.hash.slice(1);
    return document.querySelector(`#panel-pestanas [data-seccion="${pedida}"]`) ? pedida : "resumen";
}

function mostrarSeccion() {
    const actual = seccionActual();
    document.querySelectorAll(".panel-seccion").forEach((s) => (s.hidden = s.id !== `sec-${actual}`));
    document.querySelectorAll("#panel-pestanas a").forEach((a) => {
        if (a.dataset.seccion === actual) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
    });
    ({ resumen: pintarResumen, locales: pintarLocales, suscripciones: pintarSuscripciones, reportes: pintarReportes, mensajes: pintarMensajes, ajustes: pintarAjustes })[actual]();
    pintarContadores();
}

function pintarContadores() {
    $("cuenta-pagos").textContent = TODOS_LOS_LOCALES.filter((l) => l.pagoSuscripcion).length || "";
    $("cuenta-reportes").textContent = leerReportes().filter((r) => r.estado !== "resuelto").length || "";
    $("cuenta-mensajes").textContent = leerJSON("fichaball_mensajes", []).filter((m) => m.estado === "nuevo").length || "";
}

// =====================================================================
// RESUMEN (RF-29)
// =====================================================================
function pintarResumen() {
    const reservas = reservasActualizadas().filter((r) => r.estado !== "bloqueo_manual");
    const clientes = leerUsuarios().filter((u) => u.rol === "cliente").length;
    const activos = TODOS_LOS_LOCALES.filter(localVisible).length;
    const suspendidos = TODOS_LOS_LOCALES.filter((l) => l.estado === "suspendido").length;
    const ocultos = TODOS_LOS_LOCALES.filter((l) => l.estado !== "suspendido" && estadoSuscripcion(l) === "vencida").length;
    const contar = (clave) => reservas.reduce((m, r) => {
        const l = buscarLocal(r.localId);
        if (l) m[clave(l)] = (m[clave(l)] || 0) + 1;
        return m;
    }, {});
    const porLocal = contar((l) => l.nombre);
    const porDistrito = contar((l) => l.distrito);
    const tabla = (datos, columna) => Object.keys(datos).length
        ? `<table class="tabla"><thead><tr><th>${columna}</th><th>Reservas</th></tr></thead><tbody>${Object.entries(datos).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join("")}</tbody></table>`
        : `<p class="texto-suave">Aún no hay reservas hechas en FichaBall.</p>`;

    $("resumen-contenido").innerHTML = `
        <div class="estadisticas">
            <div class="caja estadistica"><span class="texto-suave">Locales visibles</span><strong>${activos}</strong><small>${suspendidos} suspendidos · ${ocultos} ocultos por falta de pago</small></div>
            <div class="caja estadistica"><span class="texto-suave">Clientes registrados</span><strong>${clientes}</strong><small>Con cuenta propia</small></div>
            <div class="caja estadistica"><span class="texto-suave">Reservas</span><strong>${reservas.length}</strong><small>${reservas.filter((r) => r.estado === "confirmada").length} confirmadas</small></div>
            <div class="caja estadistica"><span class="texto-suave">Por atender</span><strong>${TODOS_LOS_LOCALES.filter((l) => l.pagoSuscripcion).length + leerReportes().filter((r) => r.estado !== "resuelto").length}</strong><small>Pagos por revisar y reportes abiertos</small></div>
        </div>
        <div class="rejilla-resumen">
            <div class="caja"><h2>Reservas por local</h2>${tabla(porLocal, "Local")}</div>
            <div class="caja"><h2>Reservas por distrito</h2>${tabla(porDistrito, "Distrito")}</div>
        </div>
        <div class="caja" style="margin-top:12px">
            <h2>Embudo de los últimos 30 días</h2>
            ${embudo()}
        </div>
        <p class="texto-suave" style="font-size:.88rem;margin-top:10px">Cuentan las reservas hechas en este navegador (maqueta). Las de ejemplo del calendario no suman. ${GOOGLE_ANALYTICS_ID ? "Google Analytics está activo." : "Google Analytics se activa poniendo su código en js/comun.js."}</p>`;
}

// RF-75: de cuántas búsquedas salen vistas, reservas, capturas y confirmaciones (una sola serie, un solo color)
function embudo() {
    const metricas = leerJSON("fichaball_metricas", {});
    const desde = sumarDias(hoyISO(), -30);
    const total = {};
    Object.entries(metricas).forEach(([dia, eventos]) => {
        if (dia < desde) return;
        Object.entries(eventos).forEach(([ev, n]) => (total[ev] = (total[ev] || 0) + n));
    });
    const maximo = Math.max(1, ...Object.keys(EVENTOS_ANALITICA).map((k) => total[k] || 0));
    if (!Object.keys(total).length) return `<p class="texto-suave">Aún no hay datos. Se cuentan cuando alguien busca, abre un local o reserva.</p>`;
    return `<ul class="barras barras-anchas">${Object.entries(EVENTOS_ANALITICA).map(([k, nombre]) => `
        <li><span class="barras-etiqueta">${nombre}</span>
            <span class="barras-pista">${total[k] ? `<i style="width:${(total[k] / maximo) * 100}%"></i>` : ""}</span>
            <span class="barras-valor">${total[k] || 0}</span></li>`).join("")}</ul>`;
}

// =====================================================================
// LOCALES (RF-25, RF-26, RF-27, RN-14)
// =====================================================================
function estadoLocal(l) {
    if (l.estado === "suspendido") return `<span class="estado estado-cancelada">Suspendido</span>`;
    if (estadoSuscripcion(l) === "vencida") return `<span class="estado estado-expirada">Oculto por falta de pago</span>`;
    return `<span class="estado estado-confirmada">Visible</span>`;
}

function duenoDe(l) {
    return leerUsuarios().find((u) => u.rol === "dueno" && u.localId === l.id);
}

function pintarLocales() {
    $("n-distrito").innerHTML = DISTRITOS.map((d) => `<option>${esc(d)}</option>`).join("");
    $("lista-locales").innerHTML = TODOS_LOS_LOCALES.map((l) => {
        const dueno = duenoDe(l);
        return `
            <article class="caja local-admin">
                <div class="cancha-cabeza">
                    <h3>${esc(l.nombre)}</h3>
                    ${estadoLocal(l)}
                </div>
                <p class="texto-suave">📍 ${esc(l.distrito)} · ${l.canchas.length} cancha${l.canchas.length === 1 ? "" : "s"} · ${NOMBRES_SUSCRIPCION[estadoSuscripcion(l)]}${l.verificado ? " · ✔ Verificado" : ""}${l.contenidoOculto ? " · fotos ocultas" : ""}</p>
                <p class="texto-suave">Dueño: ${dueno ? `${esc(dueno.nombre)} · ${esc(dueno.correo)}` : "sin cuenta de dueño"}</p>
                <div class="acciones" style="margin-bottom:0">
                    <a class="boton boton-chico" href="panel.html?local=${l.id}">Abrir panel</a>
                    ${l.estado === "suspendido"
                        ? `<button type="button" class="boton boton-chico boton-borde" data-activar="${l.id}">Activar</button>`
                        : `<button type="button" class="boton boton-chico boton-borde" data-suspender="${l.id}">Suspender</button>`}
                    ${l.contenidoOculto ? `<button type="button" class="boton boton-chico boton-borde" data-mostrar="${l.id}">Mostrar fotos</button>` : ""}
                    <button type="button" class="boton boton-chico boton-borde" data-eliminar="${l.id}">Eliminar</button>
                </div>
            </article>`;
    }).join("");
}

function suspenderLocal(l, motivo) {
    l.estado = "suspendido";
    l.motivoSuspension = motivo;
    guardarLocal(l);
    notificar(`local:${l.id}`, `FichaBall suspendió tu local. Motivo: ${motivo}. Tus reservas confirmadas se mantienen.`, { canales: ["correo", "web"] });
}

$("lista-locales").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const l = buscarLocal(t.dataset.suspender || t.dataset.activar || t.dataset.eliminar || t.dataset.mostrar);
    if (!l) return;

    if (t.dataset.suspender) {
        return pedirMotivo(`Suspender ${esc(l.nombre)}`, "Motivo (el dueño lo recibirá)", "Suspender", (motivo) => {
            suspenderLocal(l, motivo);
            pintarLocales();
            avisar(`${l.nombre} suspendido: ya no aparece en la web.`);
        });
    }
    if (t.dataset.activar) {
        l.estado = "activo";
        delete l.motivoSuspension;
        guardarLocal(l);
        notificar(`local:${l.id}`, "FichaBall reactivó tu local. Ya aparece otra vez en la web.", { canales: ["correo", "web"] });
        pintarLocales();
        return avisar(`${l.nombre} activado.`);
    }
    if (t.dataset.mostrar) {
        delete l.contenidoOculto;
        guardarLocal(l);
        pintarLocales();
        return avisar("Fotos y videos visibles otra vez.");
    }
    if (t.dataset.eliminar) {
        const futuras = reservasActualizadas().filter((r) => r.localId === l.id && r.fecha >= hoyISO() && ["pendiente", "confirmada"].includes(r.estado));
        if (futuras.length) return avisar(`${l.nombre} tiene ${futuras.length} reserva(s) por jugar. Suspéndelo en vez de eliminarlo.`, "error");
        if (!confirm(`¿Eliminar ${l.nombre} y las cuentas de su dueño y encargados? No se puede deshacer.`)) return;
        guardarJSON("fichaball_locales_eliminados", [...leerLocalesEliminados(), l.id]);
        const editados = leerLocalesEditados();
        delete editados[l.id];
        guardarJSON("fichaball_locales", editados);
        guardarUsuarios(leerUsuarios().filter((u) => u.localId !== l.id));
        TODOS_LOS_LOCALES.splice(TODOS_LOS_LOCALES.indexOf(l), 1);
        pintarLocales();
        avisar(`${l.nombre} eliminado.`);
    }
});

// RF-25: el admin crea el local junto con la cuenta de su dueño
$("form-local-nuevo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = (msg, campo) => errorEn("error-local-nuevo", msg, campo);
    const nombre = $("n-nombre").value.trim();
    const dueno = $("n-dueno").value.trim();
    const celular = normalizarCelular($("n-celular").value);
    const correo = $("n-correo").value.trim().toLowerCase();
    const clave = $("n-clave").value;
    if (nombre.length < 3) return err("Escribe el nombre del local.", "n-nombre");
    if ($("n-direccion").value.trim().length < 5) return err("Escribe la dirección del local.", "n-direccion");
    if (dueno.split(/\s+/).length < 2) return err("Escribe el nombre y apellido del dueño.", "n-dueno");
    if (!celular) return err("Escribe el celular del dueño: 9 dígitos que empiecen con 9.", "n-celular");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return err("Escribe un correo válido para el dueño.", "n-correo");
    if (leerUsuarios().some((u) => u.correo === correo)) return err("Ya existe una cuenta con ese correo.", "n-correo");
    if (clave.length < 8) return err("La contraseña temporal debe tener al menos 8 caracteres.", "n-clave");

    const id = nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-4);
    const local = {
        id, nombre,
        distrito: $("n-distrito").value,
        direccion: $("n-direccion").value.trim(),
        lat: -10.7539, lng: -77.7606,
        whatsapp: "51" + celular,
        yape: celular.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3"),
        yapeTitular: dueno.split(" ")[0] + " " + dueno.split(" ")[1][0] + ".",
        adelanto: 100,
        plan: "basico",
        estado: "activo",
        color: ["#0b6b45", "#1d6fa5", "#c08a2c", "#7a3fa0", "#b5442c"][Math.floor(Math.random() * 5)],
        descripcion: "",
        servicios: [],
        politica: "Escríbenos por WhatsApp si necesitas cancelar.",
        videos: [],
        canchas: [{ id: `${id}-1`, nombre: "Cancha 1", deportes: { [Object.keys(DEPORTES)[0]]: [DEPORTES[Object.keys(DEPORTES)[0]].formatos[0]] }, superficie: SUPERFICIES[0], techada: false, luz: true, abre: 8, cierra: 23, tarifas: [{ desde: 8, hasta: 23, precio: 50 }] }],
        creado: Date.now(),
    };
    if (!guardarLocal(local)) return;
    guardarUsuarios([...leerUsuarios(), {
        nombre: dueno, correo, celular,
        clave: await huellaClave(clave),
        rol: "dueno", localId: id, estado: "activo",
        correoVerificado: false, creado: new Date().toISOString(), creadoPor: yo.correo,
        favoritos: [], intereses: [],
    }]);
    TODOS_LOS_LOCALES.push(local);
    $("form-local-nuevo").reset();
    $("error-local-nuevo").innerHTML = `<p class="aviso aviso-ok">Local creado. Pásale al dueño su correo y contraseña para que entre y complete fotos, canchas y Yape.</p>`;
    pintarLocales();
});

// =====================================================================
// SUSCRIPCIONES (RF-49, RF-51, RF-52, RF-60, RN-30 a RN-34)
// =====================================================================
function pintarSuscripciones() {
    const pagos = TODOS_LOS_LOCALES.filter((l) => l.pagoSuscripcion);
    $("suscripciones-contenido").innerHTML = `
        ${enLanzamiento()
            ? `<p class="aviso aviso-ok">Lanzamiento gratis hasta el ${fechaLarga(LANZAMIENTO_FIN)}. Puedes cambiar la fecha en Ajustes.</p>`
            : `<p class="aviso aviso-info">El lanzamiento terminó el ${fechaLarga(LANZAMIENTO_FIN)}. Los locales sin pago tienen ${AJUSTES.diasGracia} días de gracia y luego se ocultan.</p>`}
        <h3 class="panel-mini">Pagos por revisar</h3>
        ${pagos.length
            ? pagos.map((l) => {
                const p = l.pagoSuscripcion;
                return `
                    <article class="caja pendiente">
                        ${p.captura ? `<img class="pendiente-captura" src="${p.captura}" alt="Captura del pago de ${esc(l.nombre)}">` : `<div class="pendiente-captura sin-captura">Sin captura</div>`}
                        <div>
                            <h3>${esc(l.nombre)}</h3>
                            <p class="texto-suave">Plan ${PLANES[p.plan].nombre} · ${soles(PLANES[p.plan].precio)} · enviado el ${fechaLarga(p.fecha)}</p>
                            <p class="texto-suave">Revisa en el Yape de FichaBall que el pago llegó.</p>
                            <div class="acciones" style="margin-bottom:0">
                                <button type="button" class="boton boton-chico" data-aprobar="${l.id}">✔ Aprobar</button>
                                <button type="button" class="boton boton-chico boton-borde" data-rechazar="${l.id}">Rechazar</button>
                            </div>
                        </div>
                    </article>`;
            }).join("")
            : `<div class="caja"><p class="texto-suave">No hay pagos por revisar.</p></div>`}
        <h3 class="panel-mini" style="margin-top:22px">Todos los locales</h3>
        <div class="caja tabla-scroll">
            <table class="tabla">
                <thead><tr><th>Local</th><th>Plan</th><th>Estado</th><th>Vence</th></tr></thead>
                <tbody>${TODOS_LOS_LOCALES.map((l) => `
                    <tr>
                        <td>${esc(l.nombre)}</td>
                        <td><select class="select-chico" data-plan="${l.id}" aria-label="Plan de ${esc(l.nombre)}">
                            ${Object.entries(PLANES).map(([k, p]) => `<option value="${k}" ${(l.plan || "basico") === k ? "selected" : ""}>${p.nombre}</option>`).join("")}
                        </select></td>
                        <td>${NOMBRES_SUSCRIPCION[estadoSuscripcion(l)]}</td>
                        <td>${enLanzamiento() && !l.vence ? "—" : fechaLarga(finSuscripcion(l))}</td>
                    </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

$("suscripciones-contenido").addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const l = buscarLocal(t.dataset.aprobar || t.dataset.rechazar);
    if (!l?.pagoSuscripcion) return;
    const p = l.pagoSuscripcion;

    if (t.dataset.aprobar) {
        // RN-31: vale 30 días desde la aprobación, o desde el vencimiento anterior si renueva antes de vencer
        const base = enLanzamiento() ? LANZAMIENTO_FIN : l.vence && l.vence >= hoyISO() ? l.vence : hoyISO();
        l.vence = sumarDias(base, DIAS_SUSCRIPCION);
        l.plan = p.plan; // RN-34: subir de plan aplica al aprobarse el pago
        l.pagos = [...(l.pagos || []), { ...p, captura: undefined, estado: "aprobado", monto: PLANES[p.plan].precio, revisadoPor: quien(), revisado: Date.now() }];
        delete l.pagoSuscripcion;
        delete l.pagoRechazado;
        l.verificado = esVerificado(l);
        guardarLocal(l);
        notificar(`local:${l.id}`, `FichaBall aprobó tu pago del plan ${PLANES[p.plan].nombre}. Tu suscripción vence el ${fechaLarga(l.vence)}.`, { enlace: "panel.html#suscripcion", canales: ["web", "correo"] });
        pintarSuscripciones();
        pintarContadores();
        return avisar(`Pago aprobado: ${l.nombre} queda al día hasta el ${fechaLarga(l.vence)}.`);
    }
    pedirMotivo(`Rechazar pago de ${esc(l.nombre)}`, "Motivo (el dueño lo verá)", "Rechazar", (motivo) => {
        l.pagos = [...(l.pagos || []), { ...p, captura: undefined, estado: "rechazado", motivo, revisadoPor: quien(), revisado: Date.now() }];
        l.pagoRechazado = motivo;
        delete l.pagoSuscripcion;
        guardarLocal(l);
        notificar(`local:${l.id}`, `FichaBall rechazó tu pago de suscripción. Motivo: ${motivo}`, { enlace: "panel.html#suscripcion", canales: ["web", "correo"] });
        pintarSuscripciones();
        pintarContadores();
        avisar("Pago rechazado. El dueño recibió el motivo.");
    });
});

$("suscripciones-contenido").addEventListener("change", (e) => {
    const s = e.target.closest("[data-plan]");
    if (!s) return;
    const l = buscarLocal(s.dataset.plan);
    l.plan = s.value;
    guardarLocal(l);
    avisar(`${l.nombre} pasó al plan ${PLANES[l.plan].nombre}.`);
});

// =====================================================================
// REPORTES (RF-71, RN-41, RN-44)
// =====================================================================
const ACCIONES = {
    sin_accion: "Sin acción",
    advertencia: "Advertencia",
    ocultar: "Ocultar fotos y videos",
    suspender: "Suspender local",
    bloquear: "Bloquear usuario",
};

// Acciones posibles según qué se reporta. Un resultado de reto se puede dejar igual o corregir (RF-63).
function opcionesReporte(r) {
    if (r.tipo === "resultado") {
        const reto = leerRetosGuardados().find((x) => x.id === r.objetivo);
        if (!reto) return [["sin_accion", ACCIONES.sin_accion]];
        return [["sin_accion", "Dejar el resultado como está"],
            ["corregir:gana_creador", `Corregir: ganó ${reto.equipoNombre}`], ["corregir:gana_rival", `Corregir: ganó ${reto.rivalNombre}`],
            ["corregir:empate", "Corregir: empate"], ["corregir:noshow_creador", `Corregir: ${reto.equipoNombre} no se presentó`], ["corregir:noshow_rival", `Corregir: ${reto.rivalNombre} no se presentó`]];
    }
    return Object.entries(ACCIONES).filter(([k]) => (r.tipo === "jugador" ? k !== "suspender" && k !== "ocultar" : k !== "bloquear"));
}

function pintarReportes() {
    const lista = leerReportes();
    $("lista-reportes").innerHTML = lista.length
        ? lista.map((r) => `
            <article class="caja reporte ${r.estado === "resuelto" ? "archivado" : ""}">
                <div class="cancha-cabeza">
                    <h3>${esc(r.motivo)}</h3>
                    <span class="estado ${r.estado === "resuelto" ? "estado-confirmada" : "estado-apartada"}">${r.estado === "resuelto" ? "Resuelto" : "Abierto"}</span>
                </div>
                <p class="texto-suave">${{ jugador: "Jugador", resultado: "Resultado de reto" }[r.tipo] || "Local"} reportado: <strong>${esc(r.objetivoNombre)}</strong> · por ${esc(r.autorNombre || r.autor)} · ${fechaHora(r.fecha)}${r.reserva ? ` · reserva ${esc(r.reserva)}` : ""}</p>
                <p style="margin-top:6px">${esc(r.descripcion)}</p>
                ${r.estado === "resuelto"
                    ? `<p class="texto-suave" style="margin-top:6px">Decisión: ${esc(r.decision || ACCIONES[r.accion])} · ${esc(r.resueltoPor)}</p>`
                    : `<div class="fila-agregar" style="margin-top:10px">
                        <label class="campo">Acción
                            <select data-accion-de="${r.id}">
                                ${opcionesReporte(r).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}
                            </select>
                        </label>
                        <button type="button" class="boton boton-chico" data-resolver="${r.id}">Resolver</button>
                    </div>`}
            </article>`).join("")
        : `<div class="caja"><p class="texto-suave">No hay reportes.</p></div>`;

    const sospechosas = reservasActualizadas().filter((r) => r.sospechosa);
    $("lista-sospechosas").innerHTML = sospechosas.length
        ? `<div class="caja tabla-scroll"><table class="tabla"><thead><tr><th>Código</th><th>Local</th><th>N.º operación</th><th>Estado</th></tr></thead><tbody>
            ${sospechosas.map((r) => `<tr><td>${r.codigo}</td><td>${esc(buscarLocal(r.localId)?.nombre)}</td><td>${esc(r.operacion)}</td><td><span class="estado estado-${r.estado}">${r.estado}</span></td></tr>`).join("")}
          </tbody></table></div>`
        : `<div class="caja"><p class="texto-suave">No hay reservas sospechosas.</p></div>`;
}

$("lista-reportes").addEventListener("click", (e) => {
    const t = e.target.closest("[data-resolver]");
    if (!t) return;
    const lista = leerReportes();
    const r = lista.find((x) => x.id === t.dataset.resolver);
    const accion = document.querySelector(`[data-accion-de="${r.id}"]`).value;
    const local = buscarLocal(r.localId);

    if (accion === "suspender" && local) suspenderLocal(local, `Reporte: ${r.motivo}`);
    if (accion === "ocultar" && local) {
        local.contenidoOculto = true;
        guardarLocal(local);
    }
    if (accion === "bloquear") {
        guardarBloqueos([...leerBloqueos(), { localId: "*", celular: r.objetivo, motivo: `Bloqueado por FichaBall: ${r.motivo}`, automatico: false, activo: true, fecha: Date.now(), por: quien() }]);
    }
    const decision = document.querySelector(`[data-accion-de="${r.id}"]`).selectedOptions[0].textContent;
    if (accion.startsWith("corregir:")) {
        const retos = leerRetosGuardados();
        const reto = retos.find((x) => x.id === r.objetivo);
        Object.assign(reto, { resultado: accion.split(":")[1], resultadoPor: quien(), resultadoEn: Date.now(), corregido: true });
        guardarRetos(retos);
        avisarRetoA(reto, "ambos", `FichaBall corrigió el resultado del reto ${reto.equipoNombre} vs ${reto.rivalNombre}: ${decision.replace("Corregir: ", "")}.`);
    }
    Object.assign(r, { estado: "resuelto", accion, decision, resueltoPor: quien(), resuelto: Date.now() });
    guardarReportes(lista);

    // El autor y el reportado reciben el resultado
    const texto = `FichaBall revisó el reporte "${r.motivo}" sobre ${r.objetivoNombre}. Decisión: ${decision}.`;
    notificar(r.autor, texto, { canales: ["web", "correo"] });
    if (r.tipo === "local" || r.tipo === "devolucion") notificar(`local:${r.localId}`, accion === "advertencia" ? `FichaBall te envió una advertencia por un reporte: ${r.motivo}.` : texto, { canales: ["web", "correo"] });
    pintarReportes();
    pintarContadores();
    avisar(`Reporte resuelto: ${decision}.`);
});

// =====================================================================
// MENSAJES Y LIBRO DE RECLAMACIONES (RF-72, RF-94)
// =====================================================================
function pintarMensajes() {
    const mensajes = leerJSON("fichaball_mensajes", []);
    const etiqueta = { nuevo: ["Nuevo", "estado-pendiente"], leido: ["Leído", "estado-apartada"], respondido: ["Respondido", "estado-confirmada"] };
    $("lista-mensajes").innerHTML = mensajes.length
        ? mensajes.map((m) => `
            <article class="caja mensaje ${m.estado === "respondido" ? "archivado" : ""}">
                <div class="cancha-cabeza">
                    <h3>${esc(m.nombre)} · ${esc(m.tipo)}</h3>
                    <span class="estado ${etiqueta[m.estado][1]}">${etiqueta[m.estado][0]}</span>
                </div>
                <p class="texto-suave">${fechaHora(m.fecha)}${m.correo ? ` · ${esc(m.correo)}` : ""}${m.celular ? ` · ${esc(m.celular)}` : ""}</p>
                <p style="margin-top:6px;white-space:pre-line">${esc(m.mensaje)}</p>
                <div class="acciones" style="margin-bottom:0">
                    ${m.correo ? `<a class="boton boton-chico boton-borde" href="mailto:${esc(m.correo)}?subject=${encodeURIComponent("Respuesta de FichaBall")}">✉️ Responder por correo</a>` : ""}
                    ${m.celular ? `<a class="boton boton-chico boton-borde" target="_blank" rel="noopener" href="${enlaceWhatsApp("51" + m.celular, `Hola ${m.nombre}, te escribimos de FichaBall por tu mensaje.`)}">💬 WhatsApp</a>` : ""}
                    ${m.estado === "nuevo" ? `<button type="button" class="boton boton-chico boton-borde" data-msj="${m.id}" data-estado="leido">Marcar leído</button>` : ""}
                    ${m.estado !== "respondido" ? `<button type="button" class="boton boton-chico" data-msj="${m.id}" data-estado="respondido">Marcar respondido</button>` : ""}
                </div>
            </article>`).join("")
        : `<div class="caja"><p class="texto-suave">No hay mensajes de contacto.</p></div>`;

    const reclamos = leerJSON("fichaball_reclamos", []);
    $("lista-reclamos").innerHTML = reclamos.length
        ? reclamos.slice().reverse().map((h) => `
            <article class="caja mensaje">
                <div class="cancha-cabeza"><h3>N.° ${esc(h.numero)} · ${esc(h.tipo)}</h3><span class="texto-suave">${new Date(h.fecha).toLocaleDateString("es-PE")}</span></div>
                <p class="texto-suave">${esc(h.nombre)} · ${esc(h.tipodoc)} ${esc(h.documento)}${h.correo ? ` · ${esc(h.correo)}` : ""}${h.celular ? ` · ${esc(h.celular)}` : ""}</p>
                <p style="margin-top:6px"><strong>Detalle:</strong> ${esc(h.detalle)}</p>
                <p><strong>Pedido:</strong> ${esc(h.pedido)}</p>
            </article>`).join("")
        : `<div class="caja"><p class="texto-suave">No hay hojas de reclamación.</p></div>`;
}

$("lista-mensajes").addEventListener("click", (e) => {
    const t = e.target.closest("[data-msj]");
    if (!t) return;
    guardarJSON("fichaball_mensajes", leerJSON("fichaball_mensajes", []).map((m) => (m.id === t.dataset.msj ? { ...m, estado: t.dataset.estado, respondidoPor: quien() } : m)));
    pintarMensajes();
    pintarContadores();
});

// =====================================================================
// AJUSTES: PARÁMETROS Y LISTAS (RF-28, 02 sección 8)
// =====================================================================
function pintarAjustes() {
    $("a-lanzamiento").value = AJUSTES.lanzamientoFin;
    $("a-gracia").value = AJUSTES.diasGracia;
    $("a-basico").value = AJUSTES.precioBasico;
    $("a-pro").value = AJUSTES.precioPro;
    $("a-devolucion").value = AJUSTES.plazoDevolucionH;
    $("a-plazo-reto").value = AJUSTES.plazoReservaRetoMin;
    $("a-anticipacion-reto").value = AJUSTES.retoAnticipacionH;
    $("n-distritos").textContent = DISTRITOS.length;
    $("n-deportes").textContent = Object.keys(DEPORTES).length;
    $("lista-distritos").innerHTML = DISTRITOS.map((d) => `
        <span class="interes">${esc(d)}<button type="button" data-quitar-distrito="${esc(d)}" aria-label="Quitar ${esc(d)}">×</button></span>`).join("");
    $("lista-deportes").innerHTML = `<table class="tabla"><thead><tr><th>Deporte</th><th>Formatos</th><th>Categorías</th></tr></thead><tbody>
        ${Object.entries(DEPORTES).map(([d, info]) => `<tr><td><strong>${esc(d)}</strong></td><td>${info.formatos.map(esc).join(", ")}</td><td>${info.categorias.map(esc).join(", ")}</td></tr>`).join("")}
    </tbody></table>`;
    $("a-categorias").innerHTML = CATEGORIAS.map((c) => `<label class="check"><input type="checkbox" value="${c}" checked> ${c}</label>`).join("");
}

$("form-ajustes").addEventListener("submit", (e) => {
    e.preventDefault();
    const nuevos = {
        lanzamientoFin: $("a-lanzamiento").value,
        diasGracia: Number($("a-gracia").value),
        precioBasico: Number($("a-basico").value),
        precioPro: Number($("a-pro").value),
        plazoDevolucionH: Number($("a-devolucion").value),
        plazoReservaRetoMin: Number($("a-plazo-reto").value),
        retoAnticipacionH: Number($("a-anticipacion-reto").value),
    };
    if (!(nuevos.plazoReservaRetoMin >= 1)) return errorEn("error-ajustes", "Escribe los minutos para reservar un reto (1 o más).", "a-plazo-reto");
    if (!(nuevos.retoAnticipacionH >= 1)) return errorEn("error-ajustes", "Escribe las horas mínimas para publicar un reto (1 o más).", "a-anticipacion-reto");
    if (!nuevos.lanzamientoFin) return errorEn("error-ajustes", "Elige la fecha de fin del lanzamiento.", "a-lanzamiento");
    if (!(nuevos.diasGracia >= 0 && nuevos.diasGracia <= 30)) return errorEn("error-ajustes", "Los días de gracia van de 0 a 30.", "a-gracia");
    if (!(nuevos.precioBasico > 0) || !(nuevos.precioPro > 0)) return errorEn("error-ajustes", "Escribe los precios de los planes en soles.", "a-basico");
    if (!(nuevos.plazoDevolucionH >= 0)) return errorEn("error-ajustes", "Escribe las horas del plazo de devolución.", "a-devolucion");
    guardarJSON("fichaball_ajustes", nuevos);
    // Los parámetros se usan en todas las páginas: se recarga para aplicarlos
    location.reload();
});

$("a-restablecer").addEventListener("click", () => {
    if (!confirm("¿Volver a los valores iniciales de los parámetros?")) return;
    Almacen.borrar("fichaball_ajustes");
    location.reload();
});

function guardarListas() {
    guardarJSON("fichaball_listas", { distritos: DISTRITOS, deportes: DEPORTES });
    pintarAjustes();
}

$("form-distrito").addEventListener("submit", (e) => {
    e.preventDefault();
    const d = $("a-distrito").value.trim();
    if (d.length < 3) return $("a-distrito").focus();
    if (DISTRITOS.some((x) => x.toLowerCase() === d.toLowerCase())) return avisar("Ese distrito ya está en la lista.", "error");
    DISTRITOS.push(d);
    $("a-distrito").value = "";
    guardarListas();
    avisar(`${d} agregado.`);
});

$("lista-distritos").addEventListener("click", (e) => {
    const t = e.target.closest("[data-quitar-distrito]");
    if (!t) return;
    const d = t.dataset.quitarDistrito;
    if (TODOS_LOS_LOCALES.some((l) => l.distrito === d)) return avisar(`No puedes quitar ${d}: tiene locales.`, "error");
    DISTRITOS.splice(DISTRITOS.indexOf(d), 1);
    guardarListas();
});

$("form-deporte").addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = $("a-deporte").value.trim();
    const formatos = $("a-formatos").value.split(",").map((f) => f.trim()).filter(Boolean);
    const categorias = [...$("a-categorias").querySelectorAll("input:checked")].map((i) => i.value);
    if (nombre.length < 3) return errorEn("error-deporte", "Escribe el nombre del deporte.", "a-deporte");
    if (Object.keys(DEPORTES).some((d) => d.toLowerCase() === nombre.toLowerCase())) return errorEn("error-deporte", "Ese deporte ya existe.", "a-deporte");
    if (!formatos.length) return errorEn("error-deporte", "Escribe al menos un formato, por ejemplo 5 vs 5.", "a-formatos");
    if (!categorias.length) return errorEn("error-deporte", "Marca al menos una categoría.");
    DEPORTES[nombre] = { formatos, categorias };
    $("form-deporte").reset();
    $("error-deporte").innerHTML = "";
    guardarListas();
    avisar(`${nombre} agregado.`);
});

// =====================================================================
// ARRANQUE
// =====================================================================
if (yo?.rol === "admin") {
    $("panel-rol").textContent = `${yo.nombre} · Administrador`;
    $("btn-salir").addEventListener("click", () => {
        cerrarSesion();
        location.href = "index.html";
    });
    window.addEventListener("hashchange", mostrarSeccion);
    Almacen.alCambiar(null, () => mostrarSeccion());
    mostrarSeccion();
}
