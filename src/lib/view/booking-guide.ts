/** Qué marcar en el Área de Socios. No admite enlaces directos a un día, así que Pádel Náutico lo dice paso a paso. */
import { dayShort, MATCH_MINUTES, plusMinutes, type Clock, type Day } from '@/lib/domain/time';

export const bookingSteps = ({ day, time }: Readonly<{ day: Day; time: Clock }>): ReadonlyArray<string> => [
  'Entra con tu cuenta de socio.',
  'Ve a «Reserva de espacios», «Club Náutico Sevilla» y «Pádel».',
  `Elige el ${dayShort(day)} y pulsa «Continuar».`,
  `Marca un hueco verde de ${time} a ${plusMinutes(time, MATCH_MINUTES)}, pulsa «Reservar» y termina el pago.`,
];
