/** Recolocar en la pista a quienes ya juegan, hasta que alguien apunta el resultado. */
import type { Ctx } from './advance';
import { TEXT_FIXTURE } from './fixture-match';
import { freeSeats, isPlayer, pairsFit, partnerSeat, SEATS, slotAt, teamsFromSeats, type Gender, type Match, type Outcome, type Slot, type Teams } from './match';
import { notify, playerIds, when } from './notices';
import { need } from './rule';

/** Quién va en cada plaza, de la 1 a la 4. */
export type Positions = ReadonlyArray<string | null>;

export const canArrange = (m: Match): boolean =>
  m.fixture === null && m.players.length > 1 && (m.status === 'programado' || m.status === 'por_resultado');

const TEXT_CHANGED = 'El partido ha cambiado mientras tanto. Revisa las posiciones y vuelve a intentarlo.';

/** Las mismas personas, cada una en una sola plaza. Si no cuadra, alguien ha entrado o salido mientras tanto. */
function slotsFor(m: Match, next: Positions): ReadonlyArray<Slot> {
  const ids = next.filter((id) => id !== null);
  need(
    next.length === SEATS.length && ids.length === m.players.length && new Set(ids).size === ids.length && ids.every((id) => isPlayer(m, id)),
    TEXT_CHANGED,
  );
  return SEATS.flatMap((seat) => {
    const slot = m.players.find((p) => p.memberId === next[seat - 1]);
    return slot ? [{ ...slot, seat }] : [];
  });
}

const partnerOf = (m: Match, { seat }: Slot): string | null => slotAt(m, partnerSeat(seat))?.memberId ?? null;
const samePairs = (a: Match, b: Match): boolean =>
  a.players.every((p) => b.players.some((q) => q.memberId === p.memberId && partnerOf(a, p) === partnerOf(b, q)));

/** Las mismas dos parejas dan la misma clave, estén en el lado que estén. */
const pairKey = (t: Teams): string => [t.a, t.b].map((pair) => pair.toSorted().join()).toSorted().join('|');

function changeText(m: Match, actor: string, ctx: Ctx): string {
  const nameOf = (id: string) => ctx.person(id).name.replace(/\.$/, '');
  const teams = teamsFromSeats(m);
  const who = ctx.person(actor).name;
  if (!teams) return `${who} ha cambiado las posiciones del partido del ${when(m)}.`;
  const pair = ([x, y]: readonly [string, string]) => `${nameOf(x)} y ${nameOf(y)}`;
  return `${who} ha cambiado las parejas del ${when(m)}: ${pair(teams.a)} contra ${pair(teams.b)}.`;
}

/** `seen`: cómo estaban cuando se empezó a cambiarlas, para no pisar el cambio de otro. */
export function arrangeSeats(m: Match, actor: string, next: Positions, ctx: Ctx, seen: Positions | null = null): Outcome {
  need(isPlayer(m, actor), 'Solo pueden hacerlo quienes juegan el partido.');
  need(m.fixture === null, TEXT_FIXTURE);
  need(m.status !== 'propuesto' && m.status !== 'discutido' && m.status !== 'en_revision' && m.status !== 'cerrado', 'El resultado ya está apuntado: las posiciones no se pueden cambiar.');
  need(canArrange(m), 'Este partido ya no se puede cambiar.');
  need(seen === null || SEATS.every((s) => (slotAt(m, s)?.memberId ?? null) === seen[s - 1]), TEXT_CHANGED);
  const players = slotsFor(m, next);
  if (players.every((p) => slotAt(m, p.seat)?.memberId === p.memberId)) return { match: m, notices: [], levels: [] };
  need(pairsFit(m.kind, next.map((id): Gender | null => (id === null ? null : ctx.person(id).gender))), 'En un mixto, cada pareja es de una mujer y un hombre.');
  const moved: Match = { ...m, players };
  const teams = teamsFromSeats(m);
  const isSame = samePairs(m, moved);
  const isKnown = m.formerTeams.some((t) => teams && pairKey(t) === pairKey(teams));
  const match: Match = isSame || isKnown || !teams ? moved : { ...moved, formerTeams: [...m.formerTeams, teams] };
  const hosts = m.waiting.filter((w) => w.by && w.until !== null).flatMap((w) => players.find((p) => p.memberId === w.by) ?? []);
  need(hosts.every((h) => freeSeats(match).includes(partnerSeat(h.seat))), 'Hay una plaza guardada para la pareja de uno de vosotros. Déjala libre a su lado.');
  const others = isSame ? [] : playerIds(m).filter((id) => id !== actor);
  return { match, notices: notify(match, others, 'posiciones', changeText(match, actor, ctx), false), levels: [] };
}
