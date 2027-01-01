/** Avísame, compañeros, silenciados y ausencias. */
import {
  ABSENCE_WINDOW_MS, absenceCount, ABSENCES_TO_WARN, canReportAbsence, TEXT_ABSENCE_CLOSED,
} from '@/lib/domain/absences';
import type { Availability } from '@/lib/domain/availability';
import { RuleError } from '@/lib/domain/commands';
import { isPlayer } from '@/lib/domain/match';
import { startOf } from '@/lib/domain/time';
import { fullName, NotFoundError, staffFor, TEXT_NO_MATCH, type Deps } from './deps';
import { playable } from './matches';

export const MAX_COMPANIONS = 30;
const NOTICES_SEEN = 500;

export async function setAvailability(deps: Deps, actor: string, value: Availability): Promise<void> {
  if (value.on) {
    await playable(deps, actor);
    if (value.slots.length === 0) throw new RuleError('Marca al menos una franja o apaga los avisos.');
  }
  await deps.store.social.setAvailability(actor, value);
}

export async function saveCompanions(deps: Deps, actor: string, ids: ReadonlyArray<string>): Promise<void> {
  const { social } = deps.store;
  const [mine, played, people] = await Promise.all([
    social.companions(actor), social.playedWith(actor, ids), deps.store.getMembers(ids),
  ]);
  const usable = people.filter((p) => p.status === 'aprobado').map((p) => p.id);
  if (ids.length === 0 || ids.some((id) => !played.includes(id) || !usable.includes(id))) {
    throw new RuleError('Solo puedes guardar a socios con los que hayas jugado.');
  }
  if (new Set([...mine, ...ids]).size > MAX_COMPANIONS) {
    throw new RuleError(`Ya has guardado a ${MAX_COMPANIONS} personas. Quita a alguien antes.`);
  }
  await social.addCompanions(actor, ids);
}

/** Marca (o, con la lista vacía, deshace) quién no vino. */
export async function reportAbsences(deps: Deps, actor: string, matchId: string, chosen: ReadonlyArray<string>): Promise<void> {
  const ids = [...new Set(chosen)];
  const now = deps.now();
  const m = await deps.store.getMatch(matchId);
  if (!m || !isPlayer(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
  if (m.players.length !== 4 || !canReportAbsence(m, actor, now)) throw new RuleError(TEXT_ABSENCE_CLOSED);
  if (ids.some((id) => id === actor || !isPlayer(m, id))) throw new RuleError('Elige a alguien de este partido.');
  const { social } = deps.store;
  const counts = () => Promise.all(ids.map(async (id) => absenceCount(await social.absencesOf(now - ABSENCE_WINDOW_MS, id), now)));
  const before = await counts();
  await social.reportAbsences(m.id, actor, ids, startOf(m));
  const after = await counts();
  const reached = ids.filter((_, i) => before[i] < ABSENCES_TO_WARN && after[i] >= ABSENCES_TO_WARN);
  await Promise.all(reached.map((id) => warnAdmins(deps, id)));
}

async function warnAdmins(deps: Deps, memberId: string): Promise<void> {
  const [person, admins] = await Promise.all([deps.store.getMember(memberId), staffFor(deps, 'socios')]);
  const text = `${fullName(person ?? undefined)} no se ha presentado a ${ABSENCES_TO_WARN} partidos en 90 días.`;
  // La dirección lleva a la persona: así se avisa una sola vez y el aviso se borra con su cuenta.
  const href = `/app/admin?seccion=socios&ausencias=1&socio=${memberId}`;
  await Promise.all(admins.filter((a) => a.id !== memberId).map(async (a) => {
    if ((await deps.store.listNotices(a.id, NOTICES_SEEN)).some((n) => n.href === href)) return;
    await deps.store.addNotice({ to: a.id, kind: 'ausencias', text, mail: false, href, push: null }, false);
  }));
}

/** Quien llama comprueba antes que `admin` administra. */
export async function dismissAbsence(deps: Deps, admin: string, matchId: string, memberId: string): Promise<void> {
  const m = await deps.store.getMatch(matchId);
  if (!m || memberId === admin || isPlayer(m, admin)) {
    throw new RuleError('No puedes decidir sobre un partido que jugaste ni sobre ti.');
  }
  await deps.store.social.dismissAbsence(matchId, memberId);
}

/** Solo se silencia a quien le ha invitado: hacerlo con cualquiera serviría para tantear quién busca partido. */
export async function setMute({ store }: Deps, actor: string, id: string, on: boolean): Promise<void> {
  const hasInvited = async () => (await store.social.hopefulFor(actor))
    .some((m) => m.invites.some((i) => i.memberId === actor && i.by === id && !i.muted));
  if (on && !(await hasInvited())) throw new RuleError('Solo puedes silenciar a quien te ha invitado.');
  await store.social.setMute(actor, id, on);
}
