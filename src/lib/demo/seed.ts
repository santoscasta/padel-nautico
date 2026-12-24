/** Club inventado para enseñar y probar la app en local. Personas ficticias y correos @example.com. */
import type { Deps } from '@/lib/service/deps';
import { eloOf } from '@/lib/domain/level';
import type { Gender, Seat } from '@/lib/domain/match';
import { addDays, dayOf, DAY_MS, HOUR, instant } from '@/lib/domain/time';
import * as matches from '@/lib/service/matches';
import * as seats from '@/lib/service/seats';
import * as social from '@/lib/service/social';
import { seedCompetitions } from './competitions';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';

export const demoId = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Seed = readonly [first: string, last: string, gender: Gender, tenths: number, rated: number];
const PEOPLE: ReadonlyArray<Seed> = [
  ['Marta', 'Robles', 'mujer', 35, 14], ['Jaime', 'Lozano', 'hombre', 36, 4], ['Ana', 'Peral', 'mujer', 31, 22],
  ['Luis', 'Vega', 'hombre', 34, 12], ['Carmen', 'Salas', 'mujer', 42, 31], ['Pablo', 'Nieto', 'hombre', 38, 7],
  ['Inés', 'Campos', 'mujer', 33, 10], ['Diego', 'Fuentes', 'hombre', 45, 40], ['Maximiliano', 'Fernández', 'hombre', 37, 2],
  ['Lucía', 'Ortega', 'mujer', 29, 9], ['Raúl', 'Bravo', 'hombre', 32, 16], ['Elena', 'Duarte', 'mujer', 36, 11],
];
export const DEMO_LOGINS = [
  { id: demoId(1), label: 'Marta, socia' },
  { id: demoId(4), label: 'Luis, administrador' },
  { id: demoId(99), label: 'Una persona nueva' },
] as const;

function member([firstName, lastName, gender, tenths, rated]: Seed, i: number, now: number): Member {
  return {
    id: demoId(i + 1), status: 'aprobado', firstName, lastName, memberNumber: `D-${100 + i}`, gender,
    email: i === 3 ? 'admin@example.com' : `socio${i + 1}@example.com`, elo: eloOf(tenths), rated, played: rated + 1,
    won: Math.round(rated * 0.55), mail: true, photo: null, reason: null,
    requestedAt: now - 60 * DAY_MS, decidedAt: now - 59 * DAY_MS,
  };
}

async function seed(): Promise<MemoryStore> {
  const real = Date.now();
  let shift = -5 * DAY_MS;
  const clock = () => Date.now() + shift;
  const store = new MemoryStore(clock);
  const deps: Deps = { store, now: clock, adminEmails: ['admin@example.com'] };
  const today = dayOf(real);
  const goTo = (ms: number) => { shift = ms - Date.now(); };

  for (const [i, p] of PEOPLE.entries()) await store.insertMember(member(p, i, real));
  for (const [i, name] of [['Nuria', 'Santos'], ['Óscar', 'Medina']].entries()) {
    await store.insertMember({
      ...member([name[0], name[1], 'nd', 30, 0], 40 + i, real), status: 'pendiente', elo: null, played: 0, won: 0,
      memberNumber: 'D-140', requestedAt: real - (i + 2) * HOUR, decidedAt: null,
    });
  }

  type Plan = Readonly<{ day: number; time: string; who: ReadonlyArray<number>; court?: number }> &
    Partial<Pick<matches.NewMatch, 'visibility' | 'range' | 'kind'>>;
  const make = async ({ day, time, who, court, ...rest }: Plan) => {
    const m = await matches.createMatch(deps, demoId(who[0]), {
      day: addDays(today, day), time, visibility: 'abierto', range: 'amplio', kind: 'todos', ...rest, court: null,
    });
    for (const [i, id] of who.slice(1).entries()) await matches.joinMatch(deps, demoId(id), m.id, (i + 2) as Seat, m.code);
    if (court) {
      goTo(instant(addDays(today, day - 1), '09:00'));
      await matches.setCourt(deps, demoId(who[0]), m.id, court, demoId(who[0]));
    }
    return m;
  };
  const teams = (w: ReadonlyArray<number>) => ({
    a: [demoId(w[0]), demoId(w[1])] as const, b: [demoId(w[2]), demoId(w[3])] as const,
  });

  const won = await make({ day: -4, time: '19:30', who: [1, 3, 4, 7], court: 2 });
  goTo(instant(addDays(today, -4), '21:00'));
  await matches.proposeResult(deps, demoId(1), won.id, teams([1, 3, 4, 7]), [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 4, b: 2 }]);
  await matches.answerResult(deps, demoId(4), won.id, 'confirmar');

  const disputed = await make({ day: -3, time: '18:00', who: [6, 11, 12, 1], court: 1 });
  goTo(instant(addDays(today, -3), '20:00'));
  await matches.proposeResult(deps, demoId(6), disputed.id, teams([6, 11, 12, 1]), [{ a: 6, b: 2 }, { a: 7, b: 5 }]);
  await matches.counterResult(deps, demoId(12), disputed.id, teams([6, 11, 12, 1]), [{ a: 6, b: 2 }, { a: 5, b: 7 }]);
  await matches.answerResult(deps, demoId(6), disputed.id, 'rechazar');

  await social.reportAbsences(deps, demoId(6), disputed.id, [demoId(11)]);
  await social.reportAbsences(deps, demoId(12), disputed.id, [demoId(11)]);

  const yesterday = await make({ day: -1, time: '19:30', who: [2, 6, 1, 12], court: 3 });
  goTo(instant(addDays(today, -1), '21:15'));
  await matches.proposeResult(deps, demoId(2), yesterday.id, teams([2, 6, 1, 12]), [{ a: 6, b: 3 }, { a: 4, b: 6 }, { a: 3, b: 3 }]);

  shift = 0;
  await matches.settleDue(deps);
  await make({ day: 1, time: '19:30', who: [1, 3, 2] });
  await make({ day: 1, time: '18:00', who: [5, 8, 6, 9] });
  await make({ day: 2, time: '10:30', who: [2, 9, 11] });
  await make({ day: 2, time: '12:00', who: [12, 7], kind: 'femenino' });
  await make({ day: 2, time: '19:30', who: [8, 5], range: 'parecido' });
  await make({ day: 2, time: '19:30', who: [6] });
  const full = await make({ day: 3, time: '12:00', who: [4, 10, 2, 7] });
  await seats.waitForSeat(deps, demoId(1), full.id, null);
  const dropped = await make({ day: 6, time: '19:30', who: [5, 8, 6, 9], range: 'cualquiera' });
  await seats.waitForSeat(deps, demoId(1), dropped.id, null);
  await matches.leaveMatch(deps, demoId(9), dropped.id);
  await social.saveCompanions(deps, demoId(1), [demoId(3), demoId(4), demoId(2)]);
  await social.saveCompanions(deps, demoId(2), [demoId(1)]);
  await matches.createMatch(deps, demoId(2), {
    day: addDays(today, 4), time: '19:30', visibility: 'privado', range: 'cualquiera', kind: 'todos', court: null, invite: [demoId(1)],
  });
  await make({ day: 5, time: '19:30', who: [3], range: 'cualquiera' });
  await seedCompetitions({ deps, person: demoId, goTo });
  shift = 0;
  return store;
}

const shared = globalThis as { palaDemo?: Promise<MemoryStore> };
export const demoStore = (): Promise<MemoryStore> => (shared.palaDemo ??= seed());
