import { chatClosed } from '@/lib/domain/chat';
import type { Match } from '@/lib/domain/match';
import { clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { shortName } from '@/lib/service/deps';
import type { ChatMessage } from '@/lib/store/types';
import type { People } from './match-view';

export type ChatLine = Readonly<{ id: string; name: string; mine: boolean; when: string; text: string }>;
export type ChatView = Readonly<{
  lines: ReadonlyArray<ChatLine>;
  /** Por qué ya no se puede escribir. */
  closed: string | null;
  isNew: boolean;
  /** Texto del enlace que lleva a los mensajes desde lo alto de la ficha. */
  summary: string;
}>;
type Input = Readonly<{ match: Match; messages: ReadonlyArray<ChatMessage>; people: People; viewerId: string; now: number; isNew: boolean }>;

function summaryOf(count: number, isNew: boolean): string {
  if (isNew) return 'Mensajes nuevos';
  if (count === 0) return 'Escribir a los jugadores';
  return count === 1 ? '1 mensaje' : `${count} mensajes`;
}

/** Los mensajes de un partido para uno de sus jugadores. Null si ya no se puede escribir y nadie escribió. */
export function chatView({ match, messages, people, viewerId, now, isNew }: Input): ChatView | null {
  const closed = chatClosed(match, now);
  if (closed && messages.length === 0) return null;
  const today = dayOf(now);
  const when = (at: number) => (dayOf(at) === today ? clockOf(at) : `${dayShort(dayOf(at))}, ${clockOf(at)}`);
  const lines = messages.map(({ id, memberId, text, at }) => {
    const mine = memberId === viewerId;
    return { id, mine, name: mine ? 'Tú' : shortName(people.get(memberId)), when: when(at), text };
  });
  return { lines, closed, isNew, summary: summaryOf(lines.length, isNew) };
}
