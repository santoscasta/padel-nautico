import { chatClosed } from '@/lib/domain/chat';
import type { Match } from '@/lib/domain/match';
import { capital, clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { shortName } from '@/lib/service/deps';
import type { ChatMessage } from '@/lib/store/types';
import { faceOf, type FaceView, type People } from './match-view';

/** Lo que alguien escribe seguido va junto; pasado este rato, el nombre y la hora vuelven a salir. */
const TOGETHER_MS = 5 * 60_000;

export type ChatLine = Readonly<{
  id: string; name: string; face: FaceView; mine: boolean; time: string; text: string;
  /** Rótulo del día, solo en su primer mensaje. */
  day: string | null;
  /** Abre un grupo: lleva la cara, el nombre y la hora. */
  first: boolean;
}>;
export type ChatView = Readonly<{
  lines: ReadonlyArray<ChatLine>;
  /** Por qué ya no se puede escribir. */
  closed: string | null;
  isNew: boolean;
  /** Texto del enlace que lleva a los mensajes desde lo alto de la ficha. */
  summary: string;
  /** Lo último que ha escrito otra persona. */
  preview: string | null;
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
  const nameOf = (id: string) => (id === viewerId ? 'Tú' : shortName(people.get(id)));
  const today = dayOf(now);
  const lines = messages.map(({ id, memberId, text, at }, i): ChatLine => {
    const before = messages[i - 1];
    const newDay = !before || dayOf(before.at) !== dayOf(at);
    return {
      id, text, mine: memberId === viewerId, name: nameOf(memberId), face: faceOf(people.get(memberId)), time: clockOf(at),
      day: !newDay ? null : dayOf(at) === today ? 'Hoy' : capital(dayShort(dayOf(at))),
      first: newDay || before.memberId !== memberId || at - before.at > TOGETHER_MS,
    };
  });
  const latest = messages.findLast((x) => x.memberId !== viewerId);
  return { lines, closed, isNew, summary: summaryOf(lines.length, isNew), preview: latest ? `${nameOf(latest.memberId)}: ${latest.text}` : null };
}
