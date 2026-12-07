# FichaBall: guía para conectar el backend y la base de datos

Hoy el sitio es una **maqueta**: HTML, CSS y JavaScript planos, y todos los datos viven en el navegador de cada persona.
Esta guía explica cómo pasar a producción **sin reescribir el sitio**: dónde está la costura, qué debe pasar al servidor,
cómo se llaman las tablas y en qué orden migrar.

---

## 1. Cómo está armado el código

| Archivo | Qué hace |
|---|---|
| `js/config.js` | Configuración en un solo lugar (modo local/remoto, dirección del backend, Yape, analítica). Es público: **sin claves secretas**. |
| `js/almacen.js` | **Capa de datos**: la única puerta al almacenamiento. Ningún otro archivo toca `localStorage`. |
| `js/comun.js` | Reglas de negocio y funciones compartidas (reservas, avisos, retos, sesiones…). Aquí está casi toda la lógica a mover al servidor. |
| `js/datos.js` | Datos de ejemplo de la maqueta (locales, eventos). En producción salen de la base de datos. |
| `js/panel.js`, `admin.js`, `local.js`, `reserva.js`, `canchas.js`, `retos.js`, `equipos.js`, `cuenta.js`, `ingresar.js`, `inicio.js` | Pantallas. Solo dibujan y llaman a las funciones de `comun.js`. |
| `sw.js` | Service worker (app instalable, abre sin internet, avisos push). |
| `docs/esquema.sql` | Esquema de la base de datos (PostgreSQL / Supabase). |
| `pruebas/` | Pruebas automáticas: sirven para comprobar que el backend no rompió nada. |

**Regla de oro del código:** las pantallas no saben dónde se guardan los datos. Pasan por `leerJSON` / `guardarJSON`
(que llaman a `Almacen`) y por funciones con nombre de negocio como `apartarReserva` o `cambiarEstado`.

---

## 2. La costura: `Almacen`

`Almacen` tiene dos partes:

- **Datos del negocio** (`Almacen.leer / guardar / borrar / alCambiar`): pasan por un *controlador*. Hoy el controlador guarda en el navegador.
  Con backend se cambia por uno que habla con la base de datos.
- **Preferencias de este equipo** (`Almacen.dispositivo`): la sesión, el aviso de cookies, la música y el contador diario de mensajes de contacto. **Se quedan en el navegador** aunque haya backend.

`Almacen.colecciones` lista las 20 claves, de qué tabla salen y cuáles son del dispositivo.

### El obstáculo y cómo resolverlo

Todo el sitio **lee de forma síncrona** (`const reservas = leerReservas()`), pero una base de datos responde por red (asíncrona).
Hay dos caminos; se recomienda el A al inicio y el B por partes.

**A. Precarga + escritura en segundo plano (el cambio más pequeño).** El controlador remoto trae los datos al abrir la página
y los guarda en memoria; así las lecturas siguen siendo síncronas. Cada escritura actualiza la memoria al instante y se envía al servidor en segundo plano.

```js
// js/controlador-remoto.js  (ejemplo; se carga ANTES que comun.js cuando CONFIG.modo === "remoto")
const memoria = {};            // clave -> valor
const pendientes = [];         // escrituras aún no confirmadas

const remoto = {
    async precargar(claves) {  // se llama una vez, con la sesión ya conocida
        const r = await fetch(`${CONFIG.apiUrl}/snapshot?colecciones=${claves.join(",")}`, { headers: cabeceras() });
        Object.assign(memoria, await r.json());
    },
    leer: (clave, vacio) => memoria[clave] ?? vacio,
    guardar(clave, valor) {
        memoria[clave] = valor;                       // lo ve el sitio al instante
        pendientes.push({ clave, valor });            // y se sincroniza sin bloquear la pantalla
        enviarPendientes();                           // PUT /colecciones/:clave, con reintentos
        return true;
    },
    borrar(clave) { delete memoria[clave]; /* DELETE /colecciones/:clave */ },
    alCambiar(claves, aviso) { /* Supabase Realtime o WebSocket: llamar aviso(clave) cuando cambie algo */ },
};
Almacen.usarControlador(remoto);
```

