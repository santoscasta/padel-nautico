import type { CompetitionState } from '@/lib/domain/competition/types';

type Format = CompetitionState['competition']['format'];

/** Lo que hace la app si vence el plazo de un cruce por decidir (`autoDecision`, en competition/advance.ts). */
export function unattendedText(format: Format, until: string, firstToPropose: string | null): string {
  const start = `Si nadie decide antes del ${until},`;
  if (format === 'liga') return `${start} el cruce se cierra sin jugar y ninguna pareja suma puntos.`;
  return firstToPropose
    ? `${start} gana la pareja que propuso fecha primero: ${firstToPropose}.`
    : `${start} no gana ninguna pareja, porque ninguna propuso fecha.`;
}
