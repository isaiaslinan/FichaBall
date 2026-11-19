// Cartelera de retos (RF-40, RF-41, RF-42, RN-24, RN-27, RN-65)

const $ = (id) => document.getElementById(id);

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

function tarjetaReto(r) {
    const fecha = sumarDias(hoyISO(), r.diasDesdeHoy);
    const icono = { "Fútbol": "⚽", "Vóley": "🏐", "Básquet": "🏀" }[r.deporte];
    return `
        <article class="reto">
            <div class="tarjeta-etiquetas">
                <span class="etiqueta">${icono} ${esc(r.deporte)} ${esc(r.formato)}</span>
                <span class="etiqueta">${esc(r.categoria)}</span>
                <span class="etiqueta">${esc(r.nivel)}</span>
            </div>
            <h3>${esc(r.equipo)}</h3>
            <div class="reto-datos">
                <span>📅 <strong>${fechaTexto(fecha)}</strong></span>
                <span>⏰ <strong>${horaTexto(r.hora)}</strong></span>
                <span>📍 <strong>${esc(r.distrito)}</strong></span>
                <span>🏟️ Paga: <strong>${esc(r.pagaCancha)}</strong></span>
                ${r.minMujeres ? `<span>👩 Mín. <strong>${r.minMujeres} mujeres</strong></span>` : ""}
            </div>
            ${r.comentario ? `<p class="texto-suave" style="font-size:.92rem">“${esc(r.comentario)}”</p>` : ""}
            <div class="reto-pie">
                <span class="reto-apuesta">${r.apuesta ? `Punta ${soles(r.apuesta)} c/u` : "Sin apuesta"}</span>
                <button type="button" class="boton boton-chico" data-aceptar="${r.id}">Aceptar reto</button>
            </div>
        </article>`;
}

function mostrar() {
    const f = {
        distrito: $("f-distrito").value,
        deporte: $("f-deporte").value,
        categoria: $("f-categoria").value,
        formato: $("f-formato").value,
        apuesta: $("f-apuesta").value === "" ? null : Number($("f-apuesta").value),
    };
    const lista = RETOS.filter((r) =>
        (!f.distrito || r.distrito === f.distrito) &&
        (!f.deporte || r.deporte === f.deporte) &&
        (!f.categoria || r.categoria === f.categoria) &&
        (!f.formato || r.formato === f.formato) &&
        (f.apuesta === null || r.apuesta <= f.apuesta)
    ).sort((a, b) => a.diasDesdeHoy - b.diasDesdeHoy || a.hora - b.hora);

    $("contador-resultados").textContent = `${lista.length} ${lista.length === 1 ? "reto abierto" : "retos abiertos"}`;
    $("resultados").innerHTML = lista.length
        ? lista.map(tarjetaReto).join("")
        : `<div class="vacio" style="grid-column:1/-1">No hay retos con esos filtros. ¡Publica el tuyo!</div>`;
}

// Publicar y aceptar exigen cuenta (RN-18)
let botonQueAbrio = null;
const abrirModal = (boton) => {
    botonQueAbrio = boton;
    $("modal-cuenta").classList.remove("oculto");
    $("modal-cuenta").querySelector(".boton").focus();
};
const cerrarModal = () => {
    $("modal-cuenta").classList.add("oculto");
    botonQueAbrio?.focus();
};
$("btn-publicar").addEventListener("click", (e) => abrirModal(e.currentTarget));
$("resultados").addEventListener("click", (e) => { if (e.target.dataset.aceptar) abrirModal(e.target); });
$("cerrar-modal").addEventListener("click", cerrarModal);
$("modal-cuenta").addEventListener("click", (e) => { if (e.target.id === "modal-cuenta") cerrarModal(); });
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal-cuenta").classList.contains("oculto")) cerrarModal();
});

$("filtros").addEventListener("change", (e) => {
    if (e.target.id === "f-deporte") llenarSegunDeporte();
    mostrar();
});

llenarSegunDeporte();
mostrar();
