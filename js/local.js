// Ficha del local + calendario + reserva (RF-03, RF-04, RF-05, RF-08, RF-36, RF-73)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// Un local suspendido u oculto por falta de pago no se puede ver ni reservar (RN-14, RN-32)
const pedido = buscarLocal(params.get("id"));
if (pedido && !localVisible(pedido)) {
    document.getElementById("ficha").innerHTML = `<div class="vacio">Este local no está disponible en este momento.<br><br><a class="boton" href="canchas.html">Ver otras canchas</a></div>`;
    throw new Error("Local no disponible");
}
const local = pedido || LOCALES[0];

// Reserva para un reto (RN-21): misma fecha, hora, deporte y formato del reto, antes del plazo (RN-20)
const reto = (() => {
    const id = params.get("reto");
    if (!id) return null;
    const r = retosActualizados().find((x) => x.id === id);
    const u = usuarioActual();
    return r && u && r.creador === u.correo && r.estado === "aceptado" && Date.now() < r.limite && r.distrito === local.distrito ? r : null;
})();
const canchasValidas = reto ? local.canchas.filter((c) => c.deportes[reto.deporte]?.includes(reto.formato)) : local.canchas;

let cancha = canchasValidas.find((c) => c.id === params.get("cancha")) ||
    canchasValidas.find((c) => params.get("deporte") && c.deportes[params.get("deporte")]) || canchasValidas[0] || local.canchas[0];
let fecha = reto ? reto.fecha : params.get("fecha") && params.get("fecha") >= hoyISO() ? params.get("fecha") : hoyISO();
let seleccion = []; // horas elegidas, seguidas o separadas, ej. [9, 21]

// ---------- Datos del local ----------
document.title = `${local.nombre} – FichaBall`;
// Título, descripción y vista previa propios de cada local (RF-74)
const resumenLocal = `${local.nombre} en ${local.distrito}: ${deportesDeLocal(local).join(", ").toLowerCase()} desde ${soles(precioDesde(local))} la hora. Reserva y paga con Yape.`;
document.querySelector('meta[name="description"]').content = resumenLocal;
document.querySelector('meta[property="og:title"]').content = document.title;
document.querySelector('meta[property="og:description"]').content = resumenLocal;
document.querySelector('link[rel="canonical"]').href = `${SITIO}/local.html?id=${local.id}`;
medir("vista_local", { local: local.id });
$("local-foto").innerHTML = fotoLocal(local, "foto-grande");
$("local-nombre").textContent = local.nombre;
$("local-direccion").textContent = `📍 ${local.direccion}`;
$("local-descripcion").textContent = local.descripcion;
$("local-politica").textContent = local.politica;
$("local-servicios").innerHTML = local.servicios.map((s) => `<li>✓ ${esc(s)}</li>`).join("");
$("btn-llegar").href = enlaceComoLlegar(local);
$("btn-whatsapp").href = enlaceWhatsApp(local.whatsapp, `Hola, vi ${local.nombre} en FichaBall y tengo una consulta.`);

const etiquetas = [];
if (local.verificado) etiquetas.push(`<span class="etiqueta" style="background:var(--verde-oscuro)">✔ Local verificado</span>`);
if (local.destacado) etiquetas.push(`<span class="etiqueta etiqueta-destacado">Destacado</span>`);
if (tienePromo(local)) etiquetas.push(`<span class="etiqueta etiqueta-promo">Horas PROMO</span>`);
$("local-etiquetas").innerHTML = etiquetas.join("");

// Galería: las fotos que sube el dueño, en el orden que él eligió (RF-18)
if (local.fotos?.length > 1 && !local.contenidoOculto) {
    $("local-galeria").innerHTML = local.fotos
        .map((src, i) => `<img src="${src}" alt="Foto ${i + 1} de ${esc(local.nombre)}" loading="lazy">`)
        .join("");
}

