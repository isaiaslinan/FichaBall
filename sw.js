// Service worker de FichaBall (RNF-09, RN-67): hace la web instalable, la deja abrir sin internet
// y recibe avisos push (RF-67). Va en la raíz para controlar todas las páginas.
//
// Estrategia: siempre primero internet (así nadie ve una copia vieja al cambiar un archivo).
// Solo si no hay señal se usa la última copia guardada; si tampoco hay, la página "sin conexión".
// Si cambias la lista BASICOS, sube el número de VERSION.

const VERSION = "fichaball-v11";
const BASICOS = [
    "./", "index.html", "canchas.html", "retos.html", "eventos.html", "ayuda.html", "contacto.html",
    "estilos.css", "js/datos.js", "js/config.js", "js/almacen.js", "js/comun.js", "js/inicio.js", "js/canchas.js", "js/retos.js",
    "public/logo-marca.png", "public/guerrero.webp", "public/icons/icon-192.png", "sin-conexion.html",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(VERSION)
            // un archivo que falte no debe impedir que se instale
            .then((cache) => Promise.all(BASICOS.map((u) => cache.add(u).catch(() => {}))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((nombres) => Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const pedido = event.request;
    if (pedido.method !== "GET") return;
    const url = new URL(pedido.url);
    // Solo lo propio y las letras de Google; WhatsApp, Maps, Analytics, etc. no se tocan
    const propio = url.origin === self.location.origin;
    const letras = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
    if (!propio && !letras) return;
    // la música se pide por trozos y pesa mucho: no se guarda
    if (url.pathname.endsWith(".mp3")) return;

    event.respondWith(
        // las páginas se piden saltándose la copia del navegador, para que siempre llegue la versión nueva
        (pedido.mode === "navigate" ? fetch(pedido.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(pedido))
            .then((res) => {
                if (res.ok) {
                    const copia = res.clone();
                    caches.open(VERSION).then((c) => c.put(pedido, copia));
                }
                return res;
            })
            .catch(async () => {
                const guardado = await caches.match(pedido, { ignoreSearch: pedido.mode === "navigate" });
                if (guardado) return guardado;
                if (pedido.mode === "navigate") return caches.match("sin-conexion.html");
                return Response.error();
            })
    );
});

// ---------- Avisos push ----------
// El servidor envía { title, body, url?, whatsapp?, tag? } (cuando esté conectado Supabase).
self.addEventListener("push", (event) => {
    if (!event.data) return;
    let data;
    try {
        data = event.data.json();
    } catch {
        data = { title: "FichaBall", body: event.data.text() };
    }
    // RF-67: cada aviso puede traer un botón para abrir WhatsApp con el cliente
    const actions = data.whatsapp ? [{ action: "whatsapp", title: "Abrir WhatsApp" }] : [];
    event.waitUntil(
        self.registration.showNotification(data.title || "FichaBall", {
            body: data.body,
            icon: "public/icons/icon-192.png",
            badge: "public/icons/badge-96.png",
            tag: data.tag,
            vibrate: [100, 50, 100],
            actions,
            data: { url: data.url || "index.html", whatsapp: data.whatsapp },
        })
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const { url, whatsapp } = event.notification.data || {};
    const destino = event.action === "whatsapp" && whatsapp ? whatsapp : url || "index.html";
    event.waitUntil(
        (async () => {
            const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
            const abierta = ventanas.find((v) => new URL(v.url).origin === self.location.origin);
            if (abierta && !destino.startsWith("http")) {
                await abierta.focus();
                return abierta.navigate(destino);
            }
            return self.clients.openWindow(destino);
        })()
    );
});
