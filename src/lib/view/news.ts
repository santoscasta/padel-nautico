/** Novedades de la app, junto a la campana. Al publicar algo que se note, se añade aquí, arriba del todo. */
import { can, type Permission, type Role } from '@/lib/domain/roles';
import { dateNumber, monthOf, type Day } from '@/lib/domain/time';

/**
 * `items`: lo que le sirve a cualquier socio; lo leen todos. `staff`: cómo funciona la app por dentro y lo de Administración;
 * lo lee quien tiene el permiso `needs`, en un bloque aparte. El título es para todos: que no hable de lo interno.
 */
type StaffItem = Readonly<{ text: string; needs: Permission }>;
type Release = Readonly<{ day: Day; title: string; items: ReadonlyArray<string>; staff?: ReadonlyArray<StaffItem> }>;
export type ReleaseView = Readonly<{ day: Day; date: string; title: string; items: ReadonlyArray<string>; staff: ReadonlyArray<string> }>;

export const NEWS: ReadonlyArray<Release> = [
  {
    day: '2027-01-01', title: 'Encuentra gente para jugar', items: [
      'En «Quiero jugar» marcas tus días libres. Si hay tres personas más de tu nivel, eliges la hora y les guardamos plaza.',
      'Únete en pareja: entras tú y le guardamos la otra plaza a quien elijas hasta que conteste.',
      'Si organizas un partido, puedes cambiar el nivel, quién juega o si cuenta para el nivel. Nadie pierde su plaza.',
      'Cambia las parejas, o quién juega de revés y quién de derecha, hasta que alguien apunte el resultado.',
      'Envía el enlace de tu partido a quien quieras: podrá entrar aunque no sea de ese nivel.',
      'Al compartir un partido por WhatsApp se ve la pista con las plazas libres y las iniciales y el nivel de cada jugador.',
      'Invita también a gente con la que ya has jugado, aunque no la tengas guardada.',
      'Añade el partido a tu calendario y compártelo desde cualquier app de tu móvil.',
      'Después de cada resultado ves por qué ha cambiado tu nivel, y en tu perfil, tus estadísticas.',
      'En tu perfil eliges si te llegan las invitaciones, los mensajes y los recordatorios.',
      'Si usas la app, ya no tendrás que volver a entrar cada tres meses.',
      'Con el megáfono, junto a la campana, ves qué ha cambiado en la app.',
      'La página de privacidad explica mejor qué datos tuyos se guardan y durante cuánto tiempo.',
      'Si algún día borras tu cuenta, podrás contarnos por qué.',
    ],
    staff: [
      { text: 'El Resumen dice cuántos partidos se cancelan porque no llegan a cuatro.', needs: 'socios' },
      { text: 'Si la app se cae o deja de enviar correos, GitHub avisa por correo.', needs: 'cargos' },
      { text: 'El Resumen muestra por qué se van quienes borran su cuenta, sin nombres.', needs: 'socios' },
      { text: 'El Resumen solo cuenta los partidos jugados.', needs: 'socios' },
      { text: 'Si un correo o un aviso al móvil falla por un corte, la app vuelve a probar.', needs: 'socios' },
      { text: 'Nueva sección Historial: quién hizo cada cambio en Administración y cuándo.', needs: 'cargos' },
    ],
  },
  {
    day: '2026-12-31', title: 'Mensajes en los partidos', items: [
      'Habla con los demás jugadores desde la ficha del partido, hasta una hora después de acabar.',
      'Si te escriben, te avisamos en la campana y, si lo tienes activado, en el móvil.',
    ],
    staff: [
      { text: 'Nueva pestaña Resumen con las cifras del club.', needs: 'socios' },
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
  return NEWS.map(({ day, title, items, staff = [] }) => ({
    day, title, date: dateOf(day), items,
    staff: staff.filter((i) => can(role, i.needs)).map((i) => i.text),
  })).filter((r) => r.items.length + r.staff.length > 0);
}

/** Cambia cuando hay algo nuevo que leer: es lo que se recuerda como visto. */
export function newsKey([last]: ReadonlyArray<ReleaseView>): string {
  return last ? `${last.day}:${last.items.length}:${last.staff.length}` : '';
}
