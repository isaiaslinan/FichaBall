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

// QR del local: SOLO el que subió el dueño (RF-20). Si no subió ninguno no se dibuja uno de adorno:
// un cliente intentaría escanearlo y no funcionaría. En ese caso se paga al número.
function qrLocal(local) {
    return local.qr ? `<img class="qr qr-imagen" src="${local.qr}" alt="Código QR de Yape de ${esc(local.nombre)}">` : "";
}

// Copia un texto al portapapeles (con plan B para los navegadores que no lo permiten)
async function copiarTexto(texto) {
    try { await navigator.clipboard.writeText(texto); return true; } catch { /* plan B */ }
    try {
        const t = document.createElement("textarea");
        t.value = texto; t.style.position = "fixed"; t.style.opacity = "0";
        document.body.append(t); t.select();
        const ok = document.execCommand("copy");
        t.remove();
        return ok;
    } catch { return false; }
}

// Envía el comprobante al WhatsApp del local. En el celular abre la hoja de compartir CON la imagen adjunta;
// donde no se puede, abre WhatsApp con el mensaje listo. (Que llegue solo, sin tocar nada, requiere el backend.)
async function enviarComprobanteWhatsApp(r, local) {
    const texto = `Hola ${local.nombre}, soy ${r.nombre}. Ya pagué ${soles(r.adelanto)} por Yape por mi reserva ${r.codigo} (${fechaTexto(r.fecha)}, ${textoHoras(r)}, ${r.canchaNombre}). N.º de operación: ${r.operacion || "—"}. Te envío mi comprobante.`;
    try {
        if (r.captura && navigator.canShare) {
            const blob = await (await fetch(r.captura)).blob();
            const archivo = new File([blob], `comprobante-${r.codigo}.jpg`, { type: blob.type || "image/jpeg" });
            if (navigator.canShare({ files: [archivo] })) {
                await navigator.share({ files: [archivo], text: texto });
                return;
            }
        }
    } catch (e) {
        if (e?.name === "AbortError") return; // la persona cerró la hoja de compartir
    }
    window.open(enlaceWhatsApp(local.whatsapp, texto), "_blank", "noopener");
}

function detalle(r, local) {
    return `
        <div class="resumen">
            <div><span class="texto-suave">Local</span><span>${esc(local.nombre)}</span></div>
            <div><span class="texto-suave">Cancha</span><span>${esc(r.canchaNombre)}</span></div>
            <div><span class="texto-suave">Día</span><span>${fechaTexto(r.fecha)} (${r.fecha.split("-").reverse().join("/")})</span></div>
            <div><span class="texto-suave">Hora</span><span>${textoHoras(r)}</span></div>
            <div><span class="texto-suave">A nombre de</span><span>${esc(r.nombre)}</span></div>
            <div class="total"><span>Total</span><span>${soles(r.total)}</span></div>
            <div><span class="texto-suave">${r.estado === "apartada" ? "A pagar por Yape" : "Pagado por Yape"}</span><span>${soles(r.adelanto)}</span></div>
            ${r.saldo > 0 ? `<div><strong>Saldo a pagar en el local</strong><strong>${soles(r.saldo)}</strong></div>` : ""}
        </div>`;
}

function mensajeCompartir(r, local) {
    return `⚽ ¡Ya tenemos cancha!\n${local.nombre} – ${r.canchaNombre}\n📅 ${fechaTexto(r.fecha)} ${r.fecha.split("-").reverse().join("/")}\n⏰ ${textoHoras(r)}\n📍 ${local.direccion}\n${enlaceComoLlegar(local)}`;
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
            <div class="pago-linea">
                <p class="monto-pagar">${soles(r.adelanto)}</p>
                <button type="button" class="boton boton-chico boton-borde" data-copiar="${Number(r.adelanto)}" data-nombre="monto">Copiar monto</button>
            </div>
            ${r.saldo > 0 ? `<p class="texto-suave">Adelanto del ${r.porcentaje} %. Pagas ${soles(r.saldo)} en el local el día del partido.</p>` : ""}
            <div class="yape" style="margin-top:14px">
                ${qrLocal(local)}
                <div>
                    <p class="texto-suave">Yape del local</p>
                    <p class="yape-numero">${esc(local.yape)}</p>
                    <p class="texto-suave">A nombre de ${esc(local.yapeTitular)}</p>
                    <div class="yape-acciones">
                        <button type="button" class="boton boton-chico" data-copiar="${esc(String(local.yape).replace(/\D/g, ""))}" data-nombre="número">Copiar número</button>
                        ${local.qr ? `<a class="boton boton-chico boton-borde" href="${local.qr}" download="yape-${esc(local.id)}.jpg">Guardar QR</a>` : ""}
                    </div>
                </div>
            </div>
            <p class="pago-consejo" id="pago-consejo"></p>
        </div>

        <div class="caja">
            <h2>Cómo pagar</h2>
            <ol class="guia-yape" aria-label="Pasos para pagar">
                <li><span>1</span>Copia el número y el monto con los botones de arriba</li>
                <li><span>2</span>Abre Yape y yapea ese monto a ese número</li>
                <li><span>3</span>Toma una captura del comprobante</li>
                <li><span>4</span>Vuelve aquí, súbela y escribe el N.º de operación</li>
            </ol>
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

    // Si estás en el celular no puedes escanear el QR de tu propia pantalla: se explica cómo pagar
    const enCelular = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    $("pago-consejo").textContent = enCelular
        ? (local.qr
            ? "Estás en tu celular: no puedes escanear el QR de tu propia pantalla. Copia el número y yapea desde la app de Yape, o toca «Guardar QR» y escanéalo desde tu galería si tu Yape lo permite."
            : "Estás en tu celular: copia el número, abre Yape y yapea el monto.")
        : (local.qr
            ? "Escanea el QR con la app de Yape desde tu celular, o yapea al número."
            : "Abre Yape en tu celular y yapea el monto a este número.");
    document.querySelectorAll("[data-copiar]").forEach((b) => b.addEventListener("click", async () => {
        const antes = b.textContent;
        b.textContent = (await copiarTexto(b.dataset.copiar)) ? "¡Copiado!" : "Cópialo a mano";
        setTimeout(() => { b.textContent = antes; }, 1600);
    }));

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

        // Captura reducida para que el dueño la vea en su panel
        const captura = await reducirImagen(archivo, 900, 0.8); // antes 420 px: los números del comprobante no se leían bien
        cambiarEstado(r.codigo, "pendiente", r.nombre, "", { operacion, huella, sospechosa, captura, enviada: Date.now() });
        pintar();
    });
}

