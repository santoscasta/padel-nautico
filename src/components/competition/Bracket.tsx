import type { RoundView } from '@/lib/competitions/view';
import { FixtureCard } from './Fixture';

/** El cuadro entero, de izquierda a derecha. Solo desde 1024 px; por debajo se usa `Rounds`. */
export function Bracket({ competitionId, rounds }: { competitionId: string; rounds: ReadonlyArray<RoundView> }) {
  return (
    <div className="cuadro" tabIndex={0} role="group" aria-label="Cuadro del torneo">
      {rounds.map((r) => (
        <section key={r.round} className="cuadro-ronda" aria-labelledby={`cuadro-${r.round}`}>
          <h3 id={`cuadro-${r.round}`} data-ronda={r.round} tabIndex={-1} className="font-semibold">{r.name}</h3>
          <ol className="cuadro-cruces">
            {r.fixtures.map((f) => (
              <li key={f.id} className="cuadro-cruce"><FixtureCard competitionId={competitionId} fixture={f} bracket compact /></li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
