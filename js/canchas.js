// Resultados de canchas con filtros (RF-01, RF-02, RF-30, RF-31, RF-32, RF-59)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------- Llenar las opciones de los filtros ----------
DISTRITOS.forEach((d) => $("f-distrito").add(new Option(d, d)));
Object.keys(DEPORTES).forEach((d) => $("f-deporte").add(new Option(d, d)));
SUPERFICIES.forEach((s) => $("f-superficie").add(new Option(s, s)));
for (let h = 6; h < 24; h++) $("f-hora").add(new Option(horaTexto(h), h));
$("f-servicios").innerHTML = SERVICIOS.map(
    (s) => `<label class="check"><input type="checkbox" value="${s}"> ${s}</label>`
).join("");

function llenarFormatos() {
    const dep = $("f-deporte").value;
    const actual = $("f-formato").value;
    const formatos = dep ? DEPORTES[dep].formatos : [...new Set(Object.values(DEPORTES).flatMap((d) => d.formatos))];
    $("f-formato").innerHTML = `<option value="">Todos</option>` + formatos.map((f) => `<option>${f}</option>`).join("");
    if (formatos.includes(actual)) $("f-formato").value = actual;
}

$("f-fecha").min = hoyISO();
$("f-fecha").max = sumarDias(hoyISO(), ANTICIPACION_MAX_DIAS);

// ---------- Valores que llegan desde la portada ----------
$("f-distrito").value = params.get("distrito") || "";
$("f-deporte").value = params.get("deporte") || "";
$("f-fecha").value = params.get("fecha") || hoyISO();
$("f-hora").value = params.get("hora") || "";
llenarFormatos();
$("f-formato").value = params.get("formato") || "";
$("f-precio").value = params.get("precio") || "";
$("f-superficie").value = params.get("superficie") || "";
$("f-techada").value = params.get("techada") || "";
$("f-luz").checked = params.get("luz") === "1";
$("f-promo").checked = params.get("promo") === "1";
$("f-orden").value = params.get("orden") || "recomendado";
const serviciosURL = (params.get("servicios") || "").split(",");
document.querySelectorAll("#f-servicios input").forEach((i) => (i.checked = serviciosURL.includes(i.value)));
if ([...document.querySelectorAll("#filtros details select, #filtros details input")].some((el) => el.value && (el.type !== "checkbox" || el.checked))) {
    document.querySelector(".filtros-extra").open = true;
}

// ---------- Título y descripción propios para Google y WhatsApp (RF-74) ----------
// Ej. canchas.html?deporte=Fútbol&distrito=Supe → "Canchas de fútbol en Supe"
function actualizarTitulo() {
    const dep = $("f-deporte").value;
    const dis = $("f-distrito").value;
    const titulo = `Canchas${dep ? ` de ${dep.toLowerCase()}` : ""}${dis ? ` en ${dis}` : ""}`;
    const descripcion = `${titulo === "Canchas" ? "Canchas de fútbol, vóley y básquet en la provincia de Barranca" : titulo}: precios por hora, horas libres hoy y reserva con Yape en FichaBall.`;
    $("titulo-canchas").textContent = titulo;
    document.title = `${titulo} – FichaBall`;
    document.querySelector('meta[name="description"]').content = descripcion;
    document.querySelector('meta[property="og:title"]').content = `${titulo} – FichaBall`;
    document.querySelector('meta[property="og:description"]').content = descripcion;
    const url = new URL(`${SITIO}/canchas.html`);
    if (dep) url.searchParams.set("deporte", dep);
    if (dis) url.searchParams.set("distrito", dis);
    document.querySelector('link[rel="canonical"]').href = url.href;
}
actualizarTitulo();
$("filtros").addEventListener("change", actualizarTitulo);

// Atajos "Libre ahora" y "Hoy en la noche" (RF-31)
let ventana = null; // rango de horas a buscar { desde, hasta }
const atajo = params.get("atajo");
if (atajo === "ahora") {
    const h = new Date().getHours() + 1;
    ventana = { desde: h, hasta: h + 2 };
    $("f-fecha").value = hoyISO();
    $("aviso-atajo").innerHTML = `<p class="aviso aviso-info">⚡ Mostrando canchas con horas libres hoy entre ${rangoTexto(h, Math.min(h + 2, 24))}.</p>`;
} else if (atajo === "noche") {
    ventana = { desde: 18, hasta: 24 };
    $("f-fecha").value = hoyISO();
    $("aviso-atajo").innerHTML = `<p class="aviso aviso-info">🌙 Mostrando canchas con horas libres hoy desde las 6:00 p. m.</p>`;
}

// ---------- Filtrar ----------
function canchaCumple(c, f) {
    if (f.deporte && !c.deportes[f.deporte]) return false;
    if (f.formato) {
        const formatos = f.deporte ? c.deportes[f.deporte] : Object.values(c.deportes).flat();
        if (!formatos.includes(f.formato)) return false;
    }
    if (f.superficie && c.superficie !== f.superficie) return false;
    if (f.techada === "si" && !c.techada) return false;
    if (f.techada === "no" && c.techada) return false;
    if (f.luz && !c.luz) return false;
    if (f.promo && !c.tarifas.some((t) => t.promo)) return false;
    if (f.precio && !c.tarifas.some((t) => t.precio <= f.precio)) return false;
    return true;
}

function leerFiltros() {
    return {
        distrito: $("f-distrito").value,
        deporte: $("f-deporte").value,
        fecha: $("f-fecha").value || hoyISO(),
        hora: $("f-hora").value === "" ? null : Number($("f-hora").value),
        formato: $("f-formato").value,
        precio: Number($("f-precio").value) || 0,
        superficie: $("f-superficie").value,
        techada: $("f-techada").value,
        luz: $("f-luz").checked,
        promo: $("f-promo").checked,
        servicios: [...document.querySelectorAll("#f-servicios input:checked")].map((i) => i.value),
        texto: $("q-buscar").value.trim(),
    };
}

