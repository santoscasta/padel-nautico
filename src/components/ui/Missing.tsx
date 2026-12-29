import Link from 'next/link';

export const Missing = ({ text }: { text: string }) => (
  <div className="tarjeta mx-auto flex max-w-xl flex-col items-start gap-4 p-6">
    <h1 className="text-seccion">No está aquí</h1>
    <p>{text}</p>
    <Link href="/app" className="boton boton-principal">Ver partidos</Link>
  </div>
);
