'use client';
import { useState } from 'react';
import { inviteCompanions, reportAbsences, saveCompanions } from '@/app/actions/social';
import { Checks } from '@/components/ui/Checks';
import { Confirm } from '@/components/ui/Confirm';
import type { MatchDetail } from './detail';

export type SocialSheet = 'invitar' | 'guardar' | 'ausencias';
type Props = { detail: MatchDetail; sheet: string | null; onClose: () => void };
type Ids = ReadonlyArray<string>;

/** Invitar, guardar compañeros y marcar a quien no vino: elegir personas y confirmar. */
export function SocialSheets({ detail: d, sheet, onClose }: Props) {
  const [ids, setIds] = useState<Ids>([]);
  const close = () => { setIds([]); onClose(); };
  const on = (name: SocialSheet) => ({ open: sheet === name, onClose: close, disabled: ids.length === 0 });
  return (
    <>
      <Confirm
        {...on('invitar')} title="Invitar a compañeros" no="Ahora no" action={() => inviteCompanions(d.view.id, ids)}
        yes={ids.length > 1 ? `Enviar ${ids.length} invitaciones` : 'Enviar invitación'}
      >
        {d.view.visibility === 'abierto' && <p>Solo salen los que encajan con el nivel y el tipo del partido.</p>}
        {d.invitable.length === 0
          ? <p>Ahora no tienes a nadie más a quien invitar. Cuando juegues con alguien, podrás guardarlo desde su perfil.</p>
          : <Checks name="invitar" legend="Compañeros" hideLegend options={d.invitable} value={ids} onChange={setIds} />}
      </Confirm>
      <Confirm {...on('guardar')} title="Guardar compañeros" yes="Guardar" no="Ahora no" action={() => saveCompanions(ids)}>
        <p>Podrás invitarlos directamente a tus partidos. No se lo decimos.</p>
        <Checks name="guardar" legend="Con quién has jugado" hideLegend options={d.savable} value={ids} onChange={setIds} />
      </Confirm>
      {d.absences && (
        <Confirm {...on('ausencias')} title="¿Quién no vino?" yes="Enviar" no="Cancelar" action={() => reportAbsences(d.view.id, ids)}>
          <p>Solo lo verán los administradores. No cambia el resultado.</p>
          <Checks name="ausentes" legend="Jugadores" hideLegend options={d.absences.options} value={ids} onChange={setIds} />
        </Confirm>
      )}
    </>
  );
}
