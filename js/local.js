// Ficha del local + calendario + reserva (RF-03, RF-04, RF-05, RF-08, RF-36, RF-73)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const local = buscarLocal(params.get("id")) || LOCALES[0];

let cancha = local.canchas.find((c) => params.get("deporte") && c.deportes[params.get("deporte")]) || local.canchas[0];
let fecha = params.get("fecha") && params.get("fecha") >= hoyISO() ? params.get("fecha") : hoyISO();
let seleccion = []; // horas seguidas elegidas, ej. [19, 20]

// ---------- Datos del local ----------
document.title = `${local.nombre} – Fuchiball`;
$("local-foto").innerHTML = fotoLocal(local, "foto-grande");
$("local-nombre").textContent = local.nombre;
$("local-direccion").textContent = `📍 ${local.direccion}`;
$("local-descripcion").textContent = local.descripcion;
$("local-politica").textContent = local.politica;
$("local-servicios").innerHTML = local.servicios.map((s) => `<li>✓ ${esc(s)}</li>`).join("");
$("btn-llegar").href = enlaceComoLlegar(local);
$("btn-whatsapp").href = enlaceWhatsApp(local.whatsapp, `Hola, vi ${local.nombre} en Fuchiball y tengo una consulta.`);

const etiquetas = [];
if (local.verificado) etiquetas.push(`<span class="etiqueta" style="background:var(--verde-oscuro)">✔ Local verificado</span>`);
if (local.destacado) etiquetas.push(`<span class="etiqueta etiqueta-destacado">Destacado</span>`);
if (tienePromo(local)) etiquetas.push(`<span class="etiqueta etiqueta-promo">Horas PROMO</span>`);
$("local-etiquetas").innerHTML = etiquetas.join("");

if (local.videos.length) {
    $("local-videos").innerHTML = `<p style="margin-top:10px">🎬 Videos: ${local.videos
        .map((v) => `<a href="${esc(v)}" target="_blank" rel="noopener" style="color:var(--verde)">ver video</a>`)
        .join(" · ")}</p>`;
}

// ---------- Favorito (RF-12) ----------
function pintarFavorito() {
    const u = usuarioActual();
    const guardado = !!u && u.favoritos.includes(local.id);
    $("btn-favorito").setAttribute("aria-pressed", guardado);
    $("btn-favorito").textContent = guardado ? "♥ Guardado" : "♡ Guardar";
}
$("btn-favorito").addEventListener("click", () => {
    const u = usuarioActual();
    if (!u) return (location.href = `ingresar.html?volver=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`);
    const favoritos = u.favoritos.includes(local.id) ? u.favoritos.filter((id) => id !== local.id) : [...u.favoritos, local.id];
    actualizarUsuario({ favoritos });
    pintarFavorito();
});
pintarFavorito();

// Con sesión iniciada, el nombre y el celular se llenan solos
const usuario = usuarioActual();
if (usuario) {
    $("r-nombre").value = usuario.nombre;
    $("r-celular").value = usuario.celular || "";
}

// ---------- Pestañas de canchas ----------
function pintarPestanas() {
    $("canchas-pestanas").innerHTML = local.canchas
        .map((c) => `<button type="button" class="pestana ${c.id === cancha.id ? "activa" : ""}" data-id="${c.id}">${esc(c.nombre)}</button>`)
        .join("");
    const deportes = Object.entries(cancha.deportes).map(([d, f]) => `${d} ${f.join(" / ")}`).join(" · ");
    $("cancha-info").innerHTML = `${deportes}<br>${cancha.superficie} · ${cancha.techada ? "Techada" : "Al aire libre"} · ${cancha.luz ? "Con iluminación" : "Sin iluminación"}`;
}

$("canchas-pestanas").addEventListener("click", (e) => {
    const b = e.target.closest(".pestana");
    if (!b) return;
    cancha = local.canchas.find((c) => c.id === b.dataset.id);
    seleccion = [];
    pintarTodo();
});

// ---------- Días (hoy + 14) ----------
function pintarDias() {
    let html = "";
    for (let i = 0; i <= ANTICIPACION_MAX_DIAS; i++) {
        const iso = sumarDias(hoyISO(), i);
        const d = desdeISO(iso);
        const nombre = i === 0 ? "Hoy" : i === 1 ? "Mañ" : DIAS_CORTOS[d.getDay()];
        html += `<button type="button" class="dia ${iso === fecha ? "activo" : ""}" data-fecha="${iso}"><small>${nombre}</small><strong>${d.getDate()}</strong></button>`;
    }
    $("dias").innerHTML = html;
    $("dias").querySelector(".activo")?.scrollIntoView({ block: "nearest", inline: "center" });
}

$("dias").addEventListener("click", (e) => {
    const b = e.target.closest(".dia");
    if (!b) return;
    fecha = b.dataset.fecha;
    seleccion = [];
    pintarTodo();
});

// ---------- Horas ----------
function pintarHoras() {
    let html = "";
    for (let h = cancha.abre; h < cancha.cierra; h++) {
        const tarifa = precioHora(cancha, h);
        if (!tarifa) continue;
        const estado = estadoBloque(cancha, fecha, h);
        const elegida = seleccion.includes(h);
        const texto = { libre: soles(tarifa.precio), apartada: "Apartada", ocupada: "Ocupada", pasada: "No disponible" }[estado];
        html += `
            <button type="button" class="hora ${estado} ${elegida ? "seleccionada" : ""}" data-h="${h}" ${estado !== "libre" ? "disabled" : ""}>
                ${tarifa.promo && estado === "libre" ? `<b class="etiqueta etiqueta-promo">PROMO</b>` : ""}
                <strong>${horaTexto(h)}</strong>
                <span>${texto}</span>
            </button>`;
    }
    $("horas").innerHTML = html || `<p class="vacio">Esta cancha no atiende este día.</p>`;
}

