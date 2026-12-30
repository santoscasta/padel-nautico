/** Mensajes del partido. Solo los leen y los escriben sus jugadores. */
import { CHAT_QUIET_MS, chatClosed, chatHref, cleanMessage } from '@/lib/domain/chat';
import { isPlayer, type Match } from '@/lib/domain/match';
import { notify, playerIds, when } from '@/lib/domain/notices';
import { RuleError } from '@/lib/domain/rule';
import { NotFoundError, TEXT_NO_MATCH, type Deps } from './deps';
import { inTurn } from './in-turn';

/** Como mucho un aviso sin leer por persona y partido: el nuevo ocupa el lugar del anterior. */
async function tellOthers({ store, now }: Deps, m: Match, author: string): Promise<void> {
  const unread = await store.chat.unread(m.id);
  const justTold = unread.filter((u) => now() - u.since < CHAT_QUIET_MS).map((u) => u.memberId);
  const to = playerIds(m).filter((id) => id !== author && !justTold.includes(id));
  if (to.length === 0) return;
  await store.chat.dropUnread(m.id, to);
  const drafts = notify(m, to, 'chat', `Mensajes nuevos en tu partido del ${when(m)}.`, false);
  await Promise.all(drafts.map((d) => store.addNotice({ ...d, href: chatHref(m) }, false)));
}

/** A quien ya no está en el partido no le debe sonar un mensaje que no puede leer. El cambio ya está guardado: esto no lo deshace. */
export async function hushLeavers({ store }: Deps, before: Match, after: Match): Promise<void> {
  const gone = playerIds(before).filter((id) => after.status === 'cancelado' || !isPlayer(after, id));
  if (gone.length === 0) return;
  await store.chat.dropUnread(after.id, gone).catch((e: unknown) => console.error('[mensajes]', e instanceof Error ? e.message : 'no se pudo retirar el aviso'));
}

export async function sendMessage(deps: Deps, actor: string, matchId: string, raw: string): Promise<void> {
  const text = cleanMessage(raw);
  await inTurn(`mensajes:${matchId}`, async () => {
    const m = await deps.store.getMatch(matchId);
    if (!m || !isPlayer(m, actor)) throw new NotFoundError(TEXT_NO_MATCH);
    const closed = chatClosed(m, deps.now());
    if (closed) throw new RuleError(closed);
    await deps.store.chat.post({ matchId, memberId: actor, text, at: deps.now() });
    // El mensaje ya está guardado: si falla el aviso, decir que no se ha enviado haría que se repitiera.
    await tellOthers(deps, m, actor).catch((e: unknown) => console.error('[mensajes]', e instanceof Error ? e.message : 'no se pudo avisar'));
  });
}

export const markChatRead = ({ store }: Deps, actor: string, matchId: string): Promise<void> => store.chat.markRead(matchId, actor);
