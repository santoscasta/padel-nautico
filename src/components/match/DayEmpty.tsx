import type { ReactNode } from 'react';
import Link from 'next/link';
import { weekdayOf, type Day } from '@/lib/domain/time';
import { countText, type DayState } from '@/lib/view/day-state';
import { createHref } from '@/lib/view/create-day';
import { CourtSketch } from './CourtSketch';

type Props = {
  state: Exclude<DayState, 'lista'>; day: Day; isToday: boolean; total: number; allHref: string;
  later: Readonly<{ text: string; href: string }> | null;
  /** Texto del enlace a «Avísame». */
  alerts: string;
};

/** Un día sin nada que enseñar: qué pasa y qué se puede hacer. */
export function DayEmpty({ state, day, isToday, total, allHref, later, alerts }: Props) {
  const when = isToday ? 'hoy' : `el ${weekdayOf(day)}`;
  const create = (main: boolean) => <Link href={createHref(day)} className={`boton ${main ? 'boton-principal' : 'boton-secundario'}`}>Crear partido para {when}</Link>;
  const seeAll = (text: string, main = false) => <Link href={allHref} scroll={false} className={`boton ${main ? 'boton-principal' : 'boton-secundario'}`}>{text}</Link>;
  const jump = later && <Link href={later.href} scroll={false} className="boton boton-secundario">{later.text}</Link>;
  const content: Record<Props['state'], { title: string; text: string; actions: ReactNode }> = {
    vacio: {
      title: '¿Montamos un partido?',
      text: `Todavía no hay partidos para ${isToday ? 'hoy' : `este ${weekdayOf(day)}`}. Crea uno y encuentra a los jugadores que te faltan.`,
      actions: <>{create(true)}{jump}<Link href="/app/avisame" className={later ? 'enlace inline-flex min-h-12 items-center self-start' : 'boton boton-secundario'}>{alerts}</Link></>,
    },
    'no-encajan': {
      title: total === 1 ? 'Hay un partido, pero no encaja contigo' : `Hay ${countText(total)}, pero no encajan contigo`,
      text: total === 1 ? 'Es de otro nivel o tipo, o ya está completo. Puedes verlo o crear uno a tu medida.' : 'Son de otro nivel o tipo, o ya están completos. Puedes verlos o crear uno a tu medida.',
      actions: <>{create(true)}{seeAll(total === 1 ? 'Verlo' : `Ver los ${total}`)}{jump}</>,
    },
    completos: {
      title: total === 1 ? 'El partido de este día está completo' : 'Los partidos de este día están completos',
      text: 'Apúntate a la lista de espera por si se cae alguien, o crea otro.',
      actions: <>{seeAll('Ver listas de espera', true)}{create(false)}{jump}</>,
    },
    'en-espera': {
      title: 'Estás en la lista de espera',
      text: 'Si se libera una plaza y te toca, te avisamos. Mientras, puedes crear otro partido.',
      actions: <>{seeAll(total === 1 ? 'Ver el partido' : `Ver los ${total} partidos`, true)}{create(false)}{jump}</>,
    },
  };
  const { title, text, actions } = content[state];
  return (
    <section className="tarjeta aparece p-5 sm:p-6" aria-labelledby="sin-partidos">
      <CourtSketch className="float-right hidden min-[360px]:block mb-3 ml-4 w-26 sm:mb-0 sm:ml-8 sm:w-52" />
      <h2 id="sin-partidos" className="text-hora">{title}</h2>
      <p className="mt-1">{text}</p>
      <div className="clear-right mt-4 flex flex-col gap-3 sm:clear-none">
        <div className="flex flex-col gap-3 sm:items-start">{actions}</div>
      </div>
    </section>
  );
}
