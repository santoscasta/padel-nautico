/** De los avisos de la competición a lo que lee cada persona (§8). El texto del móvil no lleva nombres ni motivos. */
import type { NoticeDraft } from '../match';
import { dayLong, momentText } from '../time';
import { pairById } from './base';
import { groupName, pairText, whenText } from './names';
import type { CompetitionState, Notice } from './types';

type Text = Readonly<{ bell: string; push: string; href?: string; starts?: number }>;
export type Wording = Readonly<{
  nameOf: (id: string) => string;
  /** Lo que hay que añadir al descartar una fecha: la reserva que queda viva y el motivo. */
  dateNote?: string;
}>;

const ADMIN_HREF = '/app/admin?seccion=competiciones';
export const competitionHref = (id: string): string => `/app/competiciones/${id}`;

export function pairName(s: CompetitionState, pairId: string | null, nameOf: (id: string) => string): string {
  const players = pairById(s, pairId)?.players ?? [];
  return pairText(players.map((id) => (id ? nameOf(id) : 'Por confirmar')));
}

function rivalText(s: CompetitionState, fixtureId: string, pairId: string, nameOf: Wording['nameOf']): string {
  const f = s.fixtures.find((x) => x.id === fixtureId);
  return f ? pairName(s, f.home === pairId ? f.away : f.home, nameOf) : '';
}

function retiredText(s: CompetitionState, { by, pairId }: { by: string | null; pairId: string }, name: string, nameOf: Wording['nameOf']) {
  if (by === null) return `Vuestra pareja ya no está en ${name}.`;
  return pairById(s, pairId)?.players.includes(by)
    ? `${nameOf(by)} ha retirado vuestra pareja de ${name}.`
    : `Un administrador ha retirado vuestra pareja de ${name}.`;
}

const ended = (text: string): string => (text.endsWith('.') ? text : `${text}.`);

/** «Ganan Ana P. y Jaime L.», o grupo a grupo si hay varios. Vacío si no gana nadie. */
export function winnersLine(s: CompetitionState, winners: ReadonlyArray<string | null>, nameOf: Wording['nameOf']): string {
  return winners.flatMap((id, group) => {
    if (!id) return [];
    const names = ended(pairName(s, id, nameOf));
    return [winners.length > 1 ? `${groupName(group)}: ganan ${names}` : `Ganan ${names}`];
  }).join(' ');
}

function decidedText(s: CompetitionState, d: Extract<Notice, { kind: 'cruce_decidido' }>['data'], nameOf: Wording['nameOf']): Text {
  const name = d.competition;
  const push = `Hay novedades sobre vuestro cruce de ${name}.`;
  switch (d.outcome) {
    case 'mas_dias': return {
      bell: `Tenéis 7 días más para vuestro cruce de ${name}: hasta el ${dayLong(d.deadline)}.`,
      push: `Tenéis más días para vuestro cruce de ${name}.`,
    };
    case 'gana': return { bell: `Un administrador ha decidido vuestro cruce de ${name}. Ganan ${pairName(s, d.winner, nameOf)}, sin jugar.`, push };
    case 'sin_jugar': return { bell: `Un administrador ha dejado sin jugar vuestro cruce de ${name}.`, push };
    case 'plazo': return { bell: `Vuestro cruce de ${name} se ha cerrado sin jugarse. Míralo en Pádel Náutico.`, push };
  }
}

function textOf(s: CompetitionState, n: Notice, { nameOf, dateNote = '' }: Wording): Text {
  const name = n.data.competition;
  const news = `Hay novedades sobre tu pareja en ${name}.`;
  switch (n.kind) {
    case 'pareja_propuesta':
      return { bell: `${nameOf(n.data.by)} te propone jugar en pareja: ${name}.`, push: `Te proponen jugar en pareja: ${name}.` };
    case 'pareja_aceptada':
      return { bell: `${nameOf(n.data.by)} juega contigo en ${name}. ${n.data.reserve ? 'Sois pareja en reserva.' : 'Estáis inscritos.'}`, push: news };
    case 'pareja_rechazada': return { bell: `${nameOf(n.data.by)} no puede jugar contigo en ${name}.`, push: news };
    case 'pareja_retirada': return { bell: retiredText(s, n.data, name, nameOf), push: news };
    case 'pareja_inscrita': return { bell: `Dejáis la reserva: ya estáis inscritos en ${name}.`, push: news };
    case 'cruces_publicados': {
      const { fixtureId, deadline, pairId } = n.data;
      if (!fixtureId || !deadline) {
        const pass = `Ya están los cruces de ${name}. Pasáis la primera ronda.`;
        return { bell: pass, push: pass };
      }
      const by = `Tenéis hasta el ${dayLong(deadline)} para jugarlo.`;
      return { bell: `Ya tienes rival en ${name}: ${rivalText(s, fixtureId, pairId, nameOf)} ${by}`, push: `Ya tienes rival en ${name}. ${by}` };
    }
    case 'rival_nuevo': {
      const by = `Tenéis hasta el ${dayLong(n.data.deadline)} para jugarlo.`;
      return { bell: `Ya tienes rival en ${name}: ${rivalText(s, n.data.fixtureId, n.data.pairId, nameOf)} ${by}`, push: `Ya tienes rival en ${name}. ${by}` };
    }
    case 'fecha_propuesta': {
      const when = whenText(n.data.matchAt);
      return {
        bell: `${nameOf(n.data.by)} propone fecha para ${name}: ${when}.`, push: `Te proponen fecha para ${name}: ${when}.`,
        href: `/app/partidos/${n.data.matchId}`,
      };
    }
    case 'fecha_descartada':
      return {
        bell: `Hay que buscar otra fecha para ${name}: la del ${whenText(n.data.matchAt)} no sale.${dateNote}`,
        push: `Hay que buscar otra fecha para ${name}.`, starts: n.data.matchAt,
      };
    case 'cruce_sin_fecha': {
      const text = `Falta poner fecha a tu cruce de ${name}.`;
      return { bell: `${text} Termina el ${dayLong(n.data.deadline)}.`, push: text };
    }
    case 'cruce_decidido': return decidedText(s, n.data, nameOf);
    case 'por_decidir':
      return { bell: `Hay un cruce por decidir en ${name}. Decídelo antes del ${momentText(n.data.decideBy)}.`, push: `Hay algo por decidir en ${name}.`, href: ADMIN_HREF };
    case 'inscripcion_cerrada':
      return { bell: `La inscripción de ${name} se ha cerrado con ${n.data.pairs} parejas. Falta publicar los cruces.`, push: `Hay algo por decidir en ${name}.`, href: ADMIN_HREF };
    case 'competicion_terminada': {
      const end = `${name} ha terminado.`;
      return { bell: `${end} ${winnersLine(s, n.data.winners, nameOf)}`.trim(), push: end };
    }
    case 'competicion_cancelada':
      return { bell: `Se ha cancelado ${name}. Motivo: ${n.data.reason}`, push: `Se ha cancelado ${name}.` };
  }
}

export function draftsOf(s: CompetitionState, notices: ReadonlyArray<Notice>, wording: Wording): ReadonlyArray<NoticeDraft> {
  return notices.flatMap((n) => {
    const { bell, push, href, starts } = textOf(s, n, wording);
    return n.to.map((to) => ({
      to, kind: n.kind, text: bell, mail: true, href: href ?? competitionHref(s.competition.id),
      push: { text: push, starts: starts ?? null },
    }));
  });
}
