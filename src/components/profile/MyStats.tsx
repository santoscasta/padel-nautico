import type { Stat } from '@/lib/view/my-stats';

/** Las cifras de quien mira: una fila por dato, que se lee bien también con letra grande. */
export function MyStats({ stats }: { stats: ReadonlyArray<Stat> }) {
  return (
    <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="estadisticas">
      <h2 id="estadisticas" className="text-seccion">Mis estadísticas</h2>
      <dl>
        {stats.map((s) => (
          <div key={s.name} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 border-t border-linea py-2 first:border-t-0">
            <dt>{s.name}</dt>
            <dd className="cifras font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-menor text-tinta-suave">Solo las ves tú. Los amistosos cuentan en los partidos del mes, no en las victorias ni en la racha.</p>
    </section>
  );
}