// ---------- Pendiente, confirmada y finales ----------
function pintarEstado(r, local) {
    const textos = {
        pendiente: ["Esperando confirmación", "Recibimos tu comprobante. El dueño del local está revisando su Yape para confirmar tu reserva."],
        confirmada: ["¡Reserva confirmada!", "Tu cancha está lista. Llega unos minutos antes."],
        rechazada: ["Reserva rechazada", "El dueño no encontró tu pago. Si crees que es un error, escríbele por WhatsApp."],
        expirada: ["Reserva vencida", "Pasaron los 15 minutos sin subir el comprobante y la hora se liberó."],
        cancelada: ["Reserva cancelada", "Esta reserva se canceló y la hora quedó libre."],
        completada: ["Partido jugado", "Esta reserva ya se jugó. ¡Gracias por usar FichaBall!"],
        no_show: ["No te presentaste", "El local marcó que nadie llegó a esta reserva."],
    }[r.estado] || ["Reserva", ""];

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
            ${r.estado === "pendiente" ? `<button type="button" class="boton" id="enviar-whatsapp">💬 Enviar comprobante al WhatsApp del local</button>` : ""}
            ${activa ? `<a class="boton ${r.estado === "pendiente" ? "boton-borde" : ""}" target="_blank" rel="noopener" href="${enlaceWhatsApp("", mensajeCompartir(r, local))}">📲 Compartir con mi equipo</a>` : ""}
            ${activa ? `<a class="boton boton-borde" target="_blank" rel="noopener" href="${enlaceComoLlegar(local)}">🧭 Cómo llegar</a>` : ""}
            ${activa && desdeISO(r.fecha).setHours(r.desde) > Date.now() ? `<button type="button" class="boton boton-borde" id="cancelar-reserva">Cancelar mi reserva</button>` : ""}
            <a class="boton boton-borde" target="_blank" rel="noopener" href="${enlaceWhatsApp(local.whatsapp, `Hola, tengo la reserva ${r.codigo} en FichaBall.`)}">💬 WhatsApp del local</a>
            ${!activa ? `<a class="boton" href="local.html?id=${local.id}">Reservar otra hora</a>` : ""}
        </div>

        ${["rechazada", "cancelada"].includes(r.estado) && r.motivo && !r.canceladoPorCliente ? `<p class="aviso aviso-error">Motivo del local: ${esc(r.motivo)}</p>` : ""}
        ${r.estado === "pendiente" ? `<p class="aviso aviso-info">✅ El dueño ya ve tu comprobante en su panel. Para que lo revise más rápido, también puedes enviárselo por WhatsApp con el botón de arriba.</p>` : ""}
        ${bloqueDevolucion(r)}
        ${r.estado !== "apartada" ? `
            <details class="caja reportar" id="reportar">
                <summary>¿Tuviste un problema con el local? Repórtalo</summary>
                <form class="formulario" id="form-reporte" novalidate style="margin-top:12px">
                    <label class="campo">¿Qué pasó?
                        <select id="rep-motivo">
                            <option>No respetó mi reserva</option>
                            <option>No me devolvió el dinero</option>
                            <option>Discriminación u ofensas</option>
                            <option>Otro</option>
                        </select>
                    </label>
                    <label class="campo">Cuéntanos más
                        <textarea id="rep-texto" maxlength="600" style="min-height:90px"></textarea>
                    </label>
                    <div id="error-reporte" aria-live="polite"></div>
                    <button class="boton">Enviar reporte</button>
                </form>
            </details>` : ""}
        ${r.estado === "pendiente" ? `
            <p class="aviso aviso-info">🧪 <strong>Para probar la maqueta:</strong> entra en <a href="ingresar.html?volver=panel.html" style="text-decoration:underline">Ingresar</a> como dueño de ${esc(local.nombre)} (dueno@fichaball.pe · dueno1234) y confirma o rechaza esta reserva en <strong>Pendientes</strong>.</p>` : ""}`;

    // RN-13: la política de cancelación es del local y se muestra antes de cancelar; FichaBall no hace devoluciones
    $("enviar-whatsapp")?.addEventListener("click", () => enviarComprobanteWhatsApp(r, local));
    $("cancelar-reserva")?.addEventListener("click", () => {
        if (!confirm(`Política de cancelación de ${local.nombre}:\n\n${local.politica}\n\n¿Quieres cancelar tu reserva?`)) return;
        cambiarEstado(r.codigo, "cancelada", r.nombre, "Cancelada por el cliente", { motivo: "Cancelada por el cliente", canceladoPorCliente: true });
        pintar();
    });
    $("dev-recibi")?.addEventListener("click", () => actualizar(r, { devolucion: "recibida" }));
    $("dev-reportar")?.addEventListener("click", () => {
        if (!confirm("¿Reportar que no recibiste la devolución? El equipo de FichaBall lo revisará.")) return;
        reportar(r, local, "No me devolvió el dinero", `Devolución de ${soles(r.adelanto)} no recibida.`, "devolucion");
        actualizar(r, { devolucion: "reportada" });
    });
    $("form-reporte")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const texto = $("rep-texto").value.trim();
        if (texto.length < 10) {
            $("error-reporte").innerHTML = `<p class="aviso aviso-error">Cuéntanos qué pasó en pocas palabras.</p>`;
            return $("rep-texto").focus();
        }
        if (reportesDeLaSemana(r.correo || r.celular) >= MAX_REPORTES_SEMANA) {
            $("error-reporte").innerHTML = `<p class="aviso aviso-error">Ya enviaste ${MAX_REPORTES_SEMANA} reportes esta semana. Escríbenos por WhatsApp si es urgente.</p>`;
            return;
        }
        reportar(r, local, $("rep-motivo").value, texto, "local");
        $("reportar").innerHTML = `<p class="aviso aviso-ok" style="margin:0">Recibimos tu reporte. El equipo de FichaBall lo revisará y te avisará qué decidió.</p>`;
    });
}

function reportar(r, local, motivo, descripcion, tipo) {
    crearReporte({
        tipo,
        autor: r.correo || r.celular,
        autorNombre: r.nombre,
        objetivo: local.id,
        objetivoNombre: local.nombre,
        localId: local.id,
        reserva: r.codigo,
        motivo,
        descripcion,
    });
}

// RF-70, RN-43: si el local cancela una reserva pagada, debe devolver el dinero.
// Si a las 72 h la devolución sigue pendiente, el cliente puede reportarla.
function bloqueDevolucion(r) {
    if (!r.devolucion) return "";
    const plazo = (r.canceladaEn || 0) + AJUSTES.plazoDevolucionH * 3600000;
    if (r.devolucion === "pendiente") {
        const puede = Date.now() >= plazo;
        return `
            <div class="caja">
                <span class="estado estado-apartada">Devolución pendiente</span>
                <p style="margin-top:8px">${esc(buscarLocal(r.localId).nombre)} debe devolverte <strong>${soles(r.adelanto)}</strong> por Yape.</p>
                ${puede
                    ? `<button type="button" class="boton boton-chico" id="dev-reportar" style="margin-top:10px">No la recibí: reportar</button>`
                    : `<p class="texto-suave" style="font-size:.9rem;margin-top:6px">Si no te llega, podrás reportarlo desde el ${new Date(plazo).toLocaleString("es-PE", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}.</p>`}
            </div>`;
    }
    if (r.devolucion === "devuelta") {
        return `
            <div class="caja">
                <span class="estado estado-confirmada">Devolución enviada</span>
                <p style="margin-top:8px">El local marcó que te devolvió <strong>${soles(r.adelanto)}</strong>. ¿Te llegó?</p>
                <div class="acciones" style="margin-bottom:0">
                    <button type="button" class="boton boton-chico" id="dev-recibi">Sí, la recibí</button>
                    <button type="button" class="boton boton-chico boton-borde" id="dev-reportar">No la recibí</button>
                </div>
            </div>`;
    }
    return `<p class="aviso ${r.devolucion === "recibida" ? "aviso-ok" : "aviso-alerta"}">${r.devolucion === "recibida" ? "Confirmaste que recibiste tu devolución." : "Reportaste que no recibiste tu devolución. FichaBall lo está revisando."}</p>`;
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
