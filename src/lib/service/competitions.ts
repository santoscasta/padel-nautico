/**
 * Guardar y poner al día las competiciones. El partido de un cruce y su competición se guardan por separado: si uno de los
 * dos falla, la siguiente puesta al día lo repara leyendo el estado del partido.
 */
import { holderReminder, nextAt } from '@/lib/domain/advance';
import { advanceCompetition } from '@/lib/domain/competition/advance';
import { fixtureById, playersOf, step } from '@/lib/domain/competition/base';
import { cancelDate } from '@/lib/domain/competition/fixtures';
import { followMatch, isOrphan } from '@/lib/domain/competition/match-link';
import { draftsOf } from '@/lib/domain/competition/notice-text';
import type { CompetitionState, Ctx, Notice, Step } from '@/lib/domain/competition/types';
import { removeMember } from '@/lib/domain/competition/withdraw';
import { endFixtureMatch, REASON_DROPPED } from '@/lib/domain/fixture-match';
import type { Match, NoticeDraft } from '@/lib/domain/match';
import { RuleError } from '@/lib/domain/rule';
import { MINUTE } from '@/lib/domain/time';
import { NotFoundError, shortName, staffFor, type Deps } from './deps';
import { command, settle } from './matches';

const MAX_TRIES = 5;
const DUE_BATCH = 20;
const RUNNING_LIMIT = 200;
/** Entre crear el partido y apuntarlo en su cruce pasa un instante: a los recién creados no se les toca. */
const ORPHAN_AFTER_MS = 2 * MINUTE;
const REASON_CHANGED = 'Ha cambiado el cruce.';
export const TEXT_NO_COMPETITION = 'No encontramos esta competición.';
const TEXT_BUSY = 'Alguien ha cambiado la competición a la vez. Inténtalo otra vez.';

/** Un paso y, si viene de un partido, cuál: de ahí sale lo que hay que contar al descartar una fecha. */
type Told = Readonly<{ step: Step; match: Match | null }>;
export type Options = Readonly<{
  /** Quien lo provoca: no recibe los avisos. */
  actor?: string | null;
  /** Por qué se cancelan los partidos pendientes. */
  reason?: string;
}>;

const logged = (e: unknown): void => console.error('[competiciones]', e instanceof Error ? e.message : 'desconocido');

export async function contextOf(deps: Deps): Promise<Ctx> {
  return { now: deps.now(), admins: (await staffFor(deps, 'torneos')).map((a) => a.id) };
}

/** A quien juega el cruce no le toca decidirlo; si no hay nadie más, se le avisa igual. */
function audience(s: CompetitionState, n: Notice): Notice {
  if (n.kind !== 'por_decidir') return n;
  const players = playersOf(s, fixtureById(s, n.data.fixtureId));
  const others = n.to.filter((id) => !players.includes(id));
  return others.length > 0 ? { ...n, to: others } : n;
}

async function worded(deps: Deps, told: ReadonlyArray<Told>): Promise<ReadonlyArray<NoticeDraft>> {
  if (told.every((t) => t.step.notices.length === 0)) return [];
  const ids = told.flatMap(({ step: { state }, match }) => [
    ...state.pairs.flatMap((p) => p.players), match?.court.holderId ?? null,
  ]).filter((id): id is string => id !== null);
  const people = new Map((await deps.store.getMembers([...new Set(ids)])).map((m) => [m.id, m]));
  const nameOf = (id: string): string => shortName(people.get(id));
  const noteOf = (m: Match): string => {
    const person = (id: string) => ({ id, name: nameOf(id), elo: 0, rated: 0, gender: 'nd' as const });
    const why = m.reason && m.reason !== REASON_DROPPED ? ` Motivo: ${m.reason}` : '';
    return `${holderReminder(m, { now: 0, admins: [], person })}${why}`;
  };
  return told.flatMap(({ step: { state, notices }, match }) =>
    draftsOf(state, notices.map((n) => audience(state, n)), { nameOf, dateNote: match ? noteOf(match) : '' }));
}

/** Cancela partidos que ya no hacen falta. Si alguno falla, queda suelto y lo recoge `settleCompetitions`. */
async function endMatches(deps: Deps, ids: ReadonlyArray<string>, { actor = null, reason = REASON_CHANGED }: Options) {
  const results = await Promise.allSettled(ids.map((id) =>
    command(deps, id, actor, (m, ctx) => endFixtureMatch(m, reason, actor, ctx))));
  for (const r of results) if (r.status === 'rejected') logged(r.reason);
}

async function save(deps: Deps, before: CompetitionState, told: ReadonlyArray<Told>, options: Options): Promise<boolean> {
  const last = told[told.length - 1].step.state;
  const ok = await deps.store.competitions.save({
    state: last, expected: before.competition.version, notices: await worded(deps, told),
  });
  if (ok) await endMatches(deps, [...new Set(told.flatMap((t) => t.step.cancelMatches))], options);
  return ok;
}

