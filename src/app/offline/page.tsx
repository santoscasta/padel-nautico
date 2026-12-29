import type { Metadata } from 'next';
import { Plain } from '@/components/shell/Plain';

export const metadata: Metadata = { title: 'Sin conexión' };

export default function OfflinePage() {
  return (
    <Plain>
      <h1 className="text-pagina">Estás sin conexión</h1>
      <p>Cuando vuelvas a tener red, abre Pádel Náutico otra vez para ver tus partidos al día.</p>
      {/* Navegación completa a propósito: sin red no hay enlaces del lado del navegador. */}
      <a href="/app" className="boton boton-principal self-start">Reintentar</a>
    </Plain>
  );
}
