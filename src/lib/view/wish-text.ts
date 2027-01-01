import type { WishView } from '@/lib/service/wishes';

const ENOUGH = 3;
/** Estado de un día de «Quiero jugar». Nunca dice quién es la otra gente. */
export function wishText({ people, hours, playing }: WishView): string {
  if (playing) return 'Ya tienes un partido ese día.';
  if (people === 0) return 'Aún no hay nadie más. Te avisamos cuando seáis cuatro.';
  const count = people === 1 ? 'Hay 1 persona más de tu nivel.' : `Hay ${people} personas más de tu nivel.`;
  if (people < ENOUGH) return `${count} Te avisamos cuando seáis cuatro.`;
  return hours.length === 0 ? 'Hay gente, pero no queda ninguna hora a la que proponerlo.' : `${count} Al proponerlo, guardamos plaza a tres.`;
}
