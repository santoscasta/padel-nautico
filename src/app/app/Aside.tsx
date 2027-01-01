import type { ReactNode } from 'react';
import Link from 'next/link';
import { BellRing, CalendarHeart, ChevronRight, Plus, type LucideIcon } from 'lucide-react';
import { LevelScale } from '@/components/profile/LevelScale';
import { formatLevelFine, isProvisional, levelBand } from '@/lib/domain/level';
import type { Member } from '@/lib/store/types';

function LevelPanel({ me }: { me: Member & { elo: number } }) {
  const soft = isProvisional(me.rated);
  return (
    <section className="tarjeta flex flex-col gap-3 p-4" aria-labelledby="tu-nivel">
      <h2 id="tu-nivel" className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">Tu nivel</span>
        <span className="cifras text-hora text-cesped"><span aria-hidden="true">{soft && '≈'}</span>{formatLevelFine(me.elo)}</span>
      </h2>
      <LevelScale elo={me.elo} rated={me.rated} />
      <p className="flex flex-wrap items-center justify-between gap-x-3 text-menor">
        <span>{levelBand(me.elo).name} · {soft ? 'Provisional' : 'Estable'}</span>
        <Link href="/app/perfil" className="enlace inline-flex min-h-11 items-center">Ver mi perfil</Link>
      </p>
    </section>
  );
}

const Row = ({ href, Icon, children }: { href: string; Icon: LucideIcon; children: ReactNode }) => (
  <Link href={href} className="fila">
    <Icon aria-hidden="true" size={22} className="flex-none" /><span className="min-w-0 flex-1">{children}</span><ChevronRight aria-hidden="true" className="flex-none" />
  </Link>
);

type Props = {
  me: Member; when: string;
  /** Nulo si crear ya se ofrece en otro sitio o no puede. */
  createHref: string | null;
  /** Resumen de «Avísame», o nulo si ya se ofrece en otro sitio. */
  alerts: string | null;
  /** La fila de torneos. */
  children: ReactNode;
};

/** Lo complementario de Partidos: crear otro, avisos, torneos y nivel. */
export const Aside = ({ me, when, createHref, alerts, children }: Props) => (
  <aside className="flex min-w-0 flex-col gap-5" aria-label="Más opciones">
    <div className="tarjeta overflow-hidden">
      {createHref && <Row href={createHref} Icon={Plus}>Crear otro partido para {when}</Row>}
      {me.elo !== null && <Row href="/app/quiero" Icon={CalendarHeart}>Quiero jugar esta semana</Row>}
      {alerts && <Row href="/app/avisame" Icon={BellRing}>{alerts}</Row>}
      {children}
    </div>
    {me.elo !== null && <LevelPanel me={{ ...me, elo: me.elo }} />}
  </aside>
);
