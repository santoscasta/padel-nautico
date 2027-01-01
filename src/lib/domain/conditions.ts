/** Cambiar las condiciones de un partido ya creado. Quien tiene plaza la conserva: lo nuevo vale para quien entre después. */
import type { Ctx } from './advance';
import { need } from './rule';
import { assertOrganizer } from './commands';
import type { LevelRange } from './level';
import {
  isFull, kindFits, kindText, partnerSeat, rangeText, seatFits, SEATS, type Match, type MatchKind, type NoticeDraft, type Outcome, type Slot,
} from './match';
import { hrefOf, notify, playerIds, when } from './notices';
import { ANNOUNCE_DELAY_MS, offerSeats } from './waitlist';

export type Conditions = Readonly<{ range: LevelRange; kind: MatchKind; friendly: boolean }>;

const TEXT_PAIRS = 'Para que sea mixto, cada pareja tiene que ser de una mujer y un hombre. Cambiad antes de plaza.';

/** Cada persona, en la plaza de su género sin salir de su pareja. */
function mixedSeats(m: Match, ctx: Ctx): ReadonlyArray<Slot> {
  const moved = m.players.map((p): Slot => {
    const { gender } = ctx.person(p.memberId);
    need(gender !== 'nd', TEXT_PAIRS);
    return seatFits('mixto', p.seat, gender) ? p : { ...p, seat: partnerSeat(p.seat) };
  });
  need(SEATS.every((s) => moved.filter((p) => p.seat === s).length <= 1), TEXT_PAIRS);
  return moved;
}

type Change = Readonly<{ match: Match; notices: ReadonlyArray<NoticeDraft> }>;

/** Aplica el tipo nuevo: plazas, lista de espera y turnos. */
function withKind(m: Match, kind: MatchKind, ctx: Ctx): Change {
  need(m.waiting.every((w) => w.until === null), 'Hay una plaza guardada. Espera a que contesten para cambiar quién juega.');
  const players = kind === 'mixto' ? mixedSeats(m, ctx) : m.players;
  const out = m.waiting.filter((w) => !kindFits(kind, ctx.person(w.memberId).gender)).map((w) => w.memberId);
  const waiting = m.waiting.filter((w) => !out.includes(w.memberId)).map(({ memberId, since, until }) => (
    { memberId, since, until, ...(kind === 'mixto' && { gender: ctx.person(memberId).gender }) }));
  const changed: Match = { ...m, kind, players, waiting };
  const offered = waiting.length > 0 ? offerSeats(changed, ctx.now) : { match: changed, notices: [] };
  const told = out.map((to): NoticeDraft => ({
    to, kind: 'condiciones', mail: false, href: hrefOf(m), push: null,
    text: `El partido del ${when(m)} ahora es ${kindText[kind].toLowerCase()}. Ya no estás en la lista de espera.`,
  }));
  return { match: offered.match, notices: [...told, ...offered.notices] };
}

function changeText(before: Match, after: Match): string {
  const parts = [
    before.range.min !== after.range.min || before.range.max !== after.range.max ? rangeText(after.range) : null,
    before.kind !== after.kind ? (after.kind === 'todos' ? 'para todos' : kindText[after.kind].toLowerCase()) : null,
    before.friendly !== after.friendly ? (after.friendly ? 'amistoso' : 'cuenta para el nivel') : null,
  ].filter((p) => p !== null);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts[0];
  return `Cambia el partido del ${when(after)}: ${list}. Conservas tu plaza.`;
}

export function editConditions(m: Match, actor: string, next: Conditions, ctx: Ctx): Outcome {
  assertOrganizer(m, actor, ctx);
  const open = m.visibility === 'abierto';
  const range = open ? next.range : m.range;
  const kind = open ? next.kind : m.kind;
  const sameRange = range.min === m.range.min && range.max === m.range.max;
  if (sameRange && kind === m.kind && next.friendly === m.friendly) return { match: m, notices: [], levels: [] };
  const { match, notices } = kind === m.kind ? { match: m, notices: [] } : withKind(m, kind, ctx);
  const reopen = open && !isFull(m) && (!sameRange || kind !== m.kind);
  const after: Match = { ...match, range, friendly: next.friendly, announceAt: reopen ? ctx.now + ANNOUNCE_DELAY_MS : match.announceAt };
  const others = playerIds(m).filter((id) => id !== actor);
  return { match: after, notices: [...notify(after, others, 'condiciones', changeText(m, after), false), ...notices], levels: [] };
}
