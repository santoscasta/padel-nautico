/** Lo que enseña el enlace de un partido antes de abrirlo. Lo ve cualquiera que lo reciba: dice el nivel de quienes juegan, pero no quiénes son. */
import { seatGender, type Match, type Seat, type StatusTag } from '@/lib/domain/match';
import { dayShort, startOf } from '@/lib/domain/time';
import { heldUntil } from '@/lib/domain/waitlist';
import { levelText, matchView, type People } from './match-view';

/** `text`: el nivel de quien la ocupa, o lo que se lee en la plaza vacía. */
export type PreviewSeat = Readonly<{ state: 'ocupada' | 'libre' | 'guardada'; text: string }>;
export type Preview = Readonly<{
  title: string; details: ReadonlyArray<string>; day: string; time: string; end: string; tag: StatusTag;
  seats: ReadonlyArray<PreviewSeat>;
}>;

const capital = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export function previewOf(m: Match, people: People, now: number): Preview | null {
  if (m.status !== 'programado' || m.fixture || now >= startOf(m)) return null;
  const v = matchView(m, people, '');
  const day = capital(dayShort(m.day));
  const isHeld = heldUntil(m) !== null;
  const empty = (n: Seat): PreviewSeat => {
    if (isHeld) return { state: 'guardada', text: 'Guardada' };
    if (!v.mixed) return { state: 'libre', text: 'Libre' };
    return { state: 'libre', text: seatGender(n) === 'mujer' ? 'Mujer' : 'Hombre' };
  };
  return {
    title: `${day} a las ${v.time} · ${v.tag.text}`,
    details: [v.range, v.kind === 'Todos' ? null : v.kind, v.friendly ? 'Amistoso' : 'Puntuable', v.court?.text].filter((d): d is string => Boolean(d)),
    day, time: v.time, end: v.end, tag: v.tag,
    seats: v.seats.map((s, i) => (s ? { state: 'ocupada', text: levelText(s) } : empty((i + 1) as Seat))),
  };
}
