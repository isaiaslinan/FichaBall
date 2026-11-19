// Ayudas del navegador para avisos push. En iPhone solo funcionan con la web instalada.

export function pushDisponible() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
}

function claveABytes(base64: string) {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const texto = window.atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(texto, (c) => c.charCodeAt(0));
}

export async function suscribirAPush() {
  const registro = await navigator.serviceWorker.ready;
  const existente = await registro.pushManager.getSubscription();
  if (existente) return existente;
  return registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: claveABytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
  });
}

export async function cancelarPush() {
  const registro = await navigator.serviceWorker.ready;
  const sub = await registro.pushManager.getSubscription();
  await sub?.unsubscribe();
}
