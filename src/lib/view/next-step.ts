/** Qué puede hacer ahora mismo quien mira la ficha: una sola acción principal, o un texto. */
import { formatTenths, isAnyLevel } from '@/lib/domain/level';
import { awaiting, canBookCourt, canSeal, isFull, isPlayer, responders, resultOpensAt, type Match } from '@/lib/domain/match';
import { bookingOpensAt, clockOf, momentText } from '@/lib/domain/time';

export type NextStep =
  | Readonly<{ do: 'unirse' | 'compartir' | 'reservar-pista' | 'apuntar-pista' | 'cambiar-hora' | 'resultado'; text?: string }>
  /** `accept` es falso si solo puede decir que no: las parejas han cambiado y no es un rival de verdad. */
  | Readonly<{ do: 'confirmar' | 'responder'; text: string; accept: boolean }>
  | Readonly<{ do: 'bloqueado' | 'nada'; text: string }>;

const say = (text: string): NextStep => ({ do: 'nada', text });

function scheduled(m: Match, me: string, now: number, block: string | null): NextStep {
  if (!isPlayer(m, me)) return block ? { do: 'bloqueado', text: block } : { do: 'unirse' };
  if (m.court.state === 'no_conseguida' && m.organizerId === me) return { do: 'cambiar-hora' };
  if (!isFull(m)) return { do: 'compartir' };
  if (m.court.state === 'reservada') {
    return say('Todo listo. Llegad con tiempo: si el titular no aparece en 10 minutos, se anula la pista.');
  }
  if (canBookCourt(m, now)) {
    return { do: m.bookerId === me && m.court.state === 'sin_reservar' ? 'reservar-pista' : 'apuntar-pista' };
  }
  return say(`Partido completo. La reserva se abre el ${momentText(bookingOpensAt(m.day))}.`);
}

const whyNotSeal = (m: Match, me: string): string => (responders(m).includes(me)
  ? 'Las parejas no coinciden y nadie puede aceptar esta versión. '
  : 'Las parejas han cambiado, así que tiene que responder la otra persona que jugó contra quien lo apuntó. ');

export function nextStepFor(m: Match, me: string, now: number, block: string | null): NextStep {
  const inside = isPlayer(m, me);
  switch (m.status) {
    case 'programado': return scheduled(m, me, now, block);
    case 'por_resultado':
      if (now < resultOpensAt(m)) {
        return say(inside ? `Podrás apuntar el resultado a partir de las ${clockOf(resultOpensAt(m))}.` : 'Este partido se está jugando.');
      }
      return inside ? { do: 'resultado' } : say('Este partido ya se ha jugado. Falta apuntar el resultado.');
    case 'propuesto':
    case 'discutido': {
      const wait = awaiting(m);
      if (!inside) return say('El resultado está por confirmar.');
      if (!wait?.ids.includes(me)) return say('Esperando a que la otra pareja responda.');
      const until = `Si nadie responde antes del ${momentText(wait.until)}`;
      const accept = canSeal(m, me);
      const why = accept ? '' : whyNotSeal(m, me);
      return m.status === 'propuesto'
        ? { do: 'confirmar', accept, text: `${why}${until}, se dará por confirmado.` }
        : { do: 'responder', accept, text: `${why}${until}, decidirá un administrador.` };
    }
    case 'en_revision': return say('No hay acuerdo. Lo está revisando un administrador.');
    case 'cerrado': return say('');
    case 'sin_resultado': return say('Este partido se quedó sin resultado.');
    case 'cancelado': return say(m.reason ? `Partido cancelado. ${m.reason}` : 'Partido cancelado.');
  }
}

/** Partidos en los que alguien espera algo de esta persona. */
export function isMyTurn(m: Match, me: string, now: number): boolean {
  if (m.status === 'por_resultado') return now >= resultOpensAt(m);
  if (m.status === 'programado') {
    return m.court.state === 'sin_reservar' && m.bookerId === me && canBookCourt(m, now);
  }
  return responders(m).includes(me);
}

export function shareText(m: Match, day: string, link: string): string {
  const missing = 4 - m.players.length;
  const parts = [
    `Pádel en el Náutico, ${day} a las ${m.time}.`,
    missing > 0 ? (missing === 1 ? 'Falta 1.' : `Faltan ${missing}.`) : '',
    m.visibility === 'abierto' ? rangeSentence(m) : '',
    `Apúntate aquí: ${link}`,
  ];
  return parts.filter(Boolean).join(' ');
}

const rangeSentence = ({ range }: Match): string => (isAnyLevel(range)
  ? 'Cualquier nivel.'
  : `Nivel de ${formatTenths(range.min)} a ${formatTenths(range.max)}.`);
