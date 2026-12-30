/** Todo lo que alguien espera de quien mira, con lo más urgente delante. */
import { joinBlock } from '@/lib/domain/access';
import { awaiting, isPlayer, type Joiner, type Match } from '@/lib/domain/match';
import { capital, dayShort } from '@/lib/domain/time';
import { seatsFor, waiterOf } from '@/lib/domain/waitlist';
import type { FixtureTask } from '@/lib/competitions/summary';
import { isMyTurn, offerFor } from './next-step';
import { limitFrom } from './text';

/** `match`: el partido del que habla, si es de uno. `soon`: caduca o se la puede llevar otro. */
export type MyTask = Readonly<{ id: string; href: string; text: string; detail: string; match: string | null; soon: boolean }>;
type Input = Readonly<{
  /** Partidos en los que juega. */
  mine: ReadonlyArray<Match>;
  /** Partidos donde espera plaza o le invitan. */
  hopeful: ReadonlyArray<Match>;
  /** Partidos en los que ya ha dicho que alguien no vino. */
  excused: ReadonlyArray<string>;
  fixtures: ReadonlyArray<FixtureTask>;
  who: Joiner; now: number;
}>;

export const whenOf = (m: Match): string => `${capital(dayShort(m.day))}, ${m.time}`;

function turnText(m: Match): string {
  if (m.status === 'programado') return 'Reserva la pista y apúntala';
  if (m.status === 'por_resultado') return 'Apunta el resultado';
  return awaiting(m) && m.status === 'propuesto' ? 'Confirma el resultado' : 'Responde a la otra versión';
}

const taskFor = (m: Match, text: string, extra = '', soon = false): MyTask =>
  ({ id: m.id, href: `/app/partidos/${m.id}`, text, detail: `${whenOf(m)}${extra}`, match: m.id, soon });

/** Reparte los partidos con esperanza: plaza guardada, plaza suelta, invitación o solo en espera. */
export function hopesOf({ mine, hopeful, who, now }: Pick<Input, 'mine' | 'hopeful' | 'who' | 'now'>) {
  const canEnter = (m: Match) => joinBlock(m, who, { now, hasLink: false, busyThatDay: mine.some((x) => x.day === m.day) }) === null;
  const turns = hopeful.filter((m) => offerFor(m, who.id) === 'turno');
  const open = hopeful.filter((m) => !turns.includes(m) && waiterOf(m, who.id) && seatsFor(m, who.id) > 0 && canEnter(m));
  const invites = hopeful.filter((m) => offerFor(m, who.id) === 'invitacion' && !open.includes(m) && canEnter(m));
  const waiting = hopeful.filter((m) => !turns.includes(m) && !open.includes(m) && waiterOf(m, who.id));
  return { turns, open, invites, waiting };
}

export function myTasks(input: Input): ReadonlyArray<MyTask> {
  const { mine, excused, fixtures, who, now } = input;
  const { turns, open, invites } = hopesOf(input);
  // Quien ha dicho que alguien no vino ya no tiene que apuntar el resultado.
  const due = mine.filter((m) => isPlayer(m, who.id) && isMyTurn(m, who.id, now) && !(m.status === 'por_resultado' && excused.includes(m.id)));
  const booking = due.filter((m) => m.status === 'programado');
  return [
    ...turns.map((m) => taskFor(m, 'Tienes plaza: contesta', ` · Hasta ${limitFrom(waiterOf(m, who.id)?.until ?? 0, now)}`, true)),
    ...open.map((m) => taskFor(m, 'Hay una plaza libre: entra quien llegue antes', '', true)),
    ...booking.map((m) => taskFor(m, turnText(m))),
    ...due.filter((m) => !booking.includes(m)).map((m) => taskFor(m, turnText(m))),
    ...fixtures.map((f): MyTask => ({ id: f.id, href: f.href, text: f.text, detail: f.title, match: null, soon: false })),
    ...invites.map((m) => taskFor(m, 'Te invitan a un partido')),
  ];
}
