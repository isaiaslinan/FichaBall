// Cartelera de retos: ver, publicar y aceptar (RF-40, RF-41, RF-42, RF-43, RF-48, RN-18 a RN-20, RN-23, RN-24, RN-27, RN-48, RN-62, RN-65)

const $ = (id) => document.getElementById(id);
const yo = usuarioActual();

DISTRITOS.forEach((d) => $("f-distrito").add(new Option(d, d)));
Object.keys(DEPORTES).forEach((d) => $("f-deporte").add(new Option(d, d)));

// Categorías y formatos dependen del deporte (mixto solo en vóley, RN-65)
function llenarSegunDeporte() {
    const dep = $("f-deporte").value;
    const cats = dep ? DEPORTES[dep].categorias : [...new Set(Object.values(DEPORTES).flatMap((d) => d.categorias))];
    const forms = dep ? DEPORTES[dep].formatos : [...new Set(Object.values(DEPORTES).flatMap((d) => d.formatos))];
    const [cat, form] = [$("f-categoria").value, $("f-formato").value];
    $("f-categoria").innerHTML = `<option value="">Todas</option>` + cats.map((c) => `<option>${c}</option>`).join("");
    $("f-formato").innerHTML = `<option value="">Todos</option>` + forms.map((f) => `<option>${f}</option>`).join("");
    if (cats.includes(cat)) $("f-categoria").value = cat;
    if (forms.includes(form)) $("f-formato").value = form;
}

const ICONOS = { "Fútbol": "⚽", "Vóley": "🏐", "Básquet": "🏀" };
const MAX_MB_FOTO_RETO = 8; // foto del equipo que publica el reto

// Ver en grande la foto del equipo que reta
function verFotoEquipo(id) {
    const r = todosLosRetos().find((x) => x.id === id);
    if (!r?.foto) return;
    abrirModal(`
        <h2 id="modal-titulo">${esc(r.equipoNombre)}</h2>
        <p class="texto-suave" style="margin-bottom:10px">${ICONOS[r.deporte] || "🏅"} ${esc(r.deporte)} ${esc(r.formato)} · ${esc(r.categoria)} · ${esc(r.distrito)}</p>
        <img class="foto-equipo-grande" src="${esc(r.foto)}" alt="Foto del equipo ${esc(r.equipoNombre)}">
        <div class="acciones" style="margin:14px 0 0">
            ${yo && r.creador === yo.correo ? "" : `<button type="button" class="boton" data-aceptar="${esc(r.id)}">Aceptar reto</button>`}
            <button type="button" class="boton boton-borde" data-cerrar>Cerrar</button>
        </div>`);
}

function tarjetaReto(r) {
    const mio = yo && r.creador === yo.correo;
    return `
        <article class="reto">
            ${r.foto ? `<button type="button" class="reto-foto" data-foto="${esc(r.id)}" aria-label="Ver en grande la foto de ${esc(r.equipoNombre)}">
                <img src="${esc(r.foto)}" alt="Foto del equipo ${esc(r.equipoNombre)}" loading="lazy" decoding="async">
                <span class="reto-foto-ver">🔍 Ver equipo</span>
            </button>` : ""}
            <div class="tarjeta-etiquetas">
                <span class="etiqueta">${ICONOS[r.deporte] || "🏅"} ${esc(r.deporte)} ${esc(r.formato)}</span>
                <span class="etiqueta">${esc(r.categoria)}</span>
                <span class="etiqueta">${esc(r.nivel)}</span>
            </div>
            <h3><a href="equipo.html?id=${encodeURIComponent(r.equipoId)}">${esc(r.equipoNombre)}</a></h3>
            <div class="reto-datos">
                <span>📅 <strong>${fechaTexto(r.fecha)}</strong></span>
                <span>⏰ <strong>${horaTexto(r.hora)}</strong></span>
                <span>📍 <strong>${esc(r.distrito)}</strong></span>
                <span>🏟️ Paga: <strong>${esc(r.pagaCancha)}</strong></span>
                ${r.minMujeres ? `<span>👩 Mín. <strong>${r.minMujeres} mujeres</strong></span>` : ""}
                ${r.canchaPreferida ? `<span>⭐ <strong>${esc(nombreCancha(r.canchaPreferida))}</strong></span>` : ""}
            </div>
            ${r.comentario ? `<p class="texto-suave" style="font-size:.92rem">“${esc(r.comentario)}”</p>` : ""}
            <div class="reto-pie">
                <span class="reto-apuesta">${r.apuesta ? `Punta ${soles(r.apuesta)} c/u` : "Sin apuesta"}</span>
                ${mio ? `<span class="etiqueta">Tu reto</span>` : `<button type="button" class="boton boton-chico" data-aceptar="${r.id}">Aceptar reto</button>`}
            </div>
        </article>`;
}

