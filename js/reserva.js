// Pago Yape y estado de la reserva (RF-06, RF-07, RF-34, RF-68, RF-73, RN-05, RN-06, RN-41)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const MAX_MB_CAPTURA = 5;
let reloj = null;

function actualizar(reserva, cambios) {
    const lista = reservasActualizadas();
    const r = lista.find((x) => x.codigo === reserva.codigo);
    Object.assign(r, cambios);
    guardarReservas(lista);
    pintar();
}

// Huella simple de la imagen para detectar capturas repetidas (RN-41)
async function huellaArchivo(archivo) {
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619) >>> 0;
    return `${bytes.length}-${h}`;
}

// QR de ejemplo (en la versión real es la imagen del QR que sube el dueño, RF-20)
function qrFalso(texto) {
    let semilla = 0;
    for (const c of texto) semilla = (semilla * 31 + c.charCodeAt(0)) >>> 0;
    let celdas = "";
    for (let i = 0; i < 64; i++) {
        semilla = (semilla * 1103515245 + 12345) >>> 0;
        const esquina = [0, 1, 8, 9, 6, 7, 14, 15, 48, 49, 56, 57].includes(i);
        celdas += `<i class="${esquina || semilla % 3 ? "" : "v"}"></i>`;
    }
    return `<div class="qr" aria-label="Código QR de Yape">${celdas}</div>`;
}

function detalle(r, local) {
    return `
        <div class="resumen">
            <div><span class="texto-suave">Local</span><span>${esc(local.nombre)}</span></div>
            <div><span class="texto-suave">Cancha</span><span>${esc(r.canchaNombre)}</span></div>
            <div><span class="texto-suave">Día</span><span>${fechaTexto(r.fecha)} (${r.fecha.split("-").reverse().join("/")})</span></div>
            <div><span class="texto-suave">Hora</span><span>${rangoTexto(r.desde, r.hasta)}</span></div>
            <div><span class="texto-suave">A nombre de</span><span>${esc(r.nombre)}</span></div>
            <div class="total"><span>Total</span><span>${soles(r.total)}</span></div>
            <div><span class="texto-suave">${r.estado === "apartada" ? "A pagar por Yape" : "Pagado por Yape"}</span><span>${soles(r.adelanto)}</span></div>
            ${r.saldo > 0 ? `<div><strong>Saldo a pagar en el local</strong><strong>${soles(r.saldo)}</strong></div>` : ""}
        </div>`;
}

function mensajeCompartir(r, local) {
    return `⚽ ¡Ya tenemos cancha!\n${local.nombre} – ${r.canchaNombre}\n📅 ${fechaTexto(r.fecha)} ${r.fecha.split("-").reverse().join("/")}\n⏰ ${rangoTexto(r.desde, r.hasta)}\n📍 ${local.direccion}\n${enlaceComoLlegar(local)}`;
}

// ---------- Sin código: buscar una reserva ----------
function pintarBuscador() {
    const mias = reservasActualizadas().slice().reverse();
    $("contenido").innerHTML = `
        <h1 class="pagina-titulo">Ver mi reserva</h1>
        <p class="pagina-sub">Escribe el código que recibiste al reservar.</p>
        <form class="caja formulario" id="form-codigo">
            <label class="campo">Código de reserva
                <input type="text" id="codigo" name="codigo" autocomplete="off" spellcheck="false" placeholder="Ej. FB-7K2QM…" required style="text-transform:uppercase">
            </label>
            <div id="error-codigo" aria-live="polite"></div>
            <button class="boton boton-ancho">Buscar</button>
        </form>
        ${mias.length ? `
            <div class="caja">
                <h2>Reservas hechas en este celular</h2>
                ${mias.map((r) => `
                    <a href="reserva.html?codigo=${r.codigo}" class="resumen" style="padding:8px 0;border-bottom:1px solid var(--borde)">
                        <div><strong class="codigo" style="font-size:1rem">${r.codigo}</strong><span class="estado estado-${r.estado}">${r.estado}</span></div>
                        <div class="texto-suave"><span>${esc(buscarLocal(r.localId).nombre)} · ${fechaTexto(r.fecha)}</span><span>${horaTexto(r.desde)}</span></div>
                    </a>`).join("")}
            </div>` : ""}`;
    $("form-codigo").addEventListener("submit", (e) => {
        e.preventDefault();
        const codigo = $("codigo").value.trim().toUpperCase();
        if (buscarReserva(codigo)) location.href = `reserva.html?codigo=${codigo}`;
        else $("error-codigo").innerHTML = `<p class="aviso aviso-error">No encontramos una reserva con ese código.</p>`;
    });
}

