/** Redacción y destinatarios de los avisos de un partido. */
import type { Match, NoticeDraft } from './match';
import { pushFor } from './notice-push';
import { dayShort } from './time';

export const when = (m: Match): string => `${dayShort(m.day)}, ${m.time}`;
export const hrefOf = (m: Match): string => `/app/partidos/${m.id}`;
export const playerIds = (m: Match): ReadonlyArray<string> => m.players.map((p) => p.memberId);
/** Quienes no juegan pero están pendientes de una plaza: en espera, o invitados que no han contestado. */
export const hopefulIds = (m: Match): ReadonlyArray<string> => [
  ...m.waiting.filter((w) => !w.muted).map((w) => w.memberId),
  ...m.invites.filter((i) => i.answer === null && !i.muted).map((i) => i.memberId),
];

export function notify(
  m: Match, to: ReadonlyArray<string>, kind: string, text: string, mail: boolean,
): ReadonlyArray<NoticeDraft> {
  return [...new Set(to)].map((id) => ({ to: id, kind, text, mail, href: hrefOf(m), push: pushFor(kind, m, id) }));
}
