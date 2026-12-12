// Página de inicio: canchas destacadas y próximos eventos.

document.getElementById("buscador-fecha").value = hoyISO();
document.getElementById("buscador-fecha").min = hoyISO();
document.getElementById("buscador-fecha").max = sumarDias(hoyISO(), ANTICIPACION_MAX_DIAS);

// Primero los locales destacados y verificados, luego los más reservados.
const destacadas = [...LOCALES]
    .sort((a, b) => (b.destacado - a.destacado) || (b.verificado - a.verificado) || (b.reservasMes - a.reservasMes))
    .slice(0, 3);

document.getElementById("destacadas").innerHTML = destacadas
    .map((l) => tarjetaLocal(l, { libres: l.canchas.flatMap((c) => horasLibres(c, hoyISO())).filter((h, i, a) => a.indexOf(h) === i).sort((a, b) => a - b) }))
    .join("");

// Junto a cada distrito, cuántos locales hay
// y cada distrito lleva a las canchas de ese lugar
document.querySelectorAll(".distritos li").forEach((li) => {
    const nombre = li.textContent.trim();
    const n = LOCALES.filter((l) => l.distrito === nombre).length;
    li.innerHTML = `<a href="canchas.html?distrito=${encodeURIComponent(nombre)}"><span>${nombre}</span><small>${n} ${n === 1 ? "local" : "locales"}</small></a>`;
});

document.getElementById("proximos-eventos").innerHTML = [...EVENTOS]
    .sort((a, b) => a.diasDesdeHoy - b.diasDesdeHoy)
    .slice(0, 2)
    .map(tarjetaEvento)
    .join("");

// Barra de búsqueda y botones de deporte de la portada (el texto se envía con el buscador)
activarBusquedaRapida(() => {});
