/** Administración → Historial: quién hizo qué, sobre quién y cuándo. */
import type { AdminAction } from '@/lib/domain/roles';
import { ZONE } from '@/lib/domain/time';
import { fullName } from '@/lib/service/deps';
import type { Store } from '@/lib/store/types';

export type AdminLogRow = Readonly<{ key: string; when: string; who: string; what: string; whom: string | null; detail: string | null }>;

const SHOWN = 100;

const WHAT: Readonly<Record<AdminAction, string>> = {
  alta_aprobada: 'Alta aprobada',
  alta_rechazada: 'Alta rechazada',
  suspendido: 'Acceso suspendido',
  readmitido: 'Acceso devuelto',
  datos_corregidos: 'Datos corregidos',
  nivel_ajustado: 'Nivel ajustado',
  cargo_cambiado: 'Cargo cambiado',
  ausencia_descartada: 'Ausencia descartada',
  horas_guardadas: 'Horas de los turnos cambiadas',
  partido_cancelado: 'Partido cancelado',
  jugador_quitado: 'Jugador quitado de un partido',
  resultado_decidido: 'Resultado decidido',
  competicion_creada: 'Competición creada',
  inscripcion_ampliada: 'Inscripción ampliada',
  cruces_publicados: 'Cruces publicados',
  cruce_decidido: 'Cruce decidido',
  pareja_retirada: 'Pareja retirada',
  competicion_cancelada: 'Competición cancelada',
};

/** Con el año: el historial abarca doce meses. */
const DATE = new Intl.DateTimeFormat('es-ES', { timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('es-ES', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const whenText = (ms: number): string => `${DATE.format(ms).replace(',', '')}, ${CLOCK.format(ms)}`;

export async function adminLogView(store: Pick<Store, 'adminLog' | 'getMembers'>): Promise<ReadonlyArray<AdminLogRow>> {
  const entries = await store.adminLog(SHOWN);
  const people = await store.getMembers([...new Set(entries.flatMap((e) => [e.adminId, ...(e.memberId ? [e.memberId] : [])]))]);
  const names = new Map(people.map((p) => [p.id, fullName(p)]));
  const nameOf = (id: string): string => names.get(id) ?? fullName(null);
  return entries.map((e, i) => ({
    key: String(i), when: whenText(e.createdAt), who: nameOf(e.adminId), what: WHAT[e.action],
    whom: e.memberId === null ? null : nameOf(e.memberId), detail: e.detail,
  }));
}
