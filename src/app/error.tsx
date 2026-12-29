'use client';

export default function RootError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div role="alert" className="tarjeta mx-auto mt-16 flex max-w-xl flex-col items-start gap-4 p-6">
      <h1 className="text-seccion">No hemos podido cargar esto</h1>
      <p>Comprueba tu conexión.</p>
      <button className="boton boton-principal" onClick={() => unstable_retry()}>Reintentar</button>
    </div>
  );
}