function nombreCancha(canchaId) {
    const local = LOCALES.find((l) => l.canchas.some((c) => c.id === canchaId));
    return local ? `${local.nombre} – ${local.canchas.find((c) => c.id === canchaId).nombre}` : "Cancha preferida";
}

// Solo retos abiertos y que todavía se pueden aceptar (hasta 3 h antes, RN-19)
const retosAbiertos = () => todosLosRetos().filter((r) => r.estado === "abierto" && inicioReto(r) - Date.now() > AJUSTES.retoAnticipacionH * 3600000);

function mostrar() {
    const f = {
        distrito: $("f-distrito").value,
        deporte: $("f-deporte").value,
        categoria: $("f-categoria").value,
        formato: $("f-formato").value,
        apuesta: $("f-apuesta").value === "" ? null : Number($("f-apuesta").value),
    };
    const lista = retosAbiertos().filter((r) =>
        (!f.distrito || r.distrito === f.distrito) &&
        (!f.deporte || r.deporte === f.deporte) &&
        (!f.categoria || r.categoria === f.categoria) &&
        (!f.formato || r.formato === f.formato) &&
        (f.apuesta === null || r.apuesta <= f.apuesta) &&
        coincideBusqueda($("q-buscar").value, r.equipoNombre, r.distrito, r.deporte, r.formato, r.categoria, r.nivel, r.comentario)
    ).sort((a, b) => inicioReto(a) - inicioReto(b));

    $("contador-resultados").textContent = `${lista.length} ${lista.length === 1 ? "reto abierto" : "retos abiertos"}`;
    $("resultados").innerHTML = lista.length
        ? lista.map(tarjetaReto).join("")
        : `<div class="vacio" style="grid-column:1/-1">No hay retos con esos filtros. ¡Publica el tuyo!</div>`;
}

