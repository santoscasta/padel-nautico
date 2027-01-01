/** Club inventado para enseñar y probar la app en local. Personas ficticias y correos @example.com. */
import type { Deps } from '@/lib/service/deps';
import { eloOf } from '@/lib/domain/level';
import type { Gender, Seat } from '@/lib/domain/match';
import type { MemberRole } from '@/lib/domain/roles';
import { addDays, dayOf, DAY_MS, HOUR, instant } from '@/lib/domain/time';
import { sendMessage } from '@/lib/service/chat';
import { answerFarewell } from '@/lib/service/farewell';
import * as matches from '@/lib/service/matches';
import * as members from '@/lib/service/members';
import * as seats from '@/lib/service/seats';
import * as wishes from '@/lib/service/wishes';
import * as social from '@/lib/service/social';
import { demoId } from './ids';
import { seedCompetitions } from './competitions';
import { seedHistory } from './history';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';

type Seed = readonly [first: string, last: string, gender: Gender, tenths: number, rated: number];
const PEOPLE: ReadonlyArray<Seed> = [
  ['Marta', 'Robles', 'mujer', 35, 14], ['Jaime', 'Lozano', 'hombre', 36, 4], ['Ana', 'Peral', 'mujer', 31, 22],
  ['Luis', 'Vega', 'hombre', 34, 12], ['Carmen', 'Salas', 'mujer', 42, 31], ['Pablo', 'Nieto', 'hombre', 38, 7],
  ['Inés', 'Campos', 'mujer', 33, 10], ['Diego', 'Fuentes', 'hombre', 45, 40], ['Maximiliano', 'Fernández', 'hombre', 37, 2],
  ['Lucía', 'Ortega', 'mujer', 29, 9], ['Raúl', 'Bravo', 'hombre', 32, 16], ['Elena', 'Duarte', 'mujer', 36, 11],
  ['Sergio', 'Prieto', 'hombre', 40, 18], ['Rocío', 'Luna', 'mujer', 39, 15], ['Andrés', 'Gil', 'hombre', 30, 8],
  ['Paula', 'Cano', 'mujer', 28, 6], ['Hugo', 'Marín', 'hombre', 43, 25], ['Clara', 'Rey', 'mujer', 41, 19],
  ['Tomás', 'Soler', 'hombre', 27, 5], ['Irene', 'Pardo', 'mujer', 26, 12],
];
export const DEMO_LOGINS = [
  { id: demoId(1), label: 'Marta, socia' },
  { id: demoId(4), label: 'Luis, superadministrador' },
  { id: demoId(8), label: 'Diego, administrador' },
  { id: demoId(5), label: 'Carmen, gestora' },
  { id: demoId(99), label: 'Una persona nueva' },
  { id: demoId(41), label: 'Nuria, a la espera de aprobación' },
  { id: demoId(43), label: 'Félix, solicitud rechazada' },
  { id: demoId(44), label: 'Olga, acceso suspendido' },
] as const;

const ROLES: Readonly<Record<number, MemberRole>> = { 5: 'gestor', 8: 'admin' };

function member([firstName, lastName, gender, tenths, rated]: Seed, i: number, now: number): Member {
  return {
    id: demoId(i + 1), status: 'aprobado', role: ROLES[i + 1] ?? 'socio', firstName, lastName, memberNumber: `D-${100 + i}`, gender,
    email: i === 3 ? 'admin@example.com' : `socio${i + 1}@example.com`, elo: eloOf(tenths), rated, played: rated + 1,
    won: Math.round(rated * 0.55), mail: true, photo: null, reason: null,
    requestedAt: now - 60 * DAY_MS, decidedAt: now - 59 * DAY_MS,
  };
}

/** Avisos que quedan sin leer en cada cuenta de muestra. */
const UNREAD = 5;

