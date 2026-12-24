'use client';
import { useState } from 'react';
import { Choice } from '@/components/ui/Choice';
import type { RoundView } from '@/lib/competitions/view';
import { FixtureCard } from './Fixture';

type Props = { competitionId: string; rounds: ReadonlyArray<RoundView>; initial: number; bracket: boolean };

/** Una ronda cada vez, con selector. */
export function Rounds({ competitionId, rounds, initial, bracket }: Props) {
  const [picked, setPicked] = useState(String(initial));
  const shown = rounds.find((r) => String(r.round) === picked) ?? rounds[0];
  if (!shown) return null;
  return (
    <div className="flex flex-col gap-4">
      {rounds.length > 1 && (
        <Choice
          name={`ronda-${competitionId}`} legend="Ronda" hideLegend columns={bracket ? 2 : 4} value={String(shown.round)} onChange={setPicked}
          options={rounds.map((r) => ({
            value: String(r.round),
            label: bracket ? r.name : <><span className="sr-only">Ronda </span><span className="cifras">{r.round}</span></>,
          }))}
        />
      )}
      <h3 className="font-semibold" aria-live="polite">{shown.name}</h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.fixtures.map((f) => <li key={f.id}><FixtureCard competitionId={competitionId} fixture={f} bracket={bracket} /></li>)}
      </ul>
    </div>
  );
}
