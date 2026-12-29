'use client';
import { joinNames } from '@/lib/view/text';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Minus, Plus } from 'lucide-react';
import { sendResult } from '@/app/actions/matches';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { useAct } from '@/components/ui/useAct';
import type { Teams } from '@/lib/domain/match';
import { competitionScoreError } from '@/lib/domain/competition/standings';
import { isFinishedSet, scoreError, winnerOf, type SetScore, type Side } from '@/lib/domain/score';
import type { SeatView } from '@/lib/view/match-view';

type Props = {
  matchId: string; me: string; teams: Teams; sets: ReadonlyArray<SetScore> | null; counter: boolean; players: ReadonlyArray<SeatView>;
  friendly: boolean;
  /** Partido de un cruce: las parejas no se cambian y, en torneo, tiene que haber ganador. */
  fixture?: Readonly<{ decisive: boolean }> | null;
};
const MAX_GAMES = 7;
const EMPTY: SetScore = { a: 0, b: 0 };
const clean = (n: number) => Math.max(0, Math.min(MAX_GAMES, Number.isFinite(n) ? Math.trunc(n) : 0));

/** Los sets del final que nadie ha tocado no se jugaron. */
function withoutEmptyEnd(sets: ReadonlyArray<SetScore>): ReadonlyArray<SetScore> {
  const last = sets.findLastIndex((s) => s.a + s.b > 0);
  return last < 0 ? sets.slice(0, 1) : sets.slice(0, last + 1);
}

function Games({ set, who, value, onChange }: { set: number; who: string; value: number; onChange: (n: number) => void }) {
  const step = 'grid size-12 flex-none place-items-center rounded-campo border-[1.5px] border-borde bg-blanco hover:bg-niebla disabled:border-linea disabled:text-tinta-suave';
  const label = `set ${set}, ${who}`;
  return (
    <div className="flex max-w-full flex-[1_1_9.5rem] flex-col items-center gap-2">
    <span className="text-center text-menor text-tinta-suave" aria-hidden="true">{who}</span>
    <div className="flex items-center gap-1.5">
      <button type="button" className={step} onClick={() => onChange(clean(value - 1))} disabled={value === 0} aria-label={`Quitar un juego, ${label}`}><Minus aria-hidden="true" size={20} /></button>
      <input
        className="cifras h-12 w-10 min-w-0 rounded-campo text-center text-hora" inputMode="numeric" aria-label={`Juegos, ${label}`}
        value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(clean(Number(e.target.value.slice(-1))))}
      />
      <button type="button" className={step} onClick={() => onChange(clean(value + 1))} disabled={value === MAX_GAMES} aria-label={`Sumar un juego, ${label}`}><Plus aria-hidden="true" size={20} /></button>
    </div>
    </div>
  );
}

type PartnerProps = {
  open: boolean; onClose: () => void; partner: string | null; onChoose: (id: string) => void; others: ReadonlyArray<SeatView>;
};

function PartnerSheet({ open, onClose, partner, onChoose, others }: PartnerProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const value = picked ?? partner;
  return (
    <Sheet open={open} onClose={() => { setPicked(null); onClose(); }} title="¿Quién jugó contigo?">
      <Choice
        name="pareja" legend="¿Quién jugó contigo?" hideLegend value={value} onChange={setPicked}
        options={others.map((p) => ({ value: p.memberId, label: p.name }))}
      />
      <button type="button" className="boton boton-principal" onClick={() => { if (value) onChoose(value); setPicked(null); }}>Cambiar parejas</button>
    </Sheet>
  );
}