async function seed(): Promise<MemoryStore> {
  const real = Date.now();
  let shift = -5 * DAY_MS;
  const clock = () => Date.now() + shift;
  const store = new MemoryStore(clock);
  const deps: Deps = { store, now: clock, adminEmails: ['admin@example.com'] };
  const today = dayOf(real);
  const goTo = (ms: number) => { shift = ms - Date.now(); };

  for (const [i, p] of PEOPLE.entries()) await store.insertMember(member(p, i, real));
  for (const [i, [first, last, memberNumber, at]] of ([['Nuria', 'Santos', 'D-140', 40], ['Óscar', 'Medina', 'D-140', 41], ['Marcos', 'Ibáñez', null, 44]] as const).entries()) {
    await store.insertMember({
      ...member([first, last, 'nd', 30, 0], at, real), status: 'pendiente', elo: null, played: 0, won: 0,
      memberNumber, requestedAt: real - (i + 2) * HOUR, decidedAt: null,
    });
  }

  const outside = [['Félix', 'Mora', 'rechazado', 'El número de socio no coincide con el nombre.'], ['Olga', 'Ramos', 'suspendido', 'Motivo de ejemplo.']] as const;
  for (const [i, [first, last, status, reason]] of outside.entries()) {
    await store.insertMember({ ...member([first, last, 'nd', 30, 0], 42 + i, real), status, reason, memberNumber: `D-14${i + 2}` });
  }
  await seedHistory({ deps, person: demoId, goTo });
  shift = -5 * DAY_MS;

  type Plan = Readonly<{ day: number; time: string; who: ReadonlyArray<number>; court?: number }> &
    Partial<Pick<matches.NewMatch, 'visibility' | 'range' | 'kind' | 'friendly'>>;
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

  await make({ day: -1, time: '12:00', who: [13, 14, 17, 18], range: 'cualquiera', friendly: false });
  const yesterday = await make({ day: -1, time: '19:30', who: [2, 6, 1, 12], court: 3 });
  goTo(instant(addDays(today, -1), '21:15'));
  await matches.proposeResult(deps, demoId(2), yesterday.id, teams([2, 6, 1, 12]), [{ a: 6, b: 3 }, { a: 4, b: 6 }, { a: 3, b: 3 }]);

  shift = 0;
  await matches.settleDue(deps);
  const next = await make({ day: 1, time: '19:30', who: [1, 3, 2] });
  goTo(Date.now() - 2 * HOUR);
  await sendMessage(deps, demoId(1), next.id, '¿Alguien puede llevar botes nuevos?');
  goTo(Date.now() - HOUR);
  await sendMessage(deps, demoId(3), next.id, 'Yo llevo uno. ¿Quedamos diez minutos antes para calentar?');
  shift = 0;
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
  for (const n of [2, 3, 4, 5, 6, 7, 8]) await wishes.saveWishes(deps, demoId(n), [{ day: addDays(today, 7), band: 'noche' }]);
  await social.setAvailability(deps, demoId(1), { on: true, slots: ['1-noche', '5-manana'] });
  await seedCompetitions({ deps, person: demoId, goTo });
  shift = 0;
  await make({ day: 6, time: '18:00', who: [14, 13], kind: 'mixto' });
  await make({ day: 6, time: '12:00', who: [3, 11], friendly: true });
  await members.adjustLevel(deps, demoId(4), demoId(1), '4,0', 'Tus últimos rivales tenían menos nivel del que marcaban.');
  await seedLeaving(store, deps);
  for (const n of [1, 4]) {
    const old = (await store.listNotices(demoId(n), 200)).slice(UNREAD);
    for (const notice of old) await store.markRead(demoId(n), notice.id);
  }
  return store;
}

/** Quien se fue y contó por qué, para que el Resumen de la muestra no salga vacío. */
async function seedLeaving(store: MemoryStore, deps: Deps): Promise<void> {
  const answers = [
    { reason: 'pocos_partidos', comment: 'Solo puedo entre semana por la mañana y casi nunca había gente.' },
    { reason: 'otro_medio', comment: '' },
    { reason: 'pocos_partidos', comment: '' },
  ];
  for (const answer of answers) {
    await store.farewells.add('baja@example.com');
    const [mail] = await store.farewells.claim(1);
    await answerFarewell(deps, mail.id, answer);
  }
}

const shared = globalThis as { palaDemo?: Readonly<{ day: string; store: Promise<MemoryStore> }> };

/** Se rehace cada día: las fechas de la muestra son relativas a hoy. */
export function demoStore(): Promise<MemoryStore> {
  const day = dayOf(Date.now());
  if (shared.palaDemo?.day !== day) shared.palaDemo = { day, store: seed() };
  return shared.palaDemo.store;
}
