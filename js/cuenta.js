// Mi cuenta: datos, reservas, favoritos e intereses (RF-11, RF-12, RF-13, RN-28, RF-93)

const $ = (id) => document.getElementById(id);

if (!usuarioActual()) location.replace("ingresar.html?volver=cuenta.html");

function pintarDatos() {
    const u = usuarioActual();
    $("saludo").textContent = `Hola, ${u.nombre.split(" ")[0]}`;
    $("mis-datos").innerHTML = `
        <div class="fila-dato"><span class="texto-suave">Nombre</span><span>${esc(u.nombre)}</span></div>
        <div class="fila-dato"><span class="texto-suave">Correo</span><span>${esc(u.correo)} ${u.correoVerificado ? `<span class="verificado">✔ verificado</span>` : ""}</span></div>
        <div class="fila-dato"><span class="texto-suave">Celular</span><span>${u.celular ? esc(u.celular) : "Sin celular"}</span></div>
        ${u.correoVerificado ? "" : `
            <p class="aviso aviso-alerta">Verifica tu correo: lo necesitarás para que los retos de tu equipo sumen puntos en la temporada.
                <br><button type="button" class="boton boton-chico" id="btn-verificar" style="margin-top:8px">Verificar correo</button>
            </p>`}`;
    // Maqueta: en la versión real se envía un enlace o código al correo (RN-62)
    $("btn-verificar")?.addEventListener("click", () => {
        actualizarUsuario({ correoVerificado: true });
        pintarDatos();
    });
}

function pintarReservas() {
    const u = usuarioActual();
    const mias = reservasActualizadas()
        .filter((r) => r.correo === u.correo || (u.celular && r.celular === u.celular))
        .sort((a, b) => (b.fecha + b.desde).localeCompare(a.fecha + a.desde));
    $("mis-reservas").innerHTML = mias.length
        ? mias.map((r) => `
            <a href="reserva.html?codigo=${r.codigo}" class="fila-dato">
                <span><strong>${esc(buscarLocal(r.localId).nombre)}</strong><br><span class="texto-suave">${fechaTexto(r.fecha)} · ${rangoTexto(r.desde, r.hasta)}</span></span>
                <span class="estado estado-${r.estado}" style="align-self:center">${r.estado}</span>
            </a>`).join("")
        : `<p class="texto-suave">Todavía no tienes reservas. <a href="canchas.html" style="color:var(--verde)">Busca una cancha</a>.</p>`;
}

function pintarFavoritos() {
    const favs = usuarioActual().favoritos.map(buscarLocal).filter(Boolean);
    $("mis-favoritos").innerHTML = favs.length
        ? favs.map((l) => tarjetaLocal(l)).join("")
        : `<p class="texto-suave" style="grid-column:1/-1">Toca ♡ en la ficha de un local para guardarlo aquí.</p>`;
}

// ---------- Intereses ----------
$("in-distrito").innerHTML = DISTRITOS.map((d) => `<option>${d}</option>`).join("");
$("in-deporte").innerHTML = Object.keys(DEPORTES).map((d) => `<option>${d}</option>`).join("");
function llenarCategorias() {
    $("in-categoria").innerHTML = `<option value="">Todas</option>` + DEPORTES[$("in-deporte").value].categorias.map((c) => `<option>${c}</option>`).join("");
}
$("in-deporte").addEventListener("change", llenarCategorias);
llenarCategorias();

function pintarIntereses() {
    const lista = usuarioActual().intereses;
    $("mis-intereses").innerHTML = lista.length
        ? lista.map((i, n) => `
            <span class="interes">${esc(i.deporte)}${i.categoria ? " " + esc(i.categoria).toLowerCase() : ""} en ${esc(i.distrito)}
                <button type="button" data-quitar="${n}" aria-label="Quitar alerta de ${esc(i.deporte)} en ${esc(i.distrito)}">×</button>
            </span>`).join("")
        : `<p class="texto-suave">Aún no tienes alertas.</p>`;
}

$("form-interes").addEventListener("submit", (e) => {
    e.preventDefault();
    const nuevo = { distrito: $("in-distrito").value, deporte: $("in-deporte").value, categoria: $("in-categoria").value };
    const lista = usuarioActual().intereses;
    if (!lista.some((i) => i.distrito === nuevo.distrito && i.deporte === nuevo.deporte && i.categoria === nuevo.categoria)) {
        actualizarUsuario({ intereses: [...lista, nuevo] });
    }
    pintarIntereses();
});

$("mis-intereses").addEventListener("click", (e) => {
    const n = e.target.dataset.quitar;
    if (n === undefined) return;
    actualizarUsuario({ intereses: usuarioActual().intereses.filter((_, i) => i !== Number(n)) });
    pintarIntereses();
});

$("btn-salir").addEventListener("click", () => {
    cerrarSesion();
    location.href = "index.html";
});

if (usuarioActual()) {
    if (new URLSearchParams(location.search).get("nueva")) {
        $("bienvenida").innerHTML = `<p class="aviso aviso-ok">¡Listo! Tu cuenta está creada. Agrega tus alertas abajo para enterarte de los campeonatos.</p>`;
    }
    pintarDatos();
    pintarReservas();
    pintarFavoritos();
    pintarIntereses();
}