Para que el controlador esté listo antes de dibujar, las páginas esperan `Almacen.listo` (hoy resuelto al instante) antes de cargar el resto de los scripts.

> Limitación del camino A: sirve para **mostrar** datos y para escrituras sin conflicto. Las operaciones con competencia
> (apartar una hora, confirmar un pago) **no pueden** decidirse en el navegador. Esas pasan por el camino B (sección 3).

**B. Llamadas explícitas al servidor, función por función.** Cada función de la tabla de la sección 3 se reescribe como `async`
y llama a un endpoint; la pantalla muestra el resultado. Se hace una función a la vez, y las pruebas de `pruebas/` dicen si algo se rompió.

---

## 3. Qué debe vivir en el servidor

Hoy todas estas reglas se ejecutan **en el navegador**, así que cualquiera puede saltárselas con las herramientas del navegador.
En producción el servidor las repite y manda la última palabra.

| Hoy (en el código) | En producción | Por qué es del servidor |
|---|---|---|
| `apartarReserva()` | `POST /reservas` | Evita la **doble reserva** con una transacción (RN-03) y calcula el precio (RN-12). |
| `calcularMontosReserva()` | dentro de `POST /reservas` | El navegador nunca decide cuánto se paga. Incluye las **ofertas del día**. |
| `cambiarEstado()` | `PATCH /reservas/:codigo` | Solo el dueño/encargado del local puede confirmar o rechazar; deja el historial. |
| `reservasActualizadas()` (vence apartadas, avisa) | **tarea programada cada minuto** (`pg_cron` o función programada) | Es una "tarea del servidor" simulada. Hoy solo corre cuando alguien abre la página. |
| `notificar()` | servicio de avisos (correo, push, WhatsApp) | El navegador no puede enviar correos. |
| `iniciarSesion()`, registro, `huellaClave()` | **Supabase Auth** (o similar) | Hoy la contraseña se compara en el navegador. Debe ser un hash seguro en el servidor. |
| `usuarioActual().rol` | claim de rol en el token + RLS | Hoy el rol sale de un dato editable por el usuario. |
| `guardarLocalEditado()` | `PUT /locales/:id` | Solo el dueño de ese local (o el admin). Valida topes del plan (fotos, videos, eventos). |
| ofertas del día (`cancha.ofertas`) | `PUT /canchas/:id/ofertas` | Solo dueño/admin; el encargado no. |
| `ingresoDe()` y las sumas del dashboard | vistas/consultas SQL | Con muchos datos no se calcula en el navegador. |
| fotos (hoy `data:` reducidas en `reducirImagen`) | **Supabase Storage** | Las fotos no caben en el navegador; el servidor valida tipo y tamaño. |
| `crearReporte()`, reclamos, contacto | `POST` con límite de envíos y captcha | Evita spam y abuso. |
| retos y equipos | `/retos`, `/equipos` | Las reglas de puntos y plantel (RN-23, RN-62) se validan en el servidor. |
| `medir()` | tabla de analítica | Opcional. |

### Reglas de negocio que el servidor debe hacer cumplir

Están numeradas en los comentarios del código (`RN-xx`):

RN-02 máximo 3 horas por reserva · RN-03 una hora no se reserva dos veces · RN-04 anticipación mínima y máxima ·
RN-05 la hora apartada dura 15 min · RN-09 máximo 2 reservas sin confirmar por celular · RN-10 celulares bloqueados por local ·
RN-12 adelanto y saldo · RN-13 la política de cancelación es del local · RN-15/16/42 topes por plan ·
RN-23 un no-show en reto sanciona · RN-30 lanzamiento gratis · RN-41 captura de Yape repetida = sospechosa ·
RN-42 el encargado pausado pierde el acceso · RN-43 devoluciones pendientes · RN-44 contenido oculto por reporte ·
RN-45 se guarda qué versión de términos aceptó cada persona · RN-59 solo mayores de 18 · RN-62 los retos suman puntos solo con integrantes verificados.

---

## 4. Roles y permisos

