'use client';
import { setQuiet } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { TOPICS, type Topic } from '@/lib/domain/notice-topic';

/** Qué avisos llegan al móvil y al correo. */
export function NoticeTopics({ quiet }: { quiet: ReadonlyArray<Topic> }) {
  const { run, pending, error } = useAct();
  const flip = (id: Topic) => run(() => setQuiet(quiet.includes(id) ? quiet.filter((t) => t !== id) : [...quiet, id]));
  return (
    <div role="group" aria-labelledby="que-avisos" className="border-t border-linea">
      <div className="px-4 pt-4 pb-2">
        <h3 id="que-avisos" className="font-semibold">Qué te avisamos en el móvil y el correo</h3>
        <p className="text-menor text-tinta-suave">En la campana sale todo. Los cambios de tus partidos y lo que tienes que contestar te llegan siempre.</p>
      </div>
      {TOPICS.map((t) => (
        <button key={t.id} type="button" role="switch" aria-checked={!quiet.includes(t.id)} disabled={pending} onClick={() => flip(t.id)} className="fila">
          <span className="min-w-0 flex-1 text-left">{t.name}{'hint' in t && <span className="block text-menor font-normal text-tinta-suave">{t.hint}</span>}</span>
          <span className="interruptor" aria-hidden="true" />
        </button>
      ))}
      {error && <div className="px-4 pb-4"><ErrorText>{error}</ErrorText></div>}
    </div>
  );
}
