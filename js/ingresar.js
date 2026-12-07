// Ingresar y crear cuenta (RF-10, RF-90, RN-45, RN-59)
// Maqueta: las cuentas se guardan en este navegador. Luego se cambia por Supabase Auth.

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// El admin, los dueños y encargados van a su panel; los clientes a "Mi cuenta"
const destino = (u) => params.get("volver") || panelDe(u) || "cuenta.html";
const volverA = params.get("volver") || "cuenta.html";

if (usuarioActual()) location.replace(destino(usuarioActual()));

// Nadie menor de 18 puede elegir una fecha posterior a hoy − 18 años
const maxNacimiento = new Date();
maxNacimiento.setFullYear(maxNacimiento.getFullYear() - EDAD_MINIMA);
$("r-nacimiento").max = fechaISO(maxNacimiento);

// ---------- Pestañas ----------
function mostrarModo(modo) {
    const registro = modo === "registro";
    $("form-ingresar").classList.toggle("oculto", registro);
    $("form-registro").classList.toggle("oculto", !registro);
    $("tab-ingresar").classList.toggle("activa", !registro);
    $("tab-registro").classList.toggle("activa", registro);
    $("tab-ingresar").setAttribute("aria-selected", !registro);
    $("tab-registro").setAttribute("aria-selected", registro);
    $("acceso-titulo").textContent = registro ? "Crear cuenta" : "Ingresar";
    $("acceso-sub").textContent = registro
        ? "Gratis. Recibe alertas de campeonatos y publica retos con tu equipo."
        : "Entra para ver tus reservas, favoritos y alertas.";
}
$("tab-ingresar").addEventListener("click", () => mostrarModo("ingresar"));
$("tab-registro").addEventListener("click", () => mostrarModo("registro"));
mostrarModo(params.get("modo") === "registro" ? "registro" : "ingresar");

$("btn-google").addEventListener("click", () => {
    $("aviso-google").innerHTML = `<p class="aviso aviso-info">El ingreso con Google se activa cuando conectemos la base de datos. Por ahora usa tu correo.</p>`;
});
$("btn-olvide").addEventListener("click", () => {
    $("error-ingresar").innerHTML = `<p class="aviso aviso-info">Cuando conectemos la base de datos te enviaremos un enlace a tu correo para crear una contraseña nueva.</p>`;
});

const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

function mostrarError(caja, msg, campo) {
    $(caja).innerHTML = `<p class="aviso aviso-error">${msg}</p>`;
    if (campo) $(campo).focus();
}

// ---------- Ingresar ----------
$("form-ingresar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const correo = $("i-correo").value.trim().toLowerCase();
    const clave = $("i-clave").value;
    if (!esCorreo(correo)) return mostrarError("error-ingresar", "Escribe tu correo, por ejemplo tu@correo.com.", "i-correo");
    if (!clave) return mostrarError("error-ingresar", "Escribe tu contraseña.", "i-clave");

    await cuentasDemoListas;
    const u = leerUsuarios().find((x) => x.correo === correo);
    if (!u || u.clave !== (await huellaClave(clave))) {
        return mostrarError("error-ingresar", "El correo o la contraseña no coinciden. Revísalos o crea una cuenta.", "i-clave");
    }
    // RN-42: un encargado pausado no puede entrar
    if (u.estado === "pausado") {
        return mostrarError("error-ingresar", "Tu acceso está pausado. Pídele al dueño del local que lo vuelva a activar.");
    }
    // RN-42: si el local está suspendido u oculto, sus encargados tampoco pueden entrar
    if (u.rol === "encargado" && buscarLocal(u.localId) && !localVisible(buscarLocal(u.localId))) {
        return mostrarError("error-ingresar", "El local está suspendido u oculto en FichaBall, por eso los encargados no pueden entrar por ahora.");
    }
    iniciarSesion(correo);
    location.href = destino(u);
});

// ---------- Crear cuenta ----------
$("form-registro").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = $("r-nombre").value.trim();
    const correo = $("r-correo").value.trim().toLowerCase();
    const celularTexto = $("r-celular").value.trim();
    const celular = celularTexto ? normalizarCelular(celularTexto) : "";
    const nacimiento = $("r-nacimiento").value;
    const clave = $("r-clave").value;
    const err = (msg, campo) => mostrarError("error-registro", msg, campo);

    if (nombre.split(/\s+/).length < 2) return err("Escribe tu nombre y apellido.", "r-nombre");
    if (!esCorreo(correo)) return err("Escribe un correo válido, por ejemplo tu@correo.com.", "r-correo");
    if (leerUsuarios().some((u) => u.correo === correo)) return err("Ya existe una cuenta con ese correo. Ingresa con él.", "r-correo");
    if (celularTexto && !celular) return err("Escribe un celular de 9 dígitos que empiece con 9, o déjalo vacío.", "r-celular");
    if (!nacimiento) return err("Escribe tu fecha de nacimiento.", "r-nacimiento");
    if (edadDesde(nacimiento) < EDAD_MINIMA) return err(`FichaBall es solo para mayores de ${EDAD_MINIMA} años.`, "r-nacimiento");
    if (clave.length < 8) return err("La contraseña debe tener al menos 8 caracteres.", "r-clave");
    if (!$("r-terminos").checked) return err("Marca la casilla para aceptar los términos y la política de privacidad.", "r-terminos");

    // Campos pensados para la tabla "Usuario" del modelo de datos (01, sección 8)
    const usuario = {
        nombre,
        correo,
        celular,
        nacimiento,
        clave: await huellaClave(clave),
        rol: "cliente",
        correoVerificado: false,
        creado: new Date().toISOString(),
        terminos: { version: VERSION_TERMINOS, aceptado: new Date().toISOString() },
        favoritos: [],
        intereses: [],
    };
    guardarUsuarios([...leerUsuarios(), usuario]);
    iniciarSesion(correo);
    location.href = volverA === "cuenta.html" ? "cuenta.html?nueva=1" : volverA;
});