| Acción | Visitante | Cliente | Encargado | Dueño | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver canchas y reservar | ✓ | ✓ | — | — | — |
| Cancelar su propia reserva | ✓ (con código) | ✓ | — | — | — |
| Equipos y retos | — | ✓ | — | — | — |
| Agenda, ocupar horas, confirmar/rechazar pagos | — | — | ✓ | ✓ | ✓ |
| Registrar resultado de un reto | — | — | ✓ | ✓ | ✓ |
| **Cambiar precios y poner ofertas** | — | — | **no** | ✓ | ✓ |
| **Ver ingresos y dashboard** | — | — | **no** | ✓ | ✓ |
| Crear encargados (máx. 2) | — | — | — | ✓ | ✓ |
| Crear locales y dueños | — | — | — | — | ✓ |
| Reportes, reclamos, suscripciones, parámetros | — | — | — | — | ✓ |

Cada fila se aplica con **Row Level Security** en la base de datos (ejemplos en `docs/esquema.sql`), no solo ocultando botones.

---

## 5. Seguridad: lista de pendientes antes de publicar

1. **Quitar las cuentas de prueba**: `CUENTAS_DEMO` y `sembrarCuentasDemo()` en `js/comun.js` (admin, dueños, encargado, cliente).
2. **Contraseñas**: pasar a Supabase Auth. Hoy se comparan en el navegador con una huella simple; eso no es seguridad.
3. **El rol no puede venir del navegador**: lo decide el token firmado por el servidor.
4. **RLS activado en todas las tablas** y probado con una cuenta de cada rol.
5. **Archivos subidos** (fotos, capturas de Yape, QR): validar tipo y tamaño en el servidor, nombres aleatorios, bucket privado para capturas de pago.
6. **Límites de envío** (rate limiting) en registro, contacto, reportes, reclamos y subida de capturas.
7. **HTTPS, CORS cerrado** a `fichaball.pe`, y cabeceras de seguridad (CSP, X-Content-Type-Options).
8. **Claves**: en `js/config.js` solo va la clave pública. La clave de servicio nunca sale del servidor.
9. **Datos personales** (Ley 29733): consentimiento (ya se guarda la versión de términos), plazo de conservación, y poder borrar una cuenta.
10. **Dinero**: guardar con `numeric(10,2)` y calcular en el servidor.
11. **Zona horaria**: el servidor guarda en UTC y calcula "hoy" y las horas con `America/Lima`. Hoy el sitio usa la hora del navegador del visitante.
12. **Respaldos** automáticos de la base de datos y un plan para restaurarlos.
13. **Registro de auditoría**: el `historial` de cada reserva ya registra quién hizo qué; conservarlo.

---

## 6. Plan de migración por fases

Cada fase termina con las pruebas de `pruebas/` en verde.

| Fase | Qué se conecta | Resultado visible |
|---|---|---|
| 0 | Ahora: maqueta + capa de datos + configuración | Todo funciona en el navegador |
| 1 | **Autenticación** y perfiles | Las cuentas son reales; desaparecen las cuentas de prueba |
| 2 | Locales, canchas, tarifas, fotos (lectura pública) | Los clientes ven los locales reales |
| 3 | **Reservas**: apartar, vencimiento (tarea programada), doble reserva imposible | Reservar de verdad |
| 4 | Pagos con Yape: pendientes, confirmar/rechazar, devoluciones | El dueño cobra y confirma |
| 5 | Edición del local (dueño), ofertas, encargados, ingresos | Panel del dueño completo |
| 6 | Equipos, retos, eventos | Retos entre equipos |
| 7 | Admin: reportes, reclamos, suscripciones, parámetros, analítica | Panel del admin completo |
| 8 | Avisos reales (correo, push, WhatsApp) | Notificaciones |

**Cómo hacer una fase:** (1) crear las tablas de esa fase en `docs/esquema.sql`; (2) reescribir las funciones de la sección 3 que le tocan como `async`
y que llamen al servidor; (3) cambiar `CONFIG.modo` a `"remoto"` solo en la página de pruebas; (4) correr `npm test`.

---

## 7. Detalles del código que conviene saber

