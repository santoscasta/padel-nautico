/**
 * Plazos del partido. `advance` aplica, en orden, todo lo que haya vencido hasta `now`.
 * Los cambios de estado se aplican siempre; los recordatorios que llegan muy tarde se descartan.
 */
import { formatLevelFine } from './level';
import {
  awaiting, isFull, type Gender, RESPONSE_MS, RESULT_WINDOW_MS, REVIEW_MS,
  type Match, type NoticeDraft, type Outcome, type Proposal,
  responders,
} from './match';
import { hopefulIds, notify, playerIds, when } from './notices';
import { rate, type LevelChange } from './rating';
import { scoreText, winnerOf } from './score';
import { endTurns, expireOffers, seatsFor, waitSteps } from './waitlist';
import { addDays, BOOKING_REMINDER_MS, bookingOpensAt, HOUR, instant, MINUTE, momentText, startOf } from './time';

export type Person = Readonly<{ id: string; name: string; elo: number; rated: number; gender: Gender }>;
export type Ctx = Readonly<{
  now: number;
  person: (id: string) => Person;
  /** Administradores en activo. */
  admins: ReadonlyArray<string>;
  /** A quién le viene bien este partido, si toca proponerlo. `sound` es falso si hoy ya ha recibido bastantes. */
  interested?: ReadonlyArray<Readonly<{ id: string; sound: boolean }>>;
}>;

/** Un recordatorio que llega más tarde que esto ya no dice la verdad. */
const REMINDER_GRACE = 3 * HOUR;
/** Los que siguen siendo ciertos más tarde aguantan hasta la siguiente tarea diaria. */
const LONG_GRACE = 25 * HOUR;

export { hrefOf, notify, playerIds, when } from './notices';

export const holderReminder = (m: Match, ctx: Ctx): string =>
  m.court.state === 'reservada' && m.court.holderId
    ? ` La reserva sigue a nombre de ${ctx.person(m.court.holderId).name} Se anula por teléfono hasta 8 horas antes.`
    : '';

/** Un amistoso guarda el tanteo y nada más. */
function closeFriendly(m: Match, final: Proposal): Outcome {
  const match: Match = { ...m, status: 'cerrado', final };
  const notices = [...final.teams.a, ...final.teams.b].flatMap((id) => notify(match, [id], 'resultado',
    `Resultado confirmado: ${scoreText(final.sets, final.teams.b.includes(id))}. Era amistoso: tu nivel no cambia.`, false));
  return { match, notices, levels: [] };
}

export function closeWith(m: Match, final: Proposal, ctx: Ctx): Outcome {
  if (m.friendly) return closeFriendly(m, final);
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

/** Sin acuerdo decide un administrador, salvo en un amistoso, que se queda sin resultado. */
export function toReview(m: Match, at: number, ctx: Ctx): Outcome {
  if (m.friendly) return withoutResult(m);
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
  if (!isFull(m) && m.fixture) {
    const four = [...m.fixture.teams.a, ...m.fixture.teams.b];
    return notify(m, four, 'falta_gente', `Para mañana a las ${m.time} falta que conteste alguien de vuestro cruce.`, true);
  }
  if (!isFull(m)) {
    const extra = m.court.state === 'reservada'
      ? ' Si vais a anular la reserva, es por teléfono hasta 8 horas antes.' : '';
    return notify(m, playerIds(m), 'falta_gente', `Para mañana a las ${m.time} aún falta gente. Comparte el partido.${extra}`, true);
  }
  return m.court.state === 'reservada'
    ? notify(m, playerIds(m), 'listo', `Mañana juegas a las ${m.time} en la pista ${m.court.number}.`, true)
    : notify(m, playerIds(m), 'falta_pista', `Mañana jugáis a las ${m.time} y no hay ninguna pista apuntada.`, true);
}

const ANNOUNCE_LEAD_MS = 90 * MINUTE;
/** «Avísame»: se propone una sola vez a cada persona. */
function announce(m: Match, ctx: Ctx): Outcome {
  const match: Match = { ...m, announceAt: null };
  const open = m.visibility === 'abierto' && !m.fixture && seatsFor(m, null) > 0 && startOf(m) - ctx.now >= ANNOUNCE_LEAD_MS;
  if (!open) return { match, notices: [], levels: [] };
  const skip = [...playerIds(m), ...hopefulIds(m), ...m.known];
  const targets = (ctx.interested ?? []).filter((t) => !skip.includes(t.id));
  const missing = 4 - m.players.length;
  const text = `Sale un partido para ti: ${when(m)}. ${missing === 1 ? 'Falta 1' : `Faltan ${missing}`}.`;
  return {
    match: { ...match, known: [...m.known, ...targets.map((t) => t.id)] },
    notices: targets.flatMap((t) => notify(match, [t.id], 'avisame', text, false).map((n) => (t.sound ? n : { ...n, push: null }))),
    levels: [],
  };
}

function plazaSteps(m: Match): ReadonlyArray<Step> {
  const { expireAt, lastCallAt } = waitSteps(m);
  return [
    ...(expireAt === null ? [] : [change(expireAt, (ctx) => ({ ...expireOffers(m, ctx.now), levels: [] }))]),
    ...(lastCallAt === null ? [] : [change(lastCallAt, () => ({ ...endTurns(m), levels: [] }))]),
    ...(m.announceAt === null ? [] : [change(m.announceAt, (ctx) => announce(m, ctx))]),
  ];
}

/** Al empezar o cancelarse ya nadie espera. */
export const closeSeats = (m: Match): Match => ({ ...m, waiting: [], missed: [], announceAt: null });

function startMatch(before: Match): Outcome {
  const m = closeSeats(before);
  if (isFull(m)) return { match: { ...m, status: 'por_resultado' }, notices: [], levels: [] };
  const match: Match = { ...m, status: 'cancelado', reason: 'No llegasteis a cuatro.' };
  // En un cruce avisa la competición: hay que buscar otra fecha.
  if (m.fixture) return { match, notices: [], levels: [] };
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
              `La reserva para el ${when(m)} ya está abierta. Resérvala y apúntala en Pádel Náutico.`, false), m)]
          : []),
        reminder(instant(addDays(m.day, -1), '20:00'), () => dayBeforeNotice(m), m),
        ...plazaSteps(m),
        change(start, () => startMatch(m)),
      ];
    case 'por_resultado':
      return [
        // En un amistoso no hace falta: no se insiste.
        ...(m.friendly ? [] : [reminder(start + 90 * MINUTE, () => notify(m, playerIds(m), 'apuntar', '¿Cómo quedó el partido? Apunta el resultado.', false), m, LONG_GRACE)]),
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
