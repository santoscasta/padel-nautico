/** Solicitudes de alta: con quién coincide el número de cada una y qué pasa con esas personas. */
import { clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { fullName } from '@/lib/service/deps';
import { comparisonOf } from '@/lib/service/members';
import type { Member, MemberStatus } from '@/lib/store/types';

export type SharedPerson = Readonly<{
  id: string; name: string; email: string; date: string;
  /** Quién es: «Otra solicitud pendiente», «Socio aprobado»… */
  state: string;
  /** Cómo se queda si se aprueba la solicitud. */
  stays: string;
}>;
export type RequestView = Readonly<{
  id: string; name: string; number: string; email: string; date: string;
  sharing: ReadonlyArray<SharedPerson>;
  /** Qué se está comparando, para no aprobar si cambia mientras tanto. */
  compared: string;
}>;
export type RequestGroup = Readonly<{ number: string | null; requests: ReadonlyArray<RequestView> }>;

const SHARED: Readonly<Record<MemberStatus, Pick<SharedPerson, 'state' | 'stays'>>> = {
  pendiente: { state: 'Otra solicitud pendiente', stays: 'su solicitud seguirá pendiente' },
  aprobado: { state: 'Socio aprobado', stays: 'seguirá como socio aprobado' },
  suspendido: { state: 'Socio con el acceso suspendido', stays: 'seguirá con el acceso suspendido' },
  rechazado: { state: 'Solicitud rechazada', stays: 'su solicitud seguirá rechazada' },
  borrado: { state: 'Dado de baja', stays: 'seguirá de baja' },
};

const basics = (m: Member) => ({
  id: m.id, name: fullName(m), email: m.email ?? '', date: `${dayShort(dayOf(m.requestedAt))}, ${clockOf(m.requestedAt)}`,
});

export const requestView = (m: Member, people: ReadonlyArray<Member>): RequestView => ({
  ...basics(m), number: m.memberNumber ?? '', sharing: people.map((p) => ({ ...basics(p), ...SHARED[p.status] })), compared: comparisonOf(m.memberNumber, people),
});

/** Las que comparten número van juntas, donde estaba la primera. Las demás se quedan solas y sin número de grupo. */
export function groupRequests(requests: ReadonlyArray<RequestView>): ReadonlyArray<RequestGroup> {
  return requests.flatMap((r): ReadonlyArray<RequestGroup> => {
    const same = r.number === '' ? [r] : requests.filter((x) => x.number === r.number);
    if (same.length === 1) return [{ number: null, requests: same }];
    return same[0].id === r.id ? [{ number: r.number, requests: same }] : [];
  });
}