/** Lo que cuentan sus partidos y, después, los plazos vencidos. */
function pending(state: CompetitionState, matches: ReadonlyArray<Match>, cause: Cause | null, ctx: Ctx): ReadonlyArray<Told> {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const told = liveIds(state).reduce<ReadonlyArray<Told>>((all, id) => {
    const from = all.at(-1)?.step.state ?? state;
    const match = byId.get(id) ?? null;
    const by = cause?.matchId === id ? cause.actor : null;
    const next = match ? followMatch(from, match, by, ctx) : cancelDate(from, id, null, ctx);
    return next.state === from ? all : [...all, { step: next, match }];
  }, []);
  const due = advanceCompetition(told.at(-1)?.step.state ?? state, ctx);
  return due ? [...told, { step: due, match: null }] : told;
}

type Cause = Readonly<{ matchId: string; actor: string | null }>;
const liveIds = (s: CompetitionState): ReadonlyArray<string> =>
  (s.competition.status === 'en_juego'
    ? s.fixtures.flatMap((f) => (f.status === 'con_fecha' && f.matchId ? [f.matchId] : []))
    : []);

/** Lee la competición y le aplica todo lo pendiente. Se puede repetir sin efecto. */
export async function catchUp(deps: Deps, id: string, cause: Cause | null = null): Promise<CompetitionState> {
  for (let i = 0; i < MAX_TRIES; i += 1) {
    const state = await deps.store.competitions.get(id);
    if (!state) throw new NotFoundError(TEXT_NO_COMPETITION);
    const matches = await deps.store.competitions.matches(liveIds(state));
    const late = matches.filter((m) => (nextAt(m) ?? Infinity) <= deps.now());
    if (late.length > 0) {
      // Al ponerse al día, cada partido se lo cuenta a la competición: hay que volver a leerla.
      for (const m of late) await settle(deps, m);
      continue;
    }
    const told = pending(state, matches, cause, await contextOf(deps));
    if (told.length === 0) return state;
    await save(deps, state, told, {});
  }
  throw new RuleError(TEXT_BUSY);
}

/** Pone al día la competición, aplica la orden y guarda. Si otro se adelanta, vuelve a empezar. */
export async function update(
  deps: Deps, id: string, run: (s: CompetitionState, ctx: Ctx) => Step | Promise<Step>, options: Options = {},
): Promise<CompetitionState> {
  for (let i = 0; i < MAX_TRIES; i += 1) {
    const state = await catchUp(deps, id);
    const out = await run(state, await contextOf(deps));
    if (out.state === state) return state;
    if (await save(deps, state, [{ step: out, match: null }], options)) return out.state;
  }
  throw new RuleError(TEXT_BUSY);
}

/** El partido ya está guardado: si esto falla, no se deshace; se repara en la siguiente puesta al día. */
export async function followFixture(deps: Deps, m: Match, actor: string | null): Promise<void> {
  if (!m.fixture) return;
  try {
    await catchUp(deps, m.fixture.competitionId, { matchId: m.id, actor });
  } catch (e: unknown) {
    logged(e);
  }
}

async function dropOrphan(deps: Deps, m: Match): Promise<void> {
  if (!m.fixture || m.createdAt >= deps.now() - ORPHAN_AFTER_MS) return;
  if (isOrphan(await deps.store.competitions.get(m.fixture.competitionId), m)) await endMatches(deps, [m.id], {});
}

/** Aplica plazos vencidos y repara lo que se quedó a medias. Devuelve cuántas cosas había. */
export async function settleCompetitions(deps: Deps): Promise<number> {
  const { competitions } = deps.store;
  const [due, drifted] = await Promise.all([
    competitions.listDue(deps.now(), DUE_BATCH), competitions.drifted(deps.now() - ORPHAN_AFTER_MS),
  ]);
  const ids = new Set([...due, ...drifted.flatMap((m) => (m.fixture ? [m.fixture.competitionId] : []))]);
  for (const r of await Promise.allSettled([...ids].map((id) => catchUp(deps, id)))) if (r.status === 'rejected') logged(r.reason);
  for (const r of await Promise.allSettled(drifted.map((m) => dropOrphan(deps, m)))) if (r.status === 'rejected') logged(r.reason);
  return due.length + drifted.length;
}

/** Quien se suspende o borra su cuenta sale de sus parejas. A su pareja no se le dice por qué. */
export async function leaveCompetitions(deps: Deps, memberId: string, cause: 'suspendido' | 'borrado'): Promise<void> {
  const running = await deps.store.competitions.list(['inscripcion', 'en_juego'], RUNNING_LIMIT);
  for (const { competition, pairs } of running) {
    if (!pairs.some((p) => p.players.includes(memberId))) continue;
    await update(deps, competition.id, (s, ctx) => {
      const out = removeMember(s, memberId, cause, ctx);
      const hidden = out.notices.map((n) => (n.kind === 'pareja_retirada' ? { ...n, data: { ...n.data, by: null } } : n));
      return step(out.state, hidden, out.cancelMatches);
    }, { actor: memberId, reason: 'Una pareja se ha retirado.' });
  }
}
