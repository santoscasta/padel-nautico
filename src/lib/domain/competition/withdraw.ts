/** Retiradas de parejas y cancelación de la competición. */
import {
  chain, isOpen, membersOf, need, notice, pairById, patchCompetition, patchPair, step,
} from './base';
import { resolve, settle } from './settle';
import type { CompetitionState, Ctx, Pair, Step } from './types';

const REASON_MAX = 200;

const inCompetition = (p: Pair): boolean => p.status !== 'retirada';
const running = (s: CompetitionState): boolean =>
  s.competition.status === 'inscripcion' || s.competition.status === 'en_juego';

/** Entra la reserva que antes aceptó. */
function promote(s: CompetitionState): Step {
  const [next] = s.pairs.filter((p) => p.status === 'reserva')
    .sort((a, b) => (a.acceptedAt ?? 0) - (b.acceptedAt ?? 0));
  if (!next) return step(s);
  const state = patchPair(s, next.id, { status: 'inscrita' });
  return step(state, notice(state, 'pareja_inscrita', membersOf(state, [next.id]), { pairId: next.id }));
}

/** Menos de la mitad de sus partidos jugados: no cuenta ninguno. */
function annuls(s: CompetitionState, pairId: string): boolean {
  if (s.competition.format !== 'liga') return false;
  const own = s.fixtures.filter((f) => f.home === pairId || f.away === pairId);
  const played = own.filter((f) => f.status === 'jugado' || (isOpen(f) && f.reported)).length;
  return played * 2 < own.length;
}

/** Retira la pareja y aplica las consecuencias. `by` es null si no lo decide nadie. */
function retire(s: CompetitionState, pair: Pair, by: string | null, ctx: Ctx): Step {
  const { status } = s.competition;
  const annulled = status === 'en_juego' && pair.status === 'inscrita' && annuls(s, pair.id);
  const state = patchPair(s, pair.id, { status: 'retirada', inviteCode: null, retiredAt: ctx.now, annulled });
  // Una propuesta sin aceptar no es pareja todavía: solo se entera quien la hizo.
  const told = pair.status === 'propuesta' ? [pair.proposedBy] : pair.players;
  const out = step(state, notice(state, 'pareja_retirada', told, { pairId: pair.id, by }, by));
  if (status === 'en_juego') return chain(out, (next) => settle(next, ctx.now));
  return pair.status === 'inscrita' ? chain(out, promote) : out;
}

export function withdrawPair(s: CompetitionState, pairId: string, actor: string, ctx: Ctx): Step {
  need(running(s), 'La competición ya ha terminado.');
  const pair = s.pairs.find((p) => p.id === pairId && inCompetition(p));
  need(pair !== undefined, 'Esa pareja ya no está en la competición.');
  const found = pair as Pair;
  need(found.players.includes(actor) || ctx.admins.includes(actor), 'Solo puede retirarse la propia pareja.');
  return retire(s, found, actor, ctx);
}

/** Con la cuenta borrada, lo apuntado tampoco sigue: esos cruces los gana la otra pareja. */
function forfeit(s: CompetitionState, pairId: string, at: number): Step {
  return s.fixtures
    .filter((f) => isOpen(f) && f.reported && (f.home === pairId || f.away === pairId))
    .reduce((out, f) => chain(out, (state) => {
      const rival = f.home === pairId ? f.away : f.home;
      const gone = pairById(state, rival)?.status === 'retirada';
      return resolve(state, f, gone ? null : rival, at);
    }), step(s));
}

/** Suspensión o borrado de cuenta: fuera de todas sus parejas. */
export function removeMember(
  s: CompetitionState,
  memberId: string,
  cause: 'suspendido' | 'borrado',
  ctx: Ctx,
): Step {
  if (!running(s)) return step(s);
  return s.pairs.filter((p) => p.players.includes(memberId)).reduce((out, { id }) => chain(out, (state) => {
    const base = cause === 'borrado' ? forfeit(state, id, ctx.now) : step(state);
    return chain(base, (next) => {
      const pair = pairById(next, id) as Pair;
      // La competición puede haber terminado con la retirada de otra de sus parejas.
      if (!running(next)) return step(next);
      return inCompetition(pair) ? retire(next, pair, memberId, ctx) : settle(next, ctx.now);
    });
  }), step(s));
}

export function cancel(s: CompetitionState, reason: string, actor: string | null): Step {
  const state = patchCompetition(s, { status: 'cancelada', reason });
  const enrolled = s.pairs.filter(inCompetition).map((p) => p.id);
  const live = s.fixtures.filter((f) => isOpen(f) && f.matchId !== null);
  const cleared: CompetitionState = {
    ...state,
    fixtures: state.fixtures.map((f) => (live.some((x) => x.id === f.id)
      ? { ...f, status: 'sin_fecha', matchId: null, matchAt: null, reported: false } : f)),
  };
  return step(
    cleared,
    notice(cleared, 'competicion_cancelada', membersOf(cleared, enrolled), { reason }, actor),
    live.map((f) => f.matchId as string),
  );
}

export function cancelCompetition(s: CompetitionState, reason: string, actor: string, _ctx: Ctx): Step {
  need(running(s), 'La competición ya ha terminado.');
  const text = reason.trim();
  need(text.length > 0 && text.length <= REASON_MAX, 'Escribe el motivo (hasta 200 letras).');
  return cancel(s, text, actor);
}
