/**
 * Plazos del partido. `advance` aplica, en orden, todo lo que haya vencido hasta `now`.
 * Los cambios de estado se aplican siempre; los recordatorios que llegan muy tarde se descartan.
 */
import { formatLevelFine } from './level';
import {
  awaiting, isFull, RESPONSE_MS, RESULT_WINDOW_MS, REVIEW_MS,
  type Match, type NoticeDraft, type Outcome, type Proposal,
  responders,
} from './match';
import { pushFor } from './notice-push';
import { rate, type LevelChange } from './rating';
import { scoreText, winnerOf } from './score';
import { addDays, BOOKING_REMINDER_MS, bookingOpensAt, dayShort, HOUR, instant, MINUTE, momentText, startOf } from './time';

export type Person = Readonly<{ id: string; name: string; elo: number; rated: number }>;
export type Ctx = Readonly<{
  now: number;
  person: (id: string) => Person;
  /** Administradores en activo. */
  admins: ReadonlyArray<string>;
}>;

/** Un recordatorio que llega más tarde que esto ya no dice la verdad. */
const REMINDER_GRACE = 3 * HOUR;
/** Los que siguen siendo ciertos más tarde aguantan hasta la siguiente tarea diaria. */
const LONG_GRACE = 25 * HOUR;

export const when = (m: Match): string => `${dayShort(m.day)}, ${m.time}`;
export const hrefOf = (m: Match): string => `/app/partidos/${m.id}`;
export const playerIds = (m: Match): ReadonlyArray<string> => m.players.map((p) => p.memberId);

export function notify(
  m: Match,
  to: ReadonlyArray<string>,
  kind: string,
  text: string,
  mail: boolean,
): ReadonlyArray<NoticeDraft> {
  return [...new Set(to)].map((id) => ({ to: id, kind, text, mail, href: hrefOf(m), push: pushFor(kind, m) }));
}

export const holderReminder = (m: Match, ctx: Ctx): string =>
  m.court.state === 'reservada' && m.court.holderId
    ? ` La reserva sigue a nombre de ${ctx.person(m.court.holderId).name} Se anula por teléfono hasta 8 horas antes.`
    : '';

export function closeWith(m: Match, final: Proposal, ctx: Ctx): Outcome {
  const rated = (id: string) => ctx.person(id);
  const levels: ReadonlyArray<LevelChange> = rate(
    final.teams.a.map(rated), final.teams.b.map(rated), winnerOf(final.sets),
  );
  const match: Match = { ...m, status: 'cerrado', final };
  const notices = levels.flatMap((c) => {
    const flip = final.teams.b.includes(c.memberId);
    const move = c.outcome === 'empata'
      ? 'Tu nivel no cambia.'
      : `Tu nivel pasa de ${formatLevelFine(c.before)} a ${formatLevelFine(c.after)}.`;
    return notify(match, [c.memberId], 'resultado', `Resultado confirmado: ${scoreText(final.sets, flip)}. ${move}`, false);
  });
  return { match, notices, levels };
}

export function toReview(m: Match, at: number, ctx: Ctx): Outcome {
  const match: Match = { ...m, status: 'en_revision', reviewAt: at };
  const text = `No hay acuerdo en el resultado del ${when(m)}. Decidirá un administrador.`;
  const admins = ctx.admins.filter((id) => !playerIds(m).includes(id));
  return {
    match,
    notices: [
      ...notify(match, playerIds(m), 'revision', text, true),
      ...notify(match, admins, 'revision_admin', text, true).map((n) => ({ ...n, href: '/app/admin?seccion=resultados' })),
    ],
    levels: [],
  };
}

export function withoutResult(m: Match, silent = false): Outcome {
  const match: Match = { ...m, status: 'sin_resultado' };
  const text = `El partido del ${when(m)} se queda sin resultado. No cambia el nivel.`;
  return { match, notices: silent ? [] : notify(match, playerIds(m), 'sin_resultado', text, false), levels: [] };
}

type Step = Readonly<{ at: number; reminder: boolean; grace: number; run: (ctx: Ctx) => Outcome }>;

const reminder = (at: number, notices: (ctx: Ctx) => ReadonlyArray<NoticeDraft>, m: Match, grace = REMINDER_GRACE): Step => ({
  at, reminder: true, grace, run: (ctx) => ({ match: m, notices: notices(ctx), levels: [] }),
});
const change = (at: number, run: (ctx: Ctx) => Outcome): Step => ({ at, reminder: false, grace: 0, run });

