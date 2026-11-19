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
document.querySelectorAll(".distritos li").forEach((li) => {
    const n = LOCALES.filter((l) => l.distrito === li.textContent.trim()).length;
    li.insertAdjacentHTML("beforeend", `<small>${n} ${n === 1 ? "local" : "locales"}</small>`);
});

document.getElementById("proximos-eventos").innerHTML = [...EVENTOS]
    .sort((a, b) => a.diasDesdeHoy - b.diasDesdeHoy)
    .slice(0, 2)
    .map(tarjetaEvento)
    .join("");