if (local.videos.length && !local.contenidoOculto) {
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
    $("canchas-pestanas").innerHTML = canchasValidas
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

// ---------- Días (hoy + los días que permite el local, RN-04) ----------
function pintarDias() {
    let html = "";
    for (let i = 0; i <= (local.anticipacionMax ?? ANTICIPACION_MAX_DIAS); i++) {
        const iso = sumarDias(hoyISO(), i);
        if (reto && iso !== reto.fecha) continue; // para un reto solo vale su fecha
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
        const tarifa = precioHora(cancha, h, fecha);
        if (!tarifa) continue;
        // para un reto solo se puede elegir la hora del reto
        const estado = reto && h !== reto.hora ? "pasada" : estadoBloque(cancha, fecha, h);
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

    // se puede elegir cualquier hora libre, seguida o separada (por ejemplo una en la mañana y otra en la noche)
    if (seleccion.includes(h)) {
        seleccion = seleccion.filter((x) => x !== h); // tocarla otra vez la quita
    } else if (seleccion.length >= MAX_HORAS_RESERVA) {
        $("aviso-seleccion").innerHTML = `<p class="aviso aviso-alerta">Puedes reservar máximo ${MAX_HORAS_RESERVA} horas en una reserva. Quita una para elegir otra.</p>`;
    } else {
        seleccion = [...seleccion, h].sort((a, b) => a - b);
    }
    pintarHoras();
    pintarResumen();
});

// ---------- Resumen y monto (RN-12, RF-36) ----------
function calcularMontos() {
    return calcularMontosReserva(local, cancha, fecha, seleccion);
}

function pintarResumen() {
    if (!seleccion.length) {
        $("form-reserva").classList.add("oculto");
        return;
    }
    const { total, adelanto, saldo } = calcularMontos();
    $("resumen").innerHTML = `
        <div><span>${esc(cancha.nombre)} · ${fechaTexto(fecha)}</span><span>${textoHoras({ horas: seleccion })}</span></div>
        ${seleccion.map((h) => { const t = precioHora(cancha, h, fecha); return `<div class="texto-suave"><span>${horaTexto(h)}${t.promo ? " (promo)" : ""}</span><span>${soles(t.precio)}</span></div>`; }).join("")}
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

    // sin horas elegidas no se puede apartar nada (el formulario ya está oculto, esto lo asegura por dentro)
    if (!seleccion.length) return error("Elige al menos una hora libre para apartar.");

    // Permisos (02, sección 3): el dueño y su encargado no reservan; usan "Bloquear hora" en su panel
    if (esPersonalDeLocal(usuarioActual())) return error("Tu cuenta es de un local: para apartar una hora a mano usa «Bloquear» en tu agenda del panel.");

    const nombre = $("r-nombre").value.trim();
    const celular = normalizarCelular($("r-celular").value);
    if (nombre.length < 3) return error("Escribe tu nombre para que el local sepa quién reservó.", "r-nombre");
    if (!celular) return error("Escribe un celular de 9 dígitos que empiece con 9, por ejemplo 941 336 811.", "r-celular");
    if (!$("r-terminos").checked) return error("Marca la casilla para aceptar los términos y la política de privacidad.", "r-terminos");

    const res = apartarReserva({ local, cancha, fecha, horas: seleccion, nombre, celular, reto });
    if (!res.ok) {
        if (res.motivo === "celular_bloqueado") return error("Este celular no puede reservar en este local. Si crees que es un error, escríbele al local por WhatsApp.", "r-celular");
        if (res.motivo === "limite_pendientes") return error(`Este celular ya tiene ${MAX_PENDIENTES} reservas sin confirmar. Termina de pagarlas o espera a que el dueño responda.`);
        if (res.motivo === "hora_ocupada") {
            seleccion = [];
            pintarHoras();
            pintarResumen();
            return $("aviso-seleccion").innerHTML = `<p class="aviso aviso-error">Esta hora acaba de ocuparse. Elige otra.</p>`;
        }
        return error("Elige al menos una hora libre para apartar.");
    }
    location.href = `reserva.html?codigo=${res.reserva.codigo}`;
});

if (reto) {
    $("reservar").insertAdjacentHTML("afterbegin", `<p class="aviso aviso-alerta" style="margin-top:0">🤝 Reservando para tu reto contra <strong>${esc(reto.rivalNombre)}</strong>: ${fechaTexto(reto.fecha)} a las ${horaTexto(reto.hora)}. Sube tu captura antes de las ${new Date(reto.limite).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" })}.</p>`);
} else if (params.get("reto")) {
    $("reservar").insertAdjacentHTML("afterbegin", `<p class="aviso aviso-error" style="margin-top:0">Este reto ya no se puede reservar aquí (venció el plazo, cambió de estado o es de otro distrito). Revisa <a href="equipos.html#mis-retos" style="text-decoration:underline">Mis retos</a>.</p>`);
}

function pintarTodo() {
    pintarPestanas();
    pintarDias();
    pintarHoras();
    pintarResumen();
}

pintarTodo();
