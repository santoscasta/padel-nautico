/** Administración → Resumen: por qué se va la gente. Solo el mes, para no señalar a nadie. */
import { LEAVE_REASONS, type LeaveReason } from '@/lib/domain/farewell';
import { startOf, ZONE } from '@/lib/domain/time';
import type { Store } from '@/lib/store/types';
import { bars, type Bar } from './summary';

export type LeaveView = Readonly<{
  total: number;
  /** De lo más repetido a lo menos. */
  bars: ReadonlyArray<Bar>;
  comments: ReadonlyArray<Readonly<{ key: string; reason: string; text: string; when: string }>>;
}>;

const SHOWN = 20;
const MONTH = new Intl.DateTimeFormat('es-ES', { timeZone: ZONE, month: 'long', year: 'numeric' });

export async function leaveView({ farewells }: Pick<Store, 'farewells'>): Promise<LeaveView> {
  const all = await farewells.reasons();
  const counted = (Object.keys(LEAVE_REASONS) as LeaveReason[])
    .map((id) => [LEAVE_REASONS[id], all.filter((a) => a.reason === id).length] as const)
    .filter(([, n]) => n > 0).toSorted((a, b) => b[1] - a[1]);
  return {
    total: all.length,
    bars: bars(counted),
    comments: all.flatMap((a, i) => (a.comment === null ? [] : [{
      key: String(i), reason: LEAVE_REASONS[a.reason], text: a.comment, when: MONTH.format(startOf({ day: a.day, time: '12:00' })),
    }])).slice(0, SHOWN),
  };
}