// ---------- Apartada: pagar con Yape y subir captura ----------
function pintarApartada(r, local) {
    $("contenido").innerHTML = `
        <span class="estado estado-apartada">Apartada</span>
        <h1 class="pagina-titulo" style="margin-top:10px">Paga con Yape</h1>
        <p class="pagina-sub">Tu hora está guardada. Paga y sube tu captura antes de que termine el tiempo.</p>

        <div class="caja">
            <p class="texto-suave" style="text-align:center">Tiempo para pagar</p>
            <div class="contador" id="contador">--:--</div>
        </div>

        <div class="caja">
            <p class="texto-suave">Monto a yapear</p>
            <p class="monto-pagar">${soles(r.adelanto)}</p>
            ${r.saldo > 0 ? `<p class="texto-suave">Adelanto del ${r.porcentaje} %. Pagas ${soles(r.saldo)} en el local el día del partido.</p>` : ""}
            <div class="yape" style="margin-top:14px">
                ${qrFalso(local.yape)}
                <div>
                    <p class="texto-suave">Yape del local</p>
                    <p class="yape-numero">${esc(local.yape)}</p>
                    <p class="texto-suave">A nombre de ${esc(local.yapeTitular)}</p>
                </div>
            </div>
        </div>

        <form class="caja formulario" id="form-pago" novalidate>
            <h2>Sube tu comprobante</h2>
            <label class="campo">Captura del Yape (imagen, máx. ${MAX_MB_CAPTURA} MB)
                <input type="file" id="captura" accept="image/jpeg,image/png,image/webp">
            </label>
            <img id="vista" class="vista-previa oculto" alt="Vista previa de la captura">
            <label class="campo">Número de operación de Yape
                <input type="text" id="operacion" name="operacion" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="Ej. 01234567…" maxlength="12">
            </label>
            <div id="error-pago" aria-live="polite"></div>
            <button class="boton boton-ancho">Enviar comprobante</button>
            <button type="button" class="boton boton-borde boton-ancho" id="cancelar">Cancelar reserva</button>
        </form>

        <div class="caja">${detalle(r, local)}<p class="texto-suave" style="margin-top:8px">Código: <span class="codigo" style="font-size:1rem">${r.codigo}</span></p></div>`;

    // Contador con el plazo de 15 minutos (en la versión real usa la hora del servidor)
    const tic = () => {
        const resta = r.vence - Date.now();
        if (resta <= 0) {
            clearInterval(reloj);
            return pintar();
        }
        const m = Math.floor(resta / 60000);
        const s = Math.floor((resta % 60000) / 1000);
        $("contador").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        $("contador").classList.toggle("urgente", resta < 3 * 60000);
    };
    tic();
    reloj = setInterval(tic, 1000);

    $("captura").addEventListener("change", () => {
        const f = $("captura").files[0];
        if (f && f.type.startsWith("image/")) {
            $("vista").src = URL.createObjectURL(f);
            $("vista").classList.remove("oculto");
        }
    });

    $("cancelar").addEventListener("click", () => {
        if (confirm("¿Seguro que quieres cancelar? La hora quedará libre para otra persona.")) actualizar(r, { estado: "cancelada" });
    });

    $("form-pago").addEventListener("submit", async (e) => {
        e.preventDefault();
        const error = (msg, campo) => {
            $("error-pago").innerHTML = `<p class="aviso aviso-error">${msg}</p>`;
            $(campo).focus();
        };
        const archivo = $("captura").files[0];
        const operacion = $("operacion").value.replace(/\D/g, "");

        if (Date.now() > r.vence) return pintar();
        if (!archivo) return error("Sube la captura de tu pago con el botón de arriba.", "captura");
        if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) return error("La captura debe ser una imagen JPG, PNG o WEBP. Elige otro archivo.", "captura");
        if (archivo.size > MAX_MB_CAPTURA * 1024 * 1024) return error(`La imagen pesa más de ${MAX_MB_CAPTURA} MB. Recórtala o toma otra captura.`, "captura");
        if (operacion.length < 6) return error("Escribe el número de operación: aparece en tu comprobante de Yape.", "operacion");

        // RN-41: si el número de operación o la imagen ya se usaron, se marca como sospechosa (no se bloquea)
        const huella = await huellaArchivo(archivo);
        const otras = reservasActualizadas().filter((x) => x.codigo !== r.codigo);
        const sospechosa = otras.some((x) => x.operacion === operacion || x.huella === huella);

        actualizar(r, { estado: "pendiente", operacion, huella, sospechosa, enviada: Date.now() });
    });
}

