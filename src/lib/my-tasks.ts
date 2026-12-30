import 'server-only';
import { cache } from 'react';
import { fixtureTasksFor } from '@/components/competition/Placed';
import { levelOf } from '@/lib/domain/level';
import type { Deps } from '@/lib/service/deps';
import type { Member } from '@/lib/store/types';
import { isPending, myTasks } from '@/lib/view/my-tasks';

/** Hasta cuántos avisos se mira si ya están resueltos. */
const RECENT = 100;

/** Lo pendiente de quien mira y los partidos de los que sale. Portada, Mis partidos y Avisos leen de aquí. */
export const tasksOfMember = cache(async (deps: Deps, me: Member) => {
  const { store } = deps;
  const now = deps.now();
  const [fixtures, mine, hopeful, reported] = await Promise.all([
    fixtureTasksFor(deps, me.id), store.listForMember(me.id), store.social.hopefulFor(me.id), store.social.absencesBy(me.id),
  ]);
  const who = { id: me.id, elo: me.elo, level: me.elo === null ? null : levelOf(me.elo), gender: me.gender };
  return { mine, hopeful, who, now, tasks: myTasks({ mine, hopeful, excused: reported.map((a) => a.matchId), fixtures, who, now }) };
});

/** Avisos sin leer. Los que pedían algo ya resuelto o vencido no cuentan: no queda nada que mirar. */
export const unreadOf = cache(async (deps: Deps, me: Member): Promise<number> => {
  const total = await deps.store.countUnread(me.id);
  if (total === 0) return 0;
  const [{ tasks }, notices] = await Promise.all([tasksOfMember(deps, me), deps.store.listNotices(me.id, RECENT)]);
  return total - notices.filter((n) => n.readAt === null && isPending(n, tasks) === false).length;
});
