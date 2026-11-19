import "server-only";
import { sendNotification, setVapidDetails, type PushSubscription } from "web-push";

// Contenido que entiende public/sw.js.
export type AvisoPush = {
  title: string;
  body: string;
  url?: string;
  whatsapp?: string;
  tag?: string;
};

let configurado = false;

function configurar() {
  if (configurado) return;
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  const contacto = process.env.VAPID_SUBJECT;
  if (!publica || !privada || !contacto) {
    throw new Error("Faltan las claves VAPID en .env.local");
  }
  setVapidDetails(contacto, publica, privada);
  configurado = true;
}

export async function enviarAviso(suscripcion: PushSubscription, aviso: AvisoPush) {
  configurar();
  await sendNotification(suscripcion, JSON.stringify(aviso));
}