// ---------- Pendiente, confirmada y finales ----------
function pintarEstado(r, local) {
    const textos = {
        pendiente: ["Esperando confirmación", "Recibimos tu comprobante. El dueño del local está revisando su Yape para confirmar tu reserva."],
        confirmada: ["¡Reserva confirmada!", "Tu cancha está lista. Llega unos minutos antes."],
        rechazada: ["Reserva rechazada", "El dueño no encontró tu pago. Si crees que es un error, escríbele por WhatsApp."],
        expirada: ["Reserva vencida", "Pasaron los 15 minutos sin subir el comprobante y la hora se liberó."],
        cancelada: ["Reserva cancelada", "Cancelaste esta reserva y la hora quedó libre."],
    }[r.estado];

    const activa = ["pendiente", "confirmada"].includes(r.estado);
    $("contenido").innerHTML = `
        <span class="estado estado-${r.estado}">${r.estado}</span>
        <h1 class="pagina-titulo" style="margin-top:10px">${textos[0]}</h1>
        <p class="pagina-sub">${textos[1]}</p>

        <div class="caja" style="text-align:center">
            <p class="texto-suave">Tu código de reserva</p>
            <p class="codigo">${r.codigo}</p>
            <p class="texto-suave" style="font-size:.85rem">Guárdalo para volver a ver esta página.</p>
        </div>

        <div class="caja">${detalle(r, local)}</div>

        <div class="acciones">
            ${activa ? `<a class="boton" target="_blank" rel="noopener" href="${enlaceWhatsApp("", mensajeCompartir(r, local))}">📲 Compartir con mi equipo</a>` : ""}
            ${activa ? `<a class="boton boton-borde" target="_blank" rel="noopener" href="${enlaceComoLlegar(local)}">🧭 Cómo llegar</a>` : ""}
            <a class="boton boton-borde" target="_blank" rel="noopener" href="${enlaceWhatsApp(local.whatsapp, `Hola, tengo la reserva ${r.codigo} en Fuchiball.`)}">💬 WhatsApp del local</a>
            ${!activa ? `<a class="boton" href="local.html?id=${local.id}">Reservar otra hora</a>` : ""}
        </div>

        ${r.estado === "pendiente" ? `
            <div class="caja">
                <p class="aviso aviso-info" style="margin-top:0">🧪 <strong>Solo para probar la maqueta:</strong> todavía no existe el panel del dueño, así que puedes simular su respuesta.</p>
                <div class="acciones" style="margin-bottom:0">
                    <button class="boton boton-chico" id="sim-confirmar">El dueño confirma</button>
                    <button class="boton boton-chico boton-borde" id="sim-rechazar">El dueño rechaza</button>
                </div>
            </div>` : ""}`;

    $("sim-confirmar")?.addEventListener("click", () => actualizar(r, { estado: "confirmada" }));
    $("sim-rechazar")?.addEventListener("click", () => actualizar(r, { estado: "rechazada" }));
}

function pintar() {
    clearInterval(reloj);
    const codigo = params.get("codigo");
    if (!codigo) return pintarBuscador();
    const r = buscarReserva(codigo);
    if (!r) {
        $("contenido").innerHTML = `<div class="vacio">No encontramos la reserva <strong>${esc(codigo)}</strong>.<br><br><a class="boton" href="reserva.html">Buscar otra</a></div>`;
        return;
    }
    const local = buscarLocal(r.localId);
    if (r.estado === "apartada") pintarApartada(r, local);
    else pintarEstado(r, local);
}

pintar();