$("horas").addEventListener("click", (e) => {
    const b = e.target.closest(".hora");
    if (!b || b.disabled) return;
    const h = Number(b.dataset.h);
    $("aviso-seleccion").innerHTML = "";

    if (!seleccion.length || seleccion.includes(h)) {
        seleccion = seleccion.length === 1 && seleccion[0] === h ? [] : [h];
    } else if (h === seleccion[seleccion.length - 1] + 1 || h === seleccion[0] - 1) {
        if (seleccion.length >= MAX_HORAS_RESERVA) {
            $("aviso-seleccion").innerHTML = `<p class="aviso aviso-alerta">Puedes reservar máximo ${MAX_HORAS_RESERVA} horas seguidas.</p>`;
        } else {
            seleccion = [...seleccion, h].sort((a, b) => a - b);
        }
    } else {
        seleccion = [h]; // no es seguida: empieza una nueva selección
    }
    pintarHoras();
    pintarResumen();
});

// ---------- Resumen y monto (RN-12, RF-36) ----------
function calcularMontos() {
    const total = seleccion.reduce((s, h) => s + precioHora(cancha, h).precio, 0);
    const adelanto = Math.ceil((total * local.adelanto) / 100);
    return { total, adelanto, saldo: total - adelanto };
}

function pintarResumen() {
    if (!seleccion.length) {
        $("form-reserva").classList.add("oculto");
        return;
    }
    const { total, adelanto, saldo } = calcularMontos();
    const desde = seleccion[0];
    const hasta = seleccion[seleccion.length - 1] + 1;
    $("resumen").innerHTML = `
        <div><span>${esc(cancha.nombre)} · ${fechaTexto(fecha)}</span><span>${rangoTexto(desde, hasta)}</span></div>
        ${seleccion.map((h) => `<div class="texto-suave"><span>${horaTexto(h)}${precioHora(cancha, h).promo ? " (promo)" : ""}</span><span>${soles(precioHora(cancha, h).precio)}</span></div>`).join("")}
        <div class="total"><span>Total</span><span>${soles(total)}</span></div>
        ${local.adelanto < 100
            ? `<div><span>Pagas ahora por Yape (${local.adelanto} %)</span><strong>${soles(adelanto)}</strong></div>
               <div class="texto-suave"><span>Saldo a pagar en el local</span><span>${soles(saldo)}</span></div>`
            : `<div><span>Pagas ahora por Yape</span><strong>${soles(adelanto)}</strong></div>`}
    `;
    $("form-reserva").classList.remove("oculto");
}

// ---------- Apartar la reserva ----------
$("form-reserva").addEventListener("submit", (e) => {
    e.preventDefault();
    // Muestra el error y lleva el cursor al campo que hay que corregir
    const error = (msg, campo) => {
        $("error-reserva").innerHTML = `<p class="aviso aviso-error">${msg}</p>`;
        if (campo) $(campo).focus();
    };
    $("error-reserva").innerHTML = "";

    const nombre = $("r-nombre").value.trim();
    const celular = normalizarCelular($("r-celular").value);
    if (nombre.length < 3) return error("Escribe tu nombre para que el local sepa quién reservó.", "r-nombre");
    if (!celular) return error("Escribe un celular de 9 dígitos que empiece con 9, por ejemplo 941 336 811.", "r-celular");
    if (!$("r-terminos").checked) return error("Marca la casilla para aceptar los términos y la política de privacidad.", "r-terminos");

    // RN-09: máximo 2 reservas apartadas o pendientes por celular
    const activas = reservasActualizadas().filter((r) => r.celular === celular && ["apartada", "pendiente"].includes(r.estado));
    if (activas.length >= MAX_PENDIENTES) {
        return error(`Este celular ya tiene ${MAX_PENDIENTES} reservas sin confirmar. Termina de pagarlas o espera a que el dueño responda.`);
    }

    // RN-03: volver a comprobar que las horas siguen libres justo antes de apartar
    if (seleccion.some((h) => estadoBloque(cancha, fecha, h) !== "libre")) {
        seleccion = [];
        pintarHoras();
        pintarResumen();
        return $("aviso-seleccion").innerHTML = `<p class="aviso aviso-error">Esta hora acaba de ocuparse. Elige otra.</p>`;
    }

    const { total, adelanto, saldo } = calcularMontos();
    const ahora = Date.now();
    const reserva = {
        codigo: nuevoCodigo(),
        localId: local.id,
        canchaId: cancha.id,
        canchaNombre: cancha.nombre,
        fecha,
        desde: seleccion[0],
        hasta: seleccion[seleccion.length - 1] + 1,
        total, adelanto, saldo,
        porcentaje: local.adelanto,
        nombre, celular,
        correo: usuarioActual()?.correo || null,
        terminos: { version: VERSION_TERMINOS, aceptado: new Date().toISOString() },
        estado: "apartada",
        creada: ahora,
        vence: ahora + PLAZO_APARTADO_MIN * 60 * 1000,
    };
    const lista = reservasActualizadas();
    lista.push(reserva);
    guardarReservas(lista);
    location.href = `reserva.html?codigo=${reserva.codigo}`;
});

function pintarTodo() {
    pintarPestanas();
    pintarDias();
    pintarHoras();
    pintarResumen();
}

pintarTodo();
