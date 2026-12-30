import Link from 'next/link';
import { capital } from '@/lib/domain/time';
import type { FixtureView } from '@/lib/competitions/view';
import { pairText } from '@/lib/domain/competition/names';
import { cn } from '@/lib/utils/cn';
import { withOrigin } from '@/lib/view/origin';
import { RoundLink } from './RoundLink';

type Props = { competitionId: string; fixture: FixtureView; round: Readonly<{ href: string; text: string }> };

const Pair = ({ label, names }: { label: string; names: ReadonlyArray<string> | undefined }) => (
  <div>
    <dt className="text-menor">{label}</dt>
    <dd className="text-seccion font-semibold [overflow-wrap:anywhere]">{names ? pairText(names) : 'Por decidir'}</dd>
  </div>
);

const toneOf = ({ date, canPropose }: FixtureView): string => {
  if (date?.answer === 'completa') return 'tono-cesped';
  return canPropose || date?.answer === 'tuya' ? 'tono-oro' : 'tono-cielo';
};

/** El cruce que le toca a quien mira: quiénes, cuándo, en qué punto está y qué tiene que hacer. */
export function MyFixture({ competitionId, fixture: f, round }: Props) {
  const { date, due } = f;
  const pairOf = (mine: boolean) => f.sides.find((s) => s.pair?.mine === mine)?.pair?.names;
  return (
    <section aria-labelledby="tu-cruce" className="flex max-w-[720px] flex-col gap-4 rounded-tarjeta bg-oro-suave p-4 sm:p-6">
      <div className="flex flex-col items-start gap-2">
        <h2 id="tu-cruce" className="text-seccion">{due ? 'Tu próximo cruce' : 'Tu cruce'} · {f.roundName}</h2>
        <p className={cn('banderola', toneOf(f))}>{date?.text ?? f.state}</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2"><Pair label="Tu pareja" names={pairOf(true)} /><Pair label="Rivales" names={pairOf(false)} /></dl>
      {(date || due) && (
        <div>
          {date && <p><span className="block text-menor">{date.answer === 'completa' ? 'Fecha' : 'Fecha propuesta'}</span><span className="cifras text-seccion">{capital(date.when)}</span></p>}
          {date?.missing && <p>{date.missing}</p>}
          {due && date?.answer !== 'completa' && <p>Tenéis hasta el {due} para jugarlo.</p>}
        </div>
      )}
      <div className="flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-center">
        {f.canPropose && <Link href={`/app/competiciones/${competitionId}/cruces/${f.id}`} className="boton boton-principal">Proponer fecha</Link>}
        {date && (
          <Link href={withOrigin(`/app/partidos/${date.matchId}`, competitionId)} className="boton boton-principal">
            {date.answer === 'tuya' ? 'Responder a la fecha' : 'Ver el partido'}
          </Link>
        )}
        <RoundLink href={round.href} round={f.round}>{round.text}</RoundLink>
      </div>
    </section>
  );
}
