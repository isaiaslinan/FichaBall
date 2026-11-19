// Service worker de Fuchiball (RNF-09, RN-67): hace la web instalable y recibe avisos push.
// El contenido del aviso lo arma el servidor (src/lib/push.ts):
// { title, body, url?, whatsapp?, tag? }

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "Fuchiball", body: event.data.text() };
  }

  // RF-67: cada aviso puede traer un botón para abrir WhatsApp con el cliente.
  const actions = data.whatsapp
    ? [{ action: "whatsapp", title: "Abrir WhatsApp" }]
    : [];

  event.waitUntil(
    self.registration.showNotification(data.title || "Fuchiball", {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag,
      vibrate: [100, 50, 100],
      actions,
      data: { url: data.url || "/", whatsapp: data.whatsapp },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url, whatsapp } = event.notification.data || {};
  const destino = event.action === "whatsapp" && whatsapp ? whatsapp : url || "/";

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
