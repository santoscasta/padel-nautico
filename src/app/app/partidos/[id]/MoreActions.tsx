'use client';
import { CopyLink, WhatsappLink } from '@/components/match/Share';
import type { MatchDetail } from './detail';
import type { SheetName } from './MatchSheets';

type Props = { detail: MatchDetail; open: (sheet: SheetName) => void };

export function MoreActions({ detail: d, open }: Props) {
  const free = d.view.seats.some((s) => !s);
  const link = (text: string, sheet: SheetName, danger = false) => (
    <button className={`boton ${danger ? 'boton-baja' : 'boton-secundario'}`} onClick={() => open(sheet)}>{text}</button>
  );
  return (
    <>
      {d.share && (
        <section aria-labelledby="compartir" className="flex flex-col gap-3">
          <h2 id="compartir" className="text-seccion">Compartir</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {d.step.do !== 'compartir' && <WhatsappLink text={d.share.text}>WhatsApp</WhatsappLink>}
            <CopyLink url={d.share.url} />
          </div>
        </section>
      )}
      {d.editable && (d.isPlayer || d.isAdmin) && (
        <section aria-label="Más opciones" className="flex flex-col gap-3 border-t border-linea pt-6">
          {d.isOrganizer && d.court.state !== 'reservada' && d.step.do !== 'cambiar-hora' && link('Cambiar la hora', 'hora')}
          {d.isOrganizer && d.view.visibility === 'privado' && free && link('Abrir a todos los socios', 'abrir')}
          {d.isPlayer && link('Darme de baja', 'baja', true)}
          {d.isOrganizer && link('Cancelar partido', 'cancelar', true)}
          {d.isAdmin && (
            <>
              <h2 className="mt-2 text-seccion">Como administrador</h2>
              {link('Quitar jugador', 'admin-quitar', true)}
              {!d.isOrganizer && link('Cancelar partido', 'admin-cancelar', true)}
            </>
          )}
        </section>
      )}
    </>
  );
}
