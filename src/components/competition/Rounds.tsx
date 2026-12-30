'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Choice } from '@/components/ui/Choice';
import { willReplace } from '@/components/ui/Trail';
import type { RoundView } from '@/lib/competitions/view';
import { FixtureCard } from './Fixture';
import { focusRound, ROUNDS_ID } from './round-focus';

type Props = {
  competitionId: string;
  rounds: ReadonlyArray<RoundView>;
  initial: number;
  bracket: boolean;
  /** La ronda en curso, si la hay. */
  current?: number | null;
};
type PickerProps = Omit<Props, 'initial'> & { shown: RoundView; onPick: (round: string) => void };

const roundIn = (rounds: ReadonlyArray<RoundView>, asked: string | null, initial: number): RoundView | undefined =>
  rounds.find((r) => String(r.round) === asked) ?? rounds.find((r) => r.round === initial) ?? rounds[0];

function Picker({ competitionId, rounds, bracket, current = null, shown, onPick }: PickerProps) {
  return (
    <div className="flex flex-col gap-4">
      {rounds.length > 1 && (
        <Choice
          name={`ronda-${competitionId}`} legend="Ronda" hideLegend columns={bracket ? 2 : 4} value={String(shown.round)} onChange={onPick}
          options={rounds.map((r) => ({
            value: String(r.round),
            label: bracket ? r.name : <><span className="sr-only">Ronda </span><span className="cifras">{r.round}</span></>,
          }))}
        />
      )}
      <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold" data-ronda={shown.round} tabIndex={-1} aria-live="polite">
        {shown.name}{shown.round === current && <span className="banderola tono-cielo">En curso</span>}
      </h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.fixtures.map((f) => <li key={f.id}><FixtureCard competitionId={competitionId} fixture={f} bracket={bracket} /></li>)}
      </ul>
    </div>
  );
}

/** Una ronda cada vez, con selector. */
export function Rounds({ initial, ...props }: Props) {
  const [picked, setPicked] = useState(String(initial));
  const shown = roundIn(props.rounds, picked, initial);
  return shown ? <Picker {...props} shown={shown} onPick={setPicked} /> : null;
}

/** Igual, con la ronda en la dirección (`?ronda=4`): aguanta una recarga y volver desde un partido. Una por página. */
export function RoundsInUrl({ initial, ...props }: Props) {
  const asked = useSearchParams().get('ronda');
  const [seen, setSeen] = useState(asked);
  const [picked, setPicked] = useState(asked);
  const lastPick = useRef<string | null>(null);
  // La dirección manda, pero llega un instante después de elegir: hasta entonces vale lo elegido.
  if (asked !== seen) {
    setSeen(asked);
    setPicked(asked);
  }
  const shown = roundIn(props.rounds, picked, initial);
  const arrived = props.rounds.find((r) => String(r.round) === asked)?.round;

  // Quien llega por un enlace a la ronda empieza en su título; quien la elige aquí se queda en el selector.
  useEffect(() => {
    if (arrived === undefined || String(arrived) === lastPick.current) return;
    if (window.location.hash === `#${ROUNDS_ID}`) focusRound(arrived);
  }, [arrived]);

  if (!shown) return null;
  const pick = (value: string) => {
    lastPick.current = value;
    setPicked(value);
    const query = new URLSearchParams(window.location.search);
    query.set('ronda', value);
    // Sin entrada nueva: con las flechas del teclado, «Atrás» tendría que deshacer cada ronda.
    if (query.toString() !== window.location.search.slice(1)) willReplace();
    window.history.replaceState(null, '', `?${query}${window.location.hash}`);
  };
  return <Picker {...props} shown={shown} onPick={pick} />;
}
