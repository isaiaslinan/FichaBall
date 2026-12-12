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

// ---------- Guerrero en 3D ----------
// Se inclina hacia el mouse (o el dedo en el celular) y al soltar vuelve a su sitio con un pequeño rebote.
// Si nadie lo toca, cada pocos segundos hace solo un giro en 3D y regresa.
(() => {
    const portada = document.querySelector(".portada");
    if (!portada || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const poner = (rx, ry, mx, my, esc) => {
        portada.style.setProperty("--rx", rx + "deg");
        portada.style.setProperty("--ry", ry + "deg");
        portada.style.setProperty("--mx", mx + "px");
        portada.style.setProperty("--my", my + "px");
        portada.style.setProperty("--esc", esc);
    };
    const volver = () => { portada.classList.remove("guerrero-sigue"); poner(0, 0, 0, 0, 1); };
    let ultimoMovimiento = 0;

    portada.addEventListener("pointermove", (e) => {
        const r = portada.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - .5;   // -0.5 … 0.5
        const dy = (e.clientY - r.top) / r.height - .5;
        portada.classList.add("guerrero-sigue");
        poner(-dy * 14, dx * 26, dx * 14, dy * 10, 1.04);
        ultimoMovimiento = Date.now();
    });
    portada.addEventListener("pointerleave", volver);
    portada.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") volver(); });
    portada.addEventListener("pointercancel", volver);

    // giro automático: se va hacia un lado, luego al otro y regresa a su lugar
    const pasos = [[-6, 22, 10, -6, 1.06], [4, -18, -8, 0, 1.03], [0, 0, 0, 0, 1]];
    const girar = () => {
        if (document.hidden || Date.now() - ultimoMovimiento < 4000) return;
        portada.classList.remove("guerrero-sigue");
        pasos.forEach((p, i) => setTimeout(() => { if (Date.now() - ultimoMovimiento > 4000) poner(...p); }, i * 900));
    };
    setTimeout(girar, 1200);
    setInterval(girar, 7000);
})();