function dayBeforeNotice(m: Match): ReadonlyArray<NoticeDraft> {
  if (!isFull(m)) {
    const extra = m.court.state === 'reservada'
      ? ' Si vais a anular la reserva, es por teléfono hasta 8 horas antes.' : '';
    return notify(m, playerIds(m), 'falta_gente', `Para mañana a las ${m.time} aún falta gente. Comparte el partido.${extra}`, true);
  }
  return m.court.state === 'reservada'
    ? notify(m, playerIds(m), 'listo', `Mañana juegas a las ${m.time} en la pista ${m.court.number}.`, true)
    : notify(m, playerIds(m), 'falta_pista', `Mañana jugáis a las ${m.time} y no hay ninguna pista apuntada.`, true);
}

function startMatch(m: Match): Outcome {
  if (isFull(m)) return { match: { ...m, status: 'por_resultado' }, notices: [], levels: [] };
  const match: Match = { ...m, status: 'cancelado', reason: 'No llegasteis a cuatro.' };
  return {
    match,
    notices: notify(match, playerIds(m), 'cancelado', `El partido del ${when(m)} se ha cancelado porque no llegasteis a cuatro.`, false),
    levels: [],
  };
}

function steps(m: Match): ReadonlyArray<Step> {
  const start = startOf(m);
  switch (m.status) {
    case 'programado':
      return [
        ...(m.court.state !== 'reservada'
          ? [reminder(bookingOpensAt(m.day) - BOOKING_REMINDER_MS, () => notify(m, [m.bookerId], 'reserva',
              `Esta noche a las 00:00 se abre la reserva para el ${when(m)}. Te toca reservar la pista.`, true), m)]
          : []),
        ...(m.court.state === 'sin_reservar'
          ? [reminder(instant(addDays(m.day, -1), '08:00'), () => notify(m, [m.bookerId], 'reserva_abierta',
              `La reserva para el ${when(m)} ya está abierta. Resérvala y apúntala en Pala.`, false), m)]
          : []),
        reminder(instant(addDays(m.day, -1), '20:00'), () => dayBeforeNotice(m), m),
        change(start, () => startMatch(m)),
      ];
    case 'por_resultado':
      return [
        reminder(start + 90 * MINUTE, () => notify(m, playerIds(m), 'apuntar', '¿Cómo quedó el partido? Apunta el resultado.', false), m, LONG_GRACE),
        change(start + RESULT_WINDOW_MS, () => withoutResult(m, true)),
      ];
    case 'propuesto':
    case 'discutido': {
      const wait = awaiting(m);
      if (!wait) return [];
      return [
        reminder(wait.until - RESPONSE_MS / 2, () => notify(m, responders(m), 'responder',
          `Responde al resultado del ${when(m)} antes del ${momentText(wait.until)}.`, true), m, LONG_GRACE),
        change(wait.until, (ctx) => m.status === 'propuesto' && m.proposal
          ? closeWith(m, m.proposal, ctx)
          : toReview(m, wait.until, ctx)),
      ];
    }
    case 'en_revision':
      return [change((m.reviewAt ?? m.tickedAt) + REVIEW_MS, () => withoutResult(m))];
    default:
      return [];
  }
}

const nextStep = (m: Match): Step | null =>
  steps(m)
    .filter((s) => !s.reminder || s.at > m.tickedAt)
    .reduce<Step | null>((first, s) => (!first || s.at < first.at ? s : first), null);

/** Próximo instante en que el partido tendrá algo que hacer solo, o null. */
export const nextAt = (m: Match): number | null => nextStep(m)?.at ?? null;

/** Devuelve null si no había nada vencido. */
export function advance(start: Match, ctx: Ctx): Outcome | null {
  let match = start;
  let notices: ReadonlyArray<NoticeDraft> = [];
  let levels: ReadonlyArray<LevelChange> = [];
  let changed = false;
  for (let step = nextStep(match); step && step.at <= ctx.now; step = nextStep(match)) {
    const stale = step.reminder && ctx.now - step.at > step.grace;
    const out = stale ? { match, notices: [], levels: [] } : step.run(ctx);
    match = { ...out.match, tickedAt: Math.max(match.tickedAt, step.at) };
    notices = [...notices, ...out.notices];
    levels = [...levels, ...out.levels];
    changed = true;
  }
  return changed ? { match, notices, levels } : null;
}
