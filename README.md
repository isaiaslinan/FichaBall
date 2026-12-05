# FichaBall

Web para buscar, reservar y retar en canchas deportivas de la provincia de Barranca (Perú), con pago por Yape directo al dueño de cada local.

Hoy es una **maqueta** en HTML, CSS y JavaScript planos: no necesita instalar nada. Todo se guarda en el navegador de quien la abre, así que **todavía no sirve para clientes reales** (falta la base de datos; ver "Lo que falta").

## Cómo abrirla

| Quiero… | Haz esto |
| --- | --- |
| Verla y probarla | Doble clic en `servir-fichaball.bat` y abre `http://localhost:8080` |

Para instalarla en un celular hace falta una dirección `https` (se logra al publicarla, por ejemplo en Vercel).

## Qué hay en cada carpeta

| Archivo o carpeta | Para qué sirve |
| --- | --- |
| `*.html` | Las pantallas. Los textos se cambian directamente aquí |
| `estilos.css` | Todos los colores y estilos (los colores están al inicio) |
| `js/datos.js` | Locales, canchas, precios, retos y eventos de ejemplo |
| `js/comun.js` | Reglas y funciones que usan todas las páginas |
| `js/config.js` | Configuración en un solo lugar (modo local o con backend, Yape, analítica). Es público: sin claves secretas |
| `js/almacen.js` | Capa de datos: la única puerta al almacenamiento (hoy el navegador; mañana el backend) |
| `docs/` | Guía para conectar el backend (`BACKEND.md`) y el esquema de la base de datos (`esquema.sql`) |
| `pruebas/` | Pruebas automáticas: `npm test` |
| `js/panel.js`, `js/admin.js` | Panel del dueño o encargado y panel del administrador |
| `js/equipos.js`, `js/retos.js` | Equipos, invitaciones y retos |
| `public/` | Imágenes e íconos de la app |
| `musica/` | La música de fondo (`musicafondo.mp3`); suena sola y se repite. Su ruta está en `js/comun.js` |
| `manifest.webmanifest`, `sw.js`, `sin-conexion.html` | App instalable y modo sin internet |
| `sitemap.xml`, `robots.txt` | Para que Google encuentre las páginas |
| `servir.mjs` | Servidor local para probar la app instalable |

## Cuentas de prueba

Se crean solas en el navegador (están en `CUENTAS_DEMO`, dentro de `js/comun.js`):

| Perfil | Correo | Contraseña |
| --- | --- | --- |
| Administrador | `admin@fichaball.pe` | `admin1234` |
| Dueño de La Bombonera | `dueno@fichaball.pe` | `dueno1234` |
| Encargado de La Bombonera | `encargado@fichaball.pe` | `encargado1234` |

> **Antes de publicar para clientes reales hay que borrar estas cuentas**: sus contraseñas están a la vista en el código.

## Datos que debes poner tú

En `js/comun.js`:

- `SITIO`: la dirección de la web cuando compres el dominio (también en `sitemap.xml` y `robots.txt`).
- `GOOGLE_ANALYTICS_ID`: el código `G-XXXXXXX` de Google Analytics. Vacío = no se carga nada de Google.
- `LANZAMIENTO_FIN`: fin del lanzamiento gratis (el administrador también lo cambia en **Ajustes**).

## Lo que falta (plan en `00-LEEME`)

- **Paso 0:** cuentas de GitHub, Supabase, Vercel y Resend, y publicar la web.
- **Paso 2:** base de datos real (nunca doble reserva, permisos por fila).
- **Paso 3:** cuentas reales, ingreso con Google y verificación de correo.
- **Paso 14:** piloto con locales reales y app en Google Play.

Los documentos del plan están fuera del proyecto: `00-LEEME`, `01-Requerimientos` y `02-Base-de-Conocimiento`.

## Claves privadas

Hoy el proyecto no usa ninguna. Cuando existan las cuentas (Supabase, Resend, avisos push) las claves irán en un archivo `.env`, que `.gitignore` ya impide subir a GitHub. Las claves de avisos push se generan en ese momento con `npx web-push generate-vapid-keys`.

## Para conectar un backend

El sitio ya está preparado: todo el acceso a datos pasa por **una sola puerta** (`js/almacen.js`), la configuración vive en `js/config.js`
y las reglas del negocio están reunidas en `js/comun.js`. Guía completa y plan por fases: **`docs/BACKEND.md`**. Esquema de base de datos (PostgreSQL / Supabase): **`docs/esquema.sql`**.

## Pruebas

```
npm test             # revisión del código + todas las pantallas con cada cuenta + recorridos de punta a punta
npm run test:codigo  # solo la revisión del código (rápida)
npm run lint         # analizador de código (primero: npm install)
```

Usan tu Edge o Chrome sin ventana (si no lo encuentran: `NAVEGADOR="ruta/al/chrome"`). Córrelas después de cada cambio, y sobre todo al conectar cada parte del backend.