- **Reservas con horas separadas**: una reserva guarda `horas: [10, 23]`; `desde`/`hasta` son la primera hora y la última + 1. En la base de datos van en la tabla `reserva_horas`.
- **Ofertas de un día**: `cancha.ofertas = [{ fecha, desde, hasta, precio }]`. `precioHora()` las aplica; el servidor debe aplicarlas igual al calcular el total.
- **Bloqueos manuales** (ocupar una hora a mano) son reservas con `estado = 'bloqueo_manual'` y un `monto` si ya pagaron.
- **Ingresos**: cuenta lo ya jugado (confirmadas con hora pasada), el adelanto de los *no-show* y los bloqueos con monto. Lo confirmado que aún no se juega se muestra como «Ya recibido por Yape».
- **Estados de una reserva**: `apartada → pendiente → confirmada → (no_show | cancelada | rechazada)` y `bloqueo_manual`.
- **Estados de un reto**: `abierto → confirmado → jugado → (resultado)`, además de `cancelado` y `expirado`.
- **Versiones de archivos**: las páginas cargan `archivo.js?v=NN`. Al cambiar un archivo, sube el número en las páginas que lo cargan.

---

## 8. Comprobantes de pago con Yape: cómo llega el voucher al dueño

### Cómo funciona hoy (maqueta)

1. El cliente aparta la hora y ve el monto, el número de Yape del local y, si el dueño la subió, su imagen QR.
2. Paga **dentro de la app de Yape** (fuera de la página), toma una captura del comprobante y vuelve.
3. Sube la captura y escribe el N.º de operación. La reserva pasa a «pendiente».
4. El dueño ve la captura y el N.º de operación en su panel (**Pendientes**) y confirma o rechaza.

Mejoras ya hechas en la pantalla de pago:
- **Copiar monto y número** con un toque (en el celular no se puede escanear el QR de la propia pantalla).
- **Guardar QR** y un consejo distinto si el cliente está en celular o en computadora, más los 4 pasos para pagar.
- **Se quitó el QR falso** que se dibujaba cuando el local no había subido el suyo: ahora, sin QR, se paga al número.
- La captura se guarda a **900 px** (antes 420): ahora el dueño lee bien el monto y el número de operación.
- Botón **«Enviar comprobante al WhatsApp del local»**: en el celular abre la hoja de compartir **con la imagen adjunta** y el mensaje listo
  (código, monto, N.º de operación); donde no se puede, abre WhatsApp con el mensaje.

### Lo que una página sola NO puede hacer

- **Enviar el archivo a WhatsApp «sin tocar nada».** Los enlaces `wa.me` no adjuntan imágenes. La hoja de compartir sí, pero la persona elige el chat.
- **Saber que el pago llegó.** Yape no ofrece a una web un modo público de confirmar el pago ni de leer el comprobante.
- **Enviar avisos reales.** Hoy el correo, el push y el WhatsApp de `notificar()` están simulados.

### Diseño recomendado con backend

1. **Subir el comprobante**: el navegador sube la imagen a un bucket **privado** (Supabase Storage) y llama a `POST /reservas/:codigo/comprobante` con el N.º de operación.
2. **El servidor** valida tipo y tamaño, calcula la huella para detectar capturas repetidas (RN-41), guarda y pasa la reserva a `pendiente` en una transacción.
3. **Avisar al dueño y a sus encargados al instante** (una función del servidor dispara esto):
   - **Notificación push** al celular o computadora (la app ya es instalable y `sw.js` ya sabe recibir avisos push).
   - **WhatsApp** con la API de WhatsApp Business: «Nueva reserva por confirmar de {nombre}, {monto}, operación {n}» + enlace firmado y temporal a la captura.
     Los mensajes que inicia una empresa suelen requerir plantillas aprobadas y pueden tener costo: es una decisión de negocio.
   - **Correo** como respaldo.
4. **Panel en tiempo real** (Supabase Realtime): la reserva aparece sola y suena un aviso; los botones confirmar y rechazar ya existen.
5. **Opcional, la mejora más grande: confirmar el pago automáticamente.** Solo es posible con una pasarela o API de comercios que avise por *webhook*
   cuando el dinero llega. Con eso el dueño ya no revisa capturas. Requiere cuenta de comercio y comisiones.
6. **Opcional**: leer el N.º de operación de la captura con OCR para precompletarlo y marcar capturas dudosas.

Mientras no exista la pasarela, la confirmación sigue siendo **manual, con la captura como evidencia**: es el comportamiento actual y es correcto.
