const DISTRITOS = ["Barranca", "Supe", "Puerto Supe", "Pativilca", "Paramonga"];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center font-sans">
      <div className="mb-6 flex h-1.5 w-24 overflow-hidden rounded-full">
        <span className="flex-1 bg-peru" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-peru" />
      </div>
      <h1 className="text-5xl font-bold tracking-tight text-brand sm:text-6xl">
        Fuchiball
      </h1>
      <p className="mt-4 max-w-sm text-lg leading-7 opacity-80">
        Busca, reserva y reta en las canchas de la provincia de Barranca.
      </p>
      <ul className="mt-8 flex max-w-sm flex-wrap justify-center gap-2 text-sm">
        {DISTRITOS.map((d) => (
          <li
            key={d}
            className="rounded-full border border-brand/30 px-3 py-1 text-brand-strong"
          >
            {d}
          </li>
        ))}
      </ul>
      <p className="mt-12 text-sm opacity-60">Muy pronto.</p>
    </main>
  );
}
