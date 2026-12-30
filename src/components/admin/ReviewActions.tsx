'use client';
import { useState } from 'react';
import { adminDecide } from '@/app/actions/matches';
import { Confirm } from '@/components/ui/Confirm';

const OPTIONS = {
  primera: { button: 'Dar por buena la primera', title: '¿Das por buena la primera versión?', text: 'Se cerrará el partido y se moverán los niveles.' },
  segunda: { button: 'Dar por buena la segunda', title: '¿Das por buena la segunda versión?', text: 'Se cerrará el partido y se moverán los niveles.' },
  anular: { button: 'Anular resultado', title: '¿Anulas el resultado?', text: 'El partido se quedará sin resultado y no moverá ningún nivel.' },
} as const;
type Verdict = keyof typeof OPTIONS;

export function ReviewActions({ id, blocked }: { id: string; blocked: boolean }) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  if (blocked) return <p className="font-semibold">Has jugado este partido. Tiene que decidir otro administrador.</p>;
  const chosen = OPTIONS[verdict ?? 'anular'];
  return (
    <div className="flex flex-wrap gap-3">
      {(Object.keys(OPTIONS) as Verdict[]).map((v) => (
        <button key={v} className={`boton ${v === 'anular' ? 'boton-baja' : 'boton-secundario'}`} onClick={() => setVerdict(v)}>{OPTIONS[v].button}</button>
      ))}
      <Confirm
        open={verdict !== null} onClose={() => setVerdict(null)} title={chosen.title} yes={chosen.button} no="Volver" danger={verdict === 'anular'} irreversible
        action={() => adminDecide(id, verdict ?? '')}
      >
        <p>{chosen.text} No se puede deshacer.</p>
      </Confirm>
    </div>
  );
}
