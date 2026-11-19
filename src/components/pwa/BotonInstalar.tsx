"use client";

import { useEffect, useState } from "react";

// Chrome y Edge (Android y PC) disparan este evento cuando la web se puede instalar.
type EventoInstalar = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function BotonInstalar() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [esIOS, setEsIOS] = useState(false);
  const [instalada, setInstalada] = useState(false);
  const [verPasosIOS, setVerPasosIOS] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- solo se conoce en el navegador
    setEsIOS(ios);
    setInstalada(standalone);

    const alPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const alInstalar = () => {
      setInstalada(true);
      setEvento(null);
    };
    window.addEventListener("beforeinstallprompt", alPoderInstalar);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alPoderInstalar);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (instalada) return null;

  if (evento) {
    return (
      <button
        type="button"
        onClick={async () => {
          await evento.prompt();
          await evento.userChoice;
          setEvento(null);
        }}
        className="rounded-full bg-brand px-5 py-3 text-sm font-semibold text-white shadow-sm transition active:scale-95"
      >
        Instalar app
      </button>
    );
  }

  if (esIOS) {
    return (
      <div className="max-w-xs text-sm">
        <button
          type="button"
          onClick={() => setVerPasosIOS((v) => !v)}
          className="rounded-full bg-brand px-5 py-3 font-semibold text-white shadow-sm transition active:scale-95"
        >
          Instalar en iPhone
        </button>
        {verPasosIOS && (
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-left opacity-80">
            <li>Abre esta página en Safari.</li>
            <li>
              Toca el botón Compartir <span aria-hidden>⬆️</span>.
            </li>
            <li>Elige &quot;Agregar a pantalla de inicio&quot;.</li>
          </ol>
        )}
      </div>
    );
  }

  return null;
}