// ---------- Ventana ----------
let focoAnterior = null;
function abrirModal(html) {
    focoAnterior = document.activeElement;
    $("modal-caja").innerHTML = html;
    $("modal").classList.remove("oculto");
    document.body.style.overflow = "hidden";
    $("modal-caja").querySelector("input, select, textarea, button, a")?.focus();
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

const errorEn = (msg, campo) => {
    $("error-reto").innerHTML = `<p class="aviso aviso-error">${msg}</p>`;
    if (campo) $(campo)?.focus();
};

// RN-18: solo clientes registrados, con al menos un equipo, sin sanción (RN-23)
function puedeRetar() {
    if (!yo) {
        abrirModal(`
            <h2 id="modal-titulo">Necesitas una cuenta</h2>
            <p>Para publicar o aceptar retos crea tu cuenta gratis y arma tu equipo. Así cuidamos que todos cumplan.</p>
            <div class="acciones" style="justify-content:center">
                <a href="ingresar.html?modo=registro&volver=equipos.html" class="boton">Crear mi cuenta</a>
                <a href="ingresar.html?volver=retos.html" class="boton boton-borde">Ya tengo cuenta</a>
            </div>`);
        return false;
    }
    if (yo.rol !== "cliente") {
        abrirModal(`<h2 id="modal-titulo">Solo para jugadores</h2><p>Los retos los publican y aceptan clientes con su equipo. Entra con una cuenta de cliente.</p><button type="button" class="boton" data-cerrar>Entendido</button>`);
        return false;
    }
    const sancion = sancionHasta(yo.correo);
    if (sancion) {
        abrirModal(`<h2 id="modal-titulo">Estás sancionado</h2><p>Por retos no reservados o no-shows no puedes publicar ni aceptar retos hasta el ${new Date(sancion).toLocaleDateString("es-PE", { day: "numeric", month: "long" })}.</p><button type="button" class="boton" data-cerrar>Entendido</button>`);
        return false;
    }
    if (!misEquipos().length) {
        abrirModal(`
            <h2 id="modal-titulo">Primero arma tu equipo</h2>
            <p>Los retos se juegan entre equipos. Crea el tuyo e invita a tus integrantes por correo.</p>
            <div class="acciones" style="justify-content:center">
                <a href="equipos.html" class="boton">Crear mi equipo</a>
                <button type="button" class="boton boton-borde" data-cerrar>Ahora no</button>
            </div>`);
        return false;
    }
    return true;
}

const misEquipos = () => leerEquipos().filter((e) => e.creador === yo?.correo && !e.eliminado);

// RN-48: el equipo tiene que poder cubrir el formato con sus integrantes activos
function problemaDeEquipo(eq, formato, minMujeres = 0) {
    const activos = integrantesActivos(eq);
    if (activos.length < jugadoresDe(formato)) return `${eq.nombre} tiene ${activos.length} integrante${activos.length === 1 ? "" : "s"} activo${activos.length === 1 ? "" : "s"} y ${formato} necesita ${jugadoresDe(formato)}. Invita a más en Mis equipos.`;
    if (activos.some((i) => !i.dni)) return "Algún integrante no completó sus datos (DNI, género y fecha de nacimiento).";
    if (eq.categoria === "Mixto") {
        const mujeres = activos.filter((i) => i.genero === "Mujer").length;
        if (!mujeres || mujeres === activos.length) return "Un equipo mixto necesita al menos una mujer y un varón.";
        if (mujeres < minMujeres) return `El reto pide mínimo ${minMujeres} mujeres y ${eq.nombre} tiene ${mujeres}.`;
    }
    return "";
}

const avisoPuntos = (eq) => equipoSumaPuntos(eq) ? "" : `<p class="aviso aviso-alerta">Este reto no suma puntos: ${esc(eq.nombre)} tiene integrantes sin correo verificado o invitaciones pendientes.</p>`;

// ---------- Publicar un reto (RF-40) ----------
function abrirPublicar() {
    if (!puedeRetar()) return;
    const equipos = misEquipos();
    let horas = "";
    for (let h = 6; h <= 23; h++) horas += `<option value="${h}" ${h === 20 ? "selected" : ""}>${horaTexto(h)}</option>`;
    abrirModal(`
        <h2 id="modal-titulo">Publicar un reto</h2>
        <form class="formulario" id="form-reto" novalidate>
            <label class="campo">Tu equipo
                <select id="p-equipo">${equipos.map((e) => `<option value="${e.id}">${esc(e.nombre)} · ${esc(e.deporte)} ${esc(e.categoria)}</option>`).join("")}</select>
            </label>
            <div id="p-puntos"></div>
            <div class="rejilla-2">
                <label class="campo">Formato<select id="p-formato"></select></label>
                <label class="campo oculto" id="p-mujeres-campo">Mínimo de mujeres en cancha
                    <input type="number" id="p-mujeres" min="0" max="11" value="0" inputmode="numeric">
                </label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Fecha<input type="date" id="p-fecha" min="${hoyISO()}" max="${sumarDias(hoyISO(), ANTICIPACION_MAX_DIAS)}" value="${sumarDias(hoyISO(), 1)}"></label>
                <label class="campo">Hora<select id="p-hora">${horas}</select></label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Distrito<select id="p-distrito">${DISTRITOS.map((d) => `<option>${esc(d)}</option>`).join("")}</select></label>
                <label class="campo">Cancha preferida<select id="p-cancha"></select></label>
            </div>
            <div class="rejilla-2">
                <label class="campo">Punta por equipo (S/, opcional)<input type="number" id="p-apuesta" min="0" max="1000" value="0" inputmode="numeric"></label>
                <label class="campo">¿Quién paga la cancha?
                    <select id="p-paga"><option>Mitad y mitad</option><option>El que pierde</option><option>El creador</option></select>
                </label>
            </div>
            <label class="campo">Nivel<select id="p-nivel"><option>Recreativo</option><option>Competitivo</option></select></label>
            <label class="campo">Comentario (opcional)<input type="text" id="p-comentario" maxlength="140" placeholder="Ej. Buscamos equipo puntual…"></label>
            <label class="campo">Foto de tu equipo (obligatoria, máx. ${MAX_MB_FOTO_RETO} MB)
                <input type="file" id="p-foto" accept="image/jpeg,image/png,image/webp">
            </label>
            <p class="texto-suave" style="font-size:.85rem;margin-top:-6px">Así el rival sabe a quiénes se va a enfrentar. Usa una foto de tu equipo, de preferencia con camiseta.</p>
            <img id="p-foto-vista" class="vista-previa vista-equipo oculto" alt="Vista previa de la foto del equipo">
            <label class="check"><input type="checkbox" id="p-terminos"> <span>Acepto los <a href="terminos.html" target="_blank" style="color:var(--verde)">términos</a>. Sé que la punta la acuerdan los equipos y FichaBall no la cobra, guarda ni garantiza.</span></label>
            <div id="error-reto" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">Publicar reto</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);

    const equipo = () => equipos.find((e) => e.id === $("p-equipo").value);
    const llenar = () => {
        const eq = equipo();
        $("p-formato").innerHTML = DEPORTES[eq.deporte].formatos.map((f) => `<option>${f}</option>`).join("");
        $("p-distrito").value = eq.distrito;
        $("p-mujeres-campo").classList.toggle("oculto", eq.categoria !== "Mixto");
        $("p-puntos").innerHTML = avisoPuntos(eq);
        llenarCanchas();
    };
    // RN-21: la cancha preferida debe admitir el deporte y formato, en el distrito del reto
    const llenarCanchas = () => {
        const eq = equipo();
        const opciones = LOCALES.filter((l) => l.distrito === $("p-distrito").value)
            .flatMap((l) => l.canchas.filter((c) => c.deportes[eq.deporte]?.includes($("p-formato").value)).map((c) => `<option value="${c.id}">${esc(l.nombre)} – ${esc(c.nombre)}</option>`));
        $("p-cancha").innerHTML = `<option value="">A definir</option>` + opciones.join("");
    };
    $("p-foto").addEventListener("change", () => {
        const f = $("p-foto").files[0];
        const vista = $("p-foto-vista");
        if (vista.src.startsWith("blob:")) URL.revokeObjectURL(vista.src);
        if (f && f.type.startsWith("image/")) {
            vista.src = URL.createObjectURL(f);
            vista.classList.remove("oculto");
        } else vista.classList.add("oculto");
    });
    $("p-equipo").addEventListener("change", llenar);
    $("p-formato").addEventListener("change", llenarCanchas);
    $("p-distrito").addEventListener("change", llenarCanchas);
    llenar();

    $("form-reto").addEventListener("submit", async (e) => {
        e.preventDefault();
        const eq = equipo();
        const fecha = $("p-fecha").value;
        const hora = Number($("p-hora").value);
        const formato = $("p-formato").value;
        const minMujeres = eq.categoria === "Mixto" ? Number($("p-mujeres").value) || 0 : 0;
        const apuesta = Number($("p-apuesta").value) || 0;
        const inicio = fecha ? desdeISO(fecha).setHours(hora) : 0;

        const abiertos = leerRetosGuardados().filter((r) => r.creador === yo.correo && r.estado === "abierto").length;
        if (abiertos >= MAX_RETOS_ABIERTOS) return errorEn(`Ya tienes ${MAX_RETOS_ABIERTOS} retos abiertos. Espera a que los acepten o cancela uno.`);
        if (!fecha) return errorEn("Elige la fecha del partido.", "p-fecha");
        if (inicio - Date.now() < AJUSTES.retoAnticipacionH * 3600000) return errorEn(`El reto se publica con al menos ${AJUSTES.retoAnticipacionH} horas de anticipación.`, "p-hora");
        if (fecha > sumarDias(hoyISO(), ANTICIPACION_MAX_DIAS)) return errorEn(`El reto puede ser hasta ${ANTICIPACION_MAX_DIAS} días adelante.`, "p-fecha");
        const problema = problemaDeEquipo(eq, formato, minMujeres);
        if (problema) return errorEn(problema, "p-formato");
        if (minMujeres > jugadoresDe(formato)) return errorEn("El mínimo de mujeres no puede ser mayor que los jugadores por lado.", "p-mujeres");
        if (!(apuesta >= 0 && apuesta <= 1000)) return errorEn("La punta va de S/ 0 a S/ 1000.", "p-apuesta");
        const fotoArchivo = $("p-foto").files[0];
        if (!fotoArchivo) return errorEn("Sube una foto de tu equipo para que el rival sepa a quiénes se enfrenta.", "p-foto");
        if (!["image/jpeg", "image/png", "image/webp"].includes(fotoArchivo.type)) return errorEn("La foto debe ser JPG, PNG o WEBP.", "p-foto");
        if (fotoArchivo.size > MAX_MB_FOTO_RETO * 1024 * 1024) return errorEn(`La foto pesa más de ${MAX_MB_FOTO_RETO} MB. Elige una más liviana.`, "p-foto");
        if (!$("p-terminos").checked) return errorEn("Marca la casilla para aceptar los términos.", "p-terminos");

        // En la maqueta se guarda achicada en el navegador; con backend irá a Supabase Storage
        const foto = await reducirImagen(fotoArchivo, 800, 0.75);
        if (!foto) return errorEn("No pudimos leer esa foto. Prueba con otra.", "p-foto");

        const reto = {
            id: `reto-${Date.now().toString(36)}`,
            equipoId: eq.id, equipoNombre: eq.nombre, creador: yo.correo,
            deporte: eq.deporte, formato, categoria: eq.categoria, minMujeres,
            fecha, hora, distrito: $("p-distrito").value, canchaPreferida: $("p-cancha").value,
            apuesta, pagaCancha: $("p-paga").value, nivel: $("p-nivel").value, comentario: $("p-comentario").value.trim(),
            foto, estado: "abierto", creado: Date.now(),
            terminos: { version: VERSION_TERMINOS, aceptado: new Date().toISOString() },
            historial: [{ de: null, a: "abierto", motivo: "Publicado", cuando: Date.now() }],
        };
        guardarRetos([...leerRetosGuardados(), reto]);
        // RF-48: alerta a clientes con ese interés
        alertarIntereses({
            distrito: reto.distrito, deporte: reto.deporte, categoria: reto.categoria, enlace: "retos.html", excluir: yo.correo,
            texto: `🤝 Nuevo reto en ${reto.distrito}: ${reto.equipoNombre} busca rival de ${reto.deporte} ${reto.formato} ${reto.categoria.toLowerCase()}, ${fechaTexto(fecha).toLowerCase()} a las ${horaTexto(hora)}.`,
        });
        cerrarModal();
        mostrar();
        $("aviso-retos").innerHTML = `<p class="aviso aviso-ok">¡Reto publicado! Te avisaremos cuando un equipo lo acepte. Síguelo en <a href="equipos.html#mis-retos" style="text-decoration:underline">Mis retos</a>.</p>`;
    });
}

// ---------- Aceptar un reto (RF-42, RF-43, RN-18, RN-20, RN-27) ----------
function abrirAceptar(id) {
    if (!puedeRetar()) return;
    const r = retosAbiertos().find((x) => x.id === id);
    if (!r) return mostrar();
    if (r.creador === yo.correo) return;
    // Solo equipos del mismo deporte y categoría que puedan cubrir el formato
    const compatibles = misEquipos().filter((e) => e.deporte === r.deporte && e.categoria === r.categoria);
    if (!compatibles.length) {
        return abrirModal(`<h2 id="modal-titulo">No tienes un equipo para este reto</h2><p>Este reto es de ${esc(r.deporte)} ${esc(r.categoria.toLowerCase())}. Crea un equipo de esa categoría en Mis equipos.</p>
            <div class="acciones"><a class="boton" href="equipos.html">Ir a Mis equipos</a><button type="button" class="boton boton-borde" data-cerrar>Cerrar</button></div>`);
    }
    abrirModal(`
        <h2 id="modal-titulo">Aceptar reto</h2>
        <p>${esc(r.equipoNombre)} · ${esc(r.deporte)} ${esc(r.formato)} ${esc(r.categoria.toLowerCase())} · ${fechaTexto(r.fecha)} ${horaTexto(r.hora)} · ${esc(r.distrito)}${r.minMujeres ? ` · mínimo ${r.minMujeres} mujeres` : ""}</p>
        <form class="formulario" id="form-aceptar" novalidate>
            <label class="campo">Tu equipo
                <select id="x-equipo">${compatibles.map((e) => `<option value="${e.id}">${esc(e.nombre)}</option>`).join("")}</select>
            </label>
            <div id="x-puntos"></div>
            <label class="campo">Celular de contacto (el otro equipo lo verá cuando el reto se confirme)
                <input type="tel" id="x-celular" inputmode="numeric" value="${esc(yo.celular || "")}" placeholder="Ej. 941 336 811…">
            </label>
            <label class="check"><input type="checkbox" id="x-terminos"> <span>Acepto las condiciones del reto y los <a href="terminos.html" target="_blank" style="color:var(--verde)">términos</a>. La punta la acuerdan los equipos; FichaBall no la maneja.</span></label>
            <p class="texto-suave" style="font-size:.88rem">Al aceptar, ${esc(r.equipoNombre)} tiene hasta ${AJUSTES.plazoReservaRetoMin} minutos para reservar la cancha. Si no lo hace, el reto se cancela solo.</p>
            <div id="error-reto" aria-live="polite"></div>
            <div class="acciones" style="margin-bottom:0">
                <button class="boton">Aceptar reto</button>
                <button type="button" class="boton boton-borde" data-cerrar>Cancelar</button>
            </div>
        </form>`);
    const equipo = () => compatibles.find((e) => e.id === $("x-equipo").value);
    const pintarPuntos = () => {
        // RN-62: no suma si algún integrante de cualquiera de los dos equipos no está verificado
        const creador = buscarEquipo(r.equipoId);
        $("x-puntos").innerHTML = equipoSumaPuntos(equipo()) && equipoSumaPuntos(creador) ? "" : `<p class="aviso aviso-alerta">Este reto no suma puntos: hay integrantes sin correo verificado o invitaciones pendientes.</p>`;
    };
    $("x-equipo").addEventListener("change", pintarPuntos);
    pintarPuntos();

    $("form-aceptar").addEventListener("submit", (e) => {
        e.preventDefault();
        const eq = equipo();
        const celular = normalizarCelular($("x-celular").value);
        const problema = problemaDeEquipo(eq, r.formato, r.minMujeres);
        if (problema) return errorEn(problema, "x-equipo");
        if (!celular) return errorEn("Escribe un celular de 9 dígitos que empiece con 9.", "x-celular");
        if (!$("x-terminos").checked) return errorEn("Marca la casilla para aceptar las condiciones.", "x-terminos");

        const lista = leerRetosGuardados();
        let reto = lista.find((x) => x.id === r.id);
        if (reto && reto.estado !== "abierto") {
            cerrarModal();
            mostrar();
            return ($("aviso-retos").innerHTML = `<p class="aviso aviso-error">Otro equipo acaba de aceptar ese reto.</p>`);
        }
        if (!reto) {
            reto = { ...r };
            lista.push(reto);
        }
        const ahora = Date.now();
        // RN-20: plazo = mín(aceptación + 60 min, inicio − 2 h)
        Object.assign(reto, {
            rivalEquipoId: eq.id, rivalNombre: eq.nombre, rivalCreador: yo.correo, rivalCelular: celular,
            aceptado: ahora,
            limite: Math.min(ahora + AJUSTES.plazoReservaRetoMin * 60000, inicioReto(reto) - RETO_CORTE_H * 3600000),
            terminosRival: { version: VERSION_TERMINOS, aceptado: new Date().toISOString() },
        });
        cerrarReto(reto, "aceptado", `Aceptado por ${eq.nombre}`);
        guardarRetos(lista);
        avisarRetoA(reto, "creador", `🤝 ${eq.nombre} aceptó tu reto. Reserva la cancha antes de las ${new Date(reto.limite).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" })} o se cancelará solo.`);
        cerrarModal();
        mostrar();
        $("aviso-retos").innerHTML = `<p class="aviso aviso-ok">¡Aceptaste el reto! ${esc(reto.equipoNombre)} tiene que reservar la cancha. Síguelo en <a href="equipos.html#mis-retos" style="text-decoration:underline">Mis retos</a>.</p>`;
    });
}

$("btn-publicar").addEventListener("click", abrirPublicar);
$("resultados").addEventListener("click", (e) => {
    const foto = e.target.closest("[data-foto]");
    if (foto) return verFotoEquipo(foto.dataset.foto);
    const b = e.target.closest("[data-aceptar]");
    if (b) abrirAceptar(b.dataset.aceptar);
});
// "Aceptar reto" desde la foto en grande
$("modal-caja").addEventListener("click", (e) => {
    const b = e.target.closest("[data-aceptar]");
    if (b) abrirAceptar(b.dataset.aceptar);
});

$("filtros").addEventListener("change", (e) => {
    if (e.target.id === "f-deporte") llenarSegunDeporte();
    mostrar();
});

llenarSegunDeporte();
mostrar();
activarBusquedaRapida(mostrar);
