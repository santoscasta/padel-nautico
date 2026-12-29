import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { signOut } from '@/app/actions/session';
import { Face } from '@/components/match/Pista';
import { Calado } from '@/components/profile/Calado';
import { DeleteAccount } from '@/components/profile/DeleteAccount';
import { InstallApp } from '@/components/profile/InstallApp';
import { MailSwitch } from '@/components/profile/MailSwitch';
import { PushSwitch } from '@/components/push/PushSwitch';
import { Count } from '@/components/shell/Nav';
import { Empty } from '@/components/ui/Notice';
import { canSendMail, isDemo } from '@/lib/env';
import { formatLevelFine, isProvisional, levelBand, PROVISIONAL_MATCHES } from '@/lib/domain/level';
import { clockOf, dayCompact, dayOf } from '@/lib/domain/time';
import { freshDeps, pendingForAdmin } from '@/lib/queries';
import { fullName } from '@/lib/service/deps';
import { pushKeys } from '@/lib/service/push';
import { requireActive } from '@/lib/session';
import type { LevelEntry, Member } from '@/lib/store/types';
import { faceOf } from '@/lib/view/match-view';

export const metadata: Metadata = { title: 'Mi perfil' };

function reliability(rated: number): string {
  const left = PROVISIONAL_MATCHES - rated;
  if (!isProvisional(rated)) return 'Estable';
  return left === 1 ? 'Provisional: te falta 1 partido para que sea estable' : `Provisional: te faltan ${left} partidos para que sea estable`;
}

function LevelCard({ me, elo }: { me: Member; elo: number }) {
  const band = levelBand(elo);
  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="nivel">
      <h2 id="nivel" className="text-seccion">Nivel {band.name.toLowerCase()}</h2>
      <p className="cifras whitespace-nowrap text-nivel text-cesped"><span aria-hidden="true">{isProvisional(me.rated) && '≈'}</span>{formatLevelFine(elo)}</p>
      <Calado elo={elo} rated={me.rated} />
      <p>{band.text}</p>
      <p className="font-semibold">{reliability(me.rated)}</p>
      <dl className="flex gap-8 border-t border-linea pt-4">
        <div className="flex flex-col-reverse"><dt className="text-menor text-tinta-suave">Jugados</dt><dd className="cifras text-hora">{me.played}</dd></div>
        <div className="flex flex-col-reverse"><dt className="text-menor text-tinta-suave">Ganados</dt><dd className="cifras text-hora">{me.won}</dd></div>
      </dl>
    </section>
  );
}

function Changes({ entries }: { entries: ReadonlyArray<LevelEntry> }) {
  const word = { gana: 'Ganaste', pierde: 'Perdiste', empata: 'Empate', ajuste: 'Ajuste de un administrador' } as const;
  return (
    <section className="tarjeta p-5" aria-labelledby="cambios">
      <h2 id="cambios" className="mb-2 text-seccion">Últimos cambios</h2>
      <ul>
        {entries.map((l) => {
          const inside = (
            <>
              <span><time dateTime={dayOf(l.createdAt)} title={clockOf(l.createdAt)} className="cifras mr-3">{dayCompact(dayOf(l.createdAt))}</time>{word[l.outcome]}</span>
              <span className="cifras">{formatLevelFine(l.before)} → {formatLevelFine(l.after)}</span>
            </>
          );
          const line = 'flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2';
          return (
            <li key={l.matchId ?? l.createdAt} className="border-t border-linea first:border-t-0">
              {l.matchId ? <Link href={`/app/partidos/${l.matchId}`} className={`${line} hover:underline`}>{inside}</Link> : <p className={line}>{inside}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const row = 'flex min-h-14 w-full items-center justify-between gap-3 border-t border-linea px-5 py-2 text-left font-semibold first:border-t-0 hover:bg-niebla -outline-offset-3';

export default async function ProfilePage() {
  const { member: me, isAdmin } = await requireActive();
  const deps = await freshDeps();
  const [entries, pending, { publicKey }] = await Promise.all([
    deps.store.levelsOf(me.id, 5), isAdmin ? pendingForAdmin(me.id) : null, pushKeys(deps),
  ]);
  const work = pending ? pending.requests.length + pending.reviews.length + pending.competitions : 0;

  return (
    <div className="mx-auto grid max-w-xl items-start gap-6 lg:max-w-none lg:grid-cols-2 lg:gap-10">
      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-wrap items-center gap-4">
          <span className="cara [--cara:64px]"><Face face={faceOf(me)} /></span>
          <h1 className="min-w-0 break-words text-pagina">{fullName(me)}</h1>
        </header>
        {me.elo === null
          ? <Empty actions={<Link href="/nivel" className="boton boton-principal">Contestar cinco preguntas</Link>}>Te falta el nivel para poder jugar.</Empty>
          : <LevelCard me={me} elo={me.elo} />}
        {entries.length > 0 && <Changes entries={entries} />}
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <section className="tarjeta overflow-hidden" aria-label="Opciones">
          {isAdmin && <Link href="/app/admin" className={row}><span>Administración {work > 0 && <Count n={work} label="pendientes" />}</span><ChevronRight aria-hidden="true" /></Link>}
          <Link href="/app/perfil/editar" className={row}>Editar perfil<ChevronRight aria-hidden="true" /></Link>
          <PushSwitch memberId={me.id} publicKey={publicKey} className={row} />
          <Link href="/app/avisame" className={row}>Avísame si sale un partido<ChevronRight aria-hidden="true" /></Link>
          <Link href="/app/companeros" className={row}>Compañeros<ChevronRight aria-hidden="true" /></Link>
          <Link href="/app/competiciones" className={row}>Torneos y liga<ChevronRight aria-hidden="true" /></Link>
          {me.rated === 0 && me.elo !== null && !entries.some((l) => l.outcome === 'ajuste') && <Link href="/nivel" className={row}>Repetir cuestionario<ChevronRight aria-hidden="true" /></Link>}
          <details className="plegado border-t border-linea">
            <summary className={row}>Cómo funciona el nivel<ChevronDown aria-hidden="true" /></summary>
            <p className="px-5 pb-5">Va de 1,0 a 7,0. Sube si ganas y baja si pierdes, y se mueve más cuando el resultado sorprende. Solo cuentan los resultados confirmados, y los amistosos no lo mueven. Un administrador puede ajustarlo si no encaja contigo; en ese caso te avisamos con el motivo.</p>
          </details>
          {(canSendMail() || isDemo()) && <MailSwitch on={me.mail} className={row} />}
          <InstallApp className={row} />
          <Link href="/privacidad" className={row}>Privacidad<ChevronRight aria-hidden="true" /></Link>
        </section>
        <div className="flex flex-wrap gap-3">
          <form action={signOut}><button className="boton boton-secundario">Salir</button></form>
          <DeleteAccount />
        </div>
      </div>
    </div>
  );
}