function mostrar() {
    const f = leerFiltros();
    const resultados = [];

    LOCALES.forEach((local) => {
        if (f.distrito && local.distrito !== f.distrito) return;
        if (!f.servicios.every((s) => local.servicios.includes(s))) return;
        if (!coincideBusqueda(f.texto, local.nombre, local.distrito, local.direccion, local.descripcion, local.servicios,
            local.canchas.map((c) => [c.nombre, c.superficie, Object.keys(c.deportes)]))) return;

        const canchas = local.canchas.filter((c) => canchaCumple(c, f));
        if (!canchas.length) return;

        // Horas libres de las canchas que cumplen, dentro de la hora o ventana elegida
        const desde = f.hora !== null ? f.hora : ventana ? ventana.desde : 0;
        const hasta = f.hora !== null ? f.hora + 1 : ventana ? ventana.hasta : 24;
        let libres = canchas.flatMap((c) =>
            horasLibres(c, f.fecha, desde, hasta).filter((h) => {
                const t = precioHora(c, h, f.fecha);
                return (!f.precio || t.precio <= f.precio) && (!f.promo || t.promo);
            })
        );
        libres = [...new Set(libres)].sort((a, b) => a - b);

        if ((f.hora !== null || ventana) && !libres.length) return;

        resultados.push({ local, libres });
    });

    const orden = $("f-orden").value;
    // RN-35: entre varios locales Pro destacados, el orden rota en cada búsqueda
    const turno = new Map(resultados.map((r) => [r.local.id, Math.random()]));
    resultados.sort((a, b) => {
        if (orden === "precio") return precioDesde(a.local, f.deporte) - precioDesde(b.local, f.deporte);
        if (orden === "reservas") return b.local.reservasMes - a.local.reservasMes;
        if (orden === "cerca" && miUbicacion) return distanciaKm(a.local) - distanciaKm(b.local);
        // Recomendados: locales Pro destacados primero (RN-35), luego verificados y más reservados
        return (b.local.destacado - a.local.destacado) || (a.local.destacado && b.local.destacado ? turno.get(a.local.id) - turno.get(b.local.id) : 0) ||
            (b.local.verificado - a.local.verificado) || (b.local.reservasMes - a.local.reservasMes);
    });

    // La dirección guarda los filtros, así se puede compartir o recargar la búsqueda
    const url = new URLSearchParams();
    ["distrito", "deporte", "formato", "superficie", "techada"].forEach((k) => f[k] && url.set(k, f[k]));
    if (f.fecha !== hoyISO()) url.set("fecha", f.fecha);
    if (f.hora !== null) url.set("hora", f.hora);
    if (f.precio) url.set("precio", f.precio);
    if (f.luz) url.set("luz", "1");
    if (f.promo) url.set("promo", "1");
    if (f.servicios.length) url.set("servicios", f.servicios.join(","));
    if (f.texto) url.set("q", f.texto);
    if (ventana) url.set("atajo", atajo);
    if ($("f-orden").value !== "recomendado") url.set("orden", $("f-orden").value);
    history.replaceState(null, "", url.toString() ? `?${url}` : location.pathname);

    medir("busqueda", { distrito: f.distrito, deporte: f.deporte, resultados: resultados.length });
    $("contador-resultados").textContent = `${resultados.length} ${resultados.length === 1 ? "local" : "locales"} · ${fechaTexto(f.fecha)}`;
    $("resultados").innerHTML = resultados.length
        ? resultados.map((r) => tarjetaLocal(r.local, { deporte: f.deporte, fecha: f.fecha, libres: r.libres })).join("")
        : `<div class="vacio" style="grid-column:1/-1">😕 No encontramos canchas con esos filtros.<br>Prueba con otra hora, fecha o distrito.</div>`;
}

// Al cambiar cualquier filtro se actualiza al instante
$("filtros").addEventListener("change", (e) => {
    if (e.target.id === "f-deporte") llenarFormatos();
    if (["f-hora", "f-fecha"].includes(e.target.id)) {
        ventana = null;
        $("aviso-atajo").innerHTML = "";
    }
    mostrar();
});
$("filtros").addEventListener("submit", (e) => e.preventDefault());
$("q-buscar").value = params.get("q") || "";
activarBusquedaRapida(mostrar);

// ---------- Ordenar por cercanía (RF-32): pide la ubicación una sola vez ----------
let miUbicacion = null;

function distanciaKm(local) {
    const rad = (g) => (g * Math.PI) / 180;
    const dLat = rad(local.lat - miUbicacion.lat);
    const dLng = rad(local.lng - miUbicacion.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(miUbicacion.lat)) * Math.cos(rad(local.lat)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

$("f-orden").addEventListener("change", () => {
    if ($("f-orden").value !== "cerca" || miUbicacion) return mostrar();
    if (!navigator.geolocation) {
        $("aviso-atajo").innerHTML = `<p class="aviso aviso-alerta">Tu navegador no permite saber tu ubicación. Elige un distrito para ver las canchas cercanas.</p>`;
        return mostrar();
    }
    $("aviso-atajo").innerHTML = `<p class="aviso aviso-info">📍 Buscando tu ubicación…</p>`;
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            miUbicacion = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            $("aviso-atajo").innerHTML = "";
            mostrar();
        },
        () => {
            $("aviso-atajo").innerHTML = `<p class="aviso aviso-alerta">No pudimos saber tu ubicación. Permite el acceso en tu navegador o elige un distrito.</p>`;
            mostrar();
        },
        { timeout: 8000 }
    );
});

mostrar();
