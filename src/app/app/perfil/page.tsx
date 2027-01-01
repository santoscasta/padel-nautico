import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { signOut } from '@/app/actions/session';
import { Face } from '@/components/match/Pista';
import { DeleteAccount } from '@/components/profile/DeleteAccount';
import { InstallApp } from '@/components/profile/InstallApp';
import { LevelTrend } from '@/components/profile/LevelTrend';
import { MailSwitch } from '@/components/profile/MailSwitch';
import { MyStats } from '@/components/profile/MyStats';
import { NoticeTopics } from '@/components/profile/NoticeTopics';
import { PlayerCard } from '@/components/profile/PlayerCard';
import { PushSwitch } from '@/components/push/PushSwitch';
import { Empty } from '@/components/ui/Notice';
import type { Match } from '@/lib/domain/match';
import { isStaff } from '@/lib/domain/roles';
import { capital, dayShort } from '@/lib/domain/time';
import { canSendMail, isDemo } from '@/lib/env';
import { freshDeps, pendingFor } from '@/lib/queries';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import { faceOf, matchView } from '@/lib/view/match-view';
import { myStats } from '@/lib/view/my-stats';
import { withOrigin } from '@/lib/view/origin';

export const metadata: Metadata = { title: 'Mi perfil' };

const Go = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="fila"><span className="min-w-0">{children}</span><ChevronRight aria-hidden="true" className="flex-none" /></Link>
);

const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="flex flex-col gap-2">
    <h2 id={id} className="text-seccion">{title}</h2>
    <div className="tarjeta overflow-hidden">{children}</div>
  </section>
);

/** Quien tiene un cargo entra casi siempre a esto: va lo primero, también en escritorio. */
const Management = ({ work }: { work: number }) => (
  <div className="tarjeta overflow-hidden lg:col-span-2">
    <Go href="/app/admin">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">Administración
        {work > 0 && <span className="banderola tono-oro cifras">{work} {work === 1 ? 'pendiente' : 'pendientes'}</span>}
      </span>
    </Go>
  </div>
);

function Upcoming({ matches, me }: { matches: ReadonlyArray<Match>; me: string }) {
  if (matches.length === 0) return <Go href="/app">Buscar partido</Go>;
  return matches.map((m, i) => (
    <Go key={m.id} href={withOrigin(`/app/partidos/${m.id}`, 'perfil')}>
      {i === 0 && <span className="block text-menor font-normal text-tinta-suave">{matches.length > 1 ? 'Próximos partidos' : 'Próximo partido'}</span>}
      <span className="cifras block">{capital(dayShort(m.day))}, {m.time}</span>
      <span className="block text-menor font-normal text-tinta-suave">{matchView(m, new Map(), me).tag.text}</span>
    </Go>
  ));
}

const HOW = 'Va de 1,0 a 7,0. Sube si ganas y baja si pierdes, y se mueve más cuando el resultado sorprende. Los primeros 10 partidos es provisional y cambia más deprisa. Solo cuentan los resultados confirmados, y los amistosos no lo mueven. Un administrador puede ajustarlo si no encaja contigo; en ese caso te avisamos con el motivo.';
const HISTORY = 20;
/** Para la mejor racha y el mejor nivel hace falta el historial entero, no solo lo que se dibuja. */
const ALL_ENTRIES = 1000;
const NEXT_SHOWN = 3;
const FACES = 5;

export default async function ProfilePage() {
  const { member: me, role } = await requireActive();
  const deps = await freshDeps();
  const { store } = deps;
  const [history, pending, { publicKey }, all, companionIds] = await Promise.all([
    store.levelsOf(me.id, ALL_ENTRIES), isStaff(role) ? pendingFor(role) : null, pushKeys(deps), store.listForMember(me.id), store.social.companions(me.id),
  ]);
  const entries = history.slice(0, HISTORY);
  const stats = myStats(me, history, all, deps.now());
  const companions = (await store.getMembers(companionIds.slice(0, FACES))).filter((p) => p.status === 'aprobado');
  const next = all.filter((m) => m.status === 'programado').slice(0, NEXT_SHOWN);
  const canRetake = me.rated === 0 && me.elo !== null && !history.some((l) => l.outcome === 'ajuste');

  return (
    <div className="mx-auto grid max-w-xl items-start gap-6 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
      {isStaff(role) && <Management work={pending?.total ?? 0} />}
      <div className="flex min-w-0 flex-col gap-6">
        <PlayerCard me={me} />
        {me.elo === null && <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>}
        {stats && <MyStats stats={stats} />}
        {entries.length > 0 && <LevelTrend entries={entries} />}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <Group id="mi-juego" title="Mi juego">
          <Upcoming me={me.id} matches={next} />
          <Go href="/app/companeros">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">Compañeros
              {companions.length > 0 && <span className="caras cara [--cara:32px]" aria-hidden="true">{companions.map((p) => <Face key={p.id} face={faceOf(p)} />)}</span>}
            </span>
          </Go>
          <Go href="/app/competiciones">Torneos y liga</Go>
          <details className="plegado border-t border-linea">
            <summary className="fila">Cómo funciona el nivel<ChevronDown aria-hidden="true" /></summary>
            <p className="px-4 pb-5">{HOW}</p>
          </details>
          {canRetake && <Go href="/nivel">Repetir cuestionario</Go>}
        </Group>
        <Group id="ajustes" title="Ajustes">
          <Go href="/app/perfil/editar">Editar perfil</Go>
          <Go href={withOrigin('/app/avisame', 'perfil')}>Avísame si sale un partido</Go>
          <PushSwitch memberId={me.id} publicKey={publicKey} className="fila" />
          {(canSendMail() || isDemo()) && <MailSwitch on={me.mail} className="fila" />}
          <NoticeTopics quiet={me.quiet ?? []} />
          <InstallApp className="fila" />
          <Go href="/privacidad">Privacidad</Go>
        </Group>
        <div className="flex flex-wrap gap-3">
          <form action={signOut}><button className="boton boton-secundario">Salir</button></form>
          <DeleteAccount asks={me.mail && (canSendMail() || isDemo())} />
        </div>
      </div>
    </div>
  );
}