export function ResultForm({ matchId, me, teams: firstTeams, sets: firstSets, counter, players, friendly, fixture = null }: Props) {
  const [teams, setTeams] = useState(firstTeams);
  const [sets, setSets] = useState<ReadonlyArray<SetScore>>(firstSets ?? [EMPTY, EMPTY]);
  const [pairing, setPairing] = useState(false);
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useAct();

  const nameOf = (id: string) => (id === me ? 'Tú' : players.find((p) => p.memberId === id)?.name ?? '');
  const pair = (side: Side) => joinNames(teams[side].map(nameOf));
  const real = withoutEmptyEnd(sets);
  const problem = fixture ? competitionScoreError(fixture.decisive ? 'torneo' : 'liga', real) : scoreError(real);
  const winner = problem ? null : winnerOf(real);
  const change = (i: number, side: Side, n: number) => setSets((all) => all.map((s, j) => (j === i ? { ...s, [side]: n } : s)));
  const played = (s: SetScore) => s.a + s.b > 0;

  const mySide: Side = teams.a.includes(me) ? 'a' : 'b';
  const partner = teams[mySide].find((id) => id !== me) ?? null;
  const choosePartner = (id: string) => {
    const rest = players.map((p) => p.memberId).filter((p) => p !== me && p !== id);
    setTeams({ a: [me, id], b: [rest[0], rest[1]] });
    if (mySide === 'b') setSets((all) => all.map(({ a, b }) => ({ a: b, b: a })));
    setPairing(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!problem) run(() => sendResult(matchId, { teams, sets: [...real] }, counter));
  };

  return (
    <>
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <section className="tarjeta p-4" aria-label="Parejas">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-semibold">
          <p>{pair('a')}</p><span className="h-10 w-[3px] bg-cesped" aria-hidden="true" /><p>{pair('b')}</p>
        </div>
        {!fixture && <button type="button" className="enlace mx-auto mt-2 block min-h-12" onClick={() => setPairing(true)}>Cambiar parejas</button>}
      </section>

      <div className="flex flex-col gap-4">
        {sets.map((s, i) => (
          <fieldset key={i} className="tarjeta min-w-0 px-2 py-4 sm:px-4">
            <legend className="sr-only">Set {i + 1}</legend>
            <p className="mb-2 flex flex-wrap justify-between gap-2 px-1 font-semibold" aria-hidden="true">
              Set {i + 1}{played(s) && !isFinishedSet(s) && i === sets.length - 1 && <span className="text-tinta-suave">Sin terminar</span>}
            </p>
            <div className="flex flex-wrap items-end justify-around gap-y-5">
              <Games set={i + 1} who={pair('a')} value={s.a} onChange={(n) => change(i, 'a', n)} />
              <Games set={i + 1} who={pair('b')} value={s.b} onChange={(n) => change(i, 'b', n)} />
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-3">
          {sets.length < 3 && <button type="button" className="boton boton-secundario" onClick={() => setSets([...sets, EMPTY])}>Añadir set</button>}
          {sets.length > 1 && <button type="button" className="boton boton-secundario" onClick={() => setSets(sets.slice(0, -1))}>Quitar set</button>}
        </div>
        <p className="text-menor text-tinta-suave">{fixture?.decisive
          ? 'Tiene que haber ganador. Si acabáis igualados, jugad un último juego y apúntalo.'
          : 'Si se acabó el tiempo, deja el último set como estaba.'}</p>
      </div>

      <p role="status" className="cifras min-h-8 text-seccion">
        {!problem && (winner ? (winner === mySide ? `Ganáis tú y ${nameOf(partner ?? '')}` : `Ganan ${pair(winner)}`) : friendly ? 'Empate' : 'Empate: no moverá el nivel')}
      </p>
      {tried && <ErrorText>{problem}</ErrorText>}
      {error && <><ErrorText>{error}</ErrorText><Link href={`/app/partidos/${matchId}`} className="enlace">Ver el partido</Link></>}
      {friendly && <p>Es amistoso: el nivel no cambia.</p>}
      <p>{counter
        ? `La otra pareja tendrá que aceptarla. Si no hay acuerdo, ${friendly ? 'el partido se queda sin resultado' : 'decidirá un administrador'}.`
        : 'La otra pareja tiene 48 horas para confirmarlo.'}</p>
      <button className="boton boton-principal" disabled={pending}>{pending ? 'Enviando…' : counter ? 'Enviar mi versión' : 'Enviar resultado'}</button>

    </form>
    <PartnerSheet
      open={pairing} onClose={() => setPairing(false)} partner={partner} onChoose={choosePartner}
      others={players.filter((p) => !p.isMe)}
    />
    </>
  );
}
