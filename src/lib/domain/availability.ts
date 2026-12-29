/** «Avísame si sale un partido»: siete días por tres franjas, según la hora de inicio. */
import { WEEKDAYS_FROM_MONDAY, weekdayOf, type Clock, type Day } from './time';

export const BANDS = [
  { id: 'manana', name: 'mañana', from: '00:00', hint: 'antes de las 14:00' },
  { id: 'tarde', name: 'tarde', from: '14:00', hint: 'de 14:00 a 17:59' },
  { id: 'noche', name: 'noche', from: '18:00', hint: 'desde las 18:00' },
] as const;
export type SlotKey = `${number}-${(typeof BANDS)[number]['id']}`;
export type Availability = Readonly<{ on: boolean; slots: ReadonlyArray<SlotKey> }>;

export const ALL_SLOTS: ReadonlyArray<SlotKey> = WEEKDAYS_FROM_MONDAY.flatMap((_, d) => BANDS.map((b): SlotKey => `${d}-${b.id}`));
export const isSlot = (value: string): value is SlotKey => (ALL_SLOTS as ReadonlyArray<string>).includes(value);

export function slotOf(day: Day, time: Clock): SlotKey {
  const band = BANDS.findLast((b) => time >= b.from) ?? BANDS[0];
  return `${WEEKDAYS_FROM_MONDAY.indexOf(weekdayOf(day))}-${band.id}`;
}

function slotName(slot: SlotKey): string {
  const [day, band] = slot.split('-');
  return `${WEEKDAYS_FROM_MONDAY[Number(day)]} ${BANDS.find((b) => b.id === band)?.name}`;
}
const MAX_NAMED = 2;
/** «Te avisamos: martes noche, sábado mañana». */
export function availabilityText({ on, slots }: Availability): string {
  if (!on || slots.length === 0) return 'Avísame si sale un partido';
  if (slots.length > MAX_NAMED) return `Te avisamos en ${slots.length} franjas`;
  return `Te avisamos: ${ALL_SLOTS.filter((s) => slots.includes(s)).map(slotName).join(', ')}`;
}
