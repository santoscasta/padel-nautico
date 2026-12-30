import { ChevronDown } from 'lucide-react';
import type { RowView, TableView } from '@/lib/competitions/view';
import { cn } from '@/lib/utils/cn';
import { PairNames } from './Fixture';

const WIDE = 'max-md:hidden';
const Head = ({ short, long, wide }: { short: string; long: string; wide?: boolean }) => (
  <th scope="col" className={cn(wide && WIDE)}><span aria-hidden="true">{short}</span><span className="sr-only">{long}</span></th>
);

function Line({ row: r }: { row: RowView }) {
  return (
    <tr className={cn(r.pair.mine && 'tabla-mia')}>
      <td className="cifras">{r.position}{r.byDraw && <span aria-hidden="true">*</span>}</td>
      <th scope="row">
        <PairNames pair={r.pair} className={cn(r.pair.mine && 'font-semibold')} />{r.pair.mine && <span className="sr-only">Tu pareja</span>}
        <span className="block text-etiqueta text-tinta-suave md:hidden"><span className="inline-block">Sets {r.sets}</span>{' · '}<span className="inline-block">Juegos {r.games}</span></span>
      </th>
      <td>{r.played}</td>
      <td className={WIDE}>{r.won}</td><td className={WIDE}>{r.drawn}</td><td className={WIDE}>{r.lost}</td>
      <td className={cn(WIDE, 'whitespace-nowrap')}>{r.sets}</td><td className={cn(WIDE, 'whitespace-nowrap')}>{r.games}</td>
      <td className="cifras text-seccion">{r.points}</td>
    </tr>
  );
}

export function Standings({ table: { name, rows } }: { table: TableView }) {
  return (
    <div className="flex flex-col gap-2">
      {name && <h3 className="font-semibold">{name}</h3>}
      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <caption className="sr-only">Clasificación{name && `, ${name}`}</caption>
          <thead>
            <tr>
              <Head short="N.º" long="Puesto" />
              <th scope="col">Pareja</th>
              <Head short="J" long="Jugados" />
              <Head short="G" long="Ganados" wide /><Head short="E" long="Empatados" wide /><Head short="P" long="Perdidos" wide />
              <th scope="col" className={WIDE}>Sets</th><th scope="col" className={WIDE}>Juegos</th>
              <Head short="Pts" long="Puntos" />
            </tr>
          </thead>
          <tbody>{rows.map((r) => <Line key={r.pair.id} row={r} />)}</tbody>
        </table>
      </div>
      {rows.some((r) => r.byDraw) && <p className="text-menor">* Puesto decidido por sorteo.</p>}
    </div>
  );
}

export function HowItIsSorted() {
  return (
    <details className="plegado">
      <summary className="flex min-h-12 items-center gap-2 font-semibold">Cómo se ordena<ChevronDown aria-hidden="true" /></summary>
      <div className="flex flex-col gap-2 pb-2">
        <p>Ganar, 3 puntos; empatar, 1; perder, 0. Si hay igualdad a puntos, se mira en este orden:</p>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Puntos en los partidos entre las parejas empatadas.</li>
          <li>Diferencia de sets completos.</li>
          <li>Diferencia de juegos.</li>
          <li>Sorteo, una sola vez, al acabar el grupo.</li>
        </ol>
      </div>
    </details>
  );
}
