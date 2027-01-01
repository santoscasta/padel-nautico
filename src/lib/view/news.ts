/** Novedades de la app, junto a la campana. Al publicar algo que se note, se añade aquí, arriba del todo. */
import { can, type Permission, type Role } from '@/lib/domain/roles';
import { dateNumber, monthOf, type Day } from '@/lib/domain/time';

/** `needs`: solo lo lee quien tiene ese permiso. */
type Item = string | Readonly<{ text: string; needs: Permission }>;
type Release = Readonly<{ day: Day; title: string; items: ReadonlyArray<Item> }>;
export type ReleaseView = Readonly<{ day: Day; date: string; title: string; items: ReadonlyArray<string> }>;

export const NEWS: ReadonlyArray<Release> = [
  {
    day: '2027-01-01', title: 'Avisos más fiables', items: [
      'Si un correo o un aviso al móvil falla por un corte, la app vuelve a probar.',
      'La página de privacidad explica mejor qué se guarda y durante cuánto tiempo.',
      { text: 'En Administración, el Resumen solo cuenta los partidos jugados.', needs: 'socios' },
      { text: 'El Resumen muestra también por qué se van quienes borran su cuenta.', needs: 'socios' },
      { text: 'Nueva sección Historial: quién hizo cada cambio en Administración y cuándo.', needs: 'cargos' },
    ],
  },
  {
    day: '2026-12-31', title: 'Mensajes en los partidos', items: [
      'Habla con los demás jugadores desde la ficha del partido, hasta una hora después de acabar.',
      'Si te escriben, te avisamos en la campana y, si lo tienes activado, en el móvil.',
      { text: 'En Administración, nueva pestaña Resumen con las cifras del club.', needs: 'socios' },
      { text: 'Las altas por revisar llegan en un solo correo.', needs: 'altas' },
    ],
  },
  {
    day: '2026-12-30', title: 'Nuevo diseño', items: [
      'La app se ve mejor y es más clara, en el móvil y en el ordenador.',
      'Si un día no tiene partidos, te propone el siguiente que sí los tiene.',
      'En Mis partidos, cada resultado dice si ganaste, perdiste o empataste.',
      'Funciona mejor con teclado, con letra grande y con alto contraste.',
    ],
  },
  {
    day: '2026-12-29', title: 'Estreno de Pádel Náutico', items: [
      'Crea partidos, apúntate o entra en la lista de espera.',
      'Apunta los resultados y sigue tu nivel.',
      'Juega torneos y liga por parejas.',
    ],
  },
];

const dateOf = (day: Day): string => `${dateNumber(day)} de ${monthOf(day)} de ${day.slice(0, 4)}`;

/** Lo que puede leer cada cargo, sin versiones vacías. */
export function newsFor(role: Role): ReadonlyArray<ReleaseView> {
  return NEWS.map(({ day, title, items }) => ({
    day, title, date: dateOf(day),
    items: items.flatMap((i) => (typeof i === 'string' ? [i] : can(role, i.needs) ? [i.text] : [])),
  })).filter((r) => r.items.length > 0);
}

/** Cambia cuando hay algo nuevo que leer: es lo que se recuerda como visto. */
export const newsKey = (news: ReadonlyArray<ReleaseView>): string => (news.length > 0 ? `${news[0].day}:${news[0].items.length}` : '');
