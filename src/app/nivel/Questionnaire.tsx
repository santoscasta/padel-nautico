'use client';
import { useEffect, useRef, useState } from 'react';
import { saveLevel } from '@/app/actions/members';
import { LevelScale } from '@/components/profile/LevelScale';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { eloFromAnswers, formatLevel, levelBand, QUESTIONS } from '@/lib/domain/level';

export function Questionnaire() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<ReadonlyArray<number | null>>(QUESTIONS.map(() => null));
  const [missing, setMissing] = useState(false);
  const { run, pending, error } = useAct();
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Al cambiar de pregunta, el lector de pantalla y el teclado empiezan por el título.
  useEffect(() => { if (moved.current) title.current?.focus(); }, [step]);
  const go = (to: number) => { moved.current = true; setMissing(false); setStep(to); };
  const next = () => (answers[step] === null ? setMissing(true) : go(step + 1));

  const elo = step === QUESTIONS.length ? eloFromAnswers(answers as number[]) : null;
  if (elo !== null) {
    const band = levelBand(elo);
    return (
      <div className="flex flex-col gap-6">
        <h1 ref={title} tabIndex={-1} className="text-pagina outline-none">
          Tu nivel es <span className="cifras" aria-hidden="true">≈{formatLevel(elo)}</span><span className="sr-only">provisional {formatLevel(elo)}</span>
        </h1>
        <LevelScale elo={elo} rated={0} rise />
        <p><strong>{band.name}.</strong> {band.text}</p>
        <p>Es un punto de partida. Se ajustará con tus resultados y será provisional hasta que juegues 10 partidos.</p>
        <ErrorText>{error}</ErrorText>
        <button className="boton boton-principal" disabled={pending} onClick={() => run(() => saveLevel(answers as number[]))}>
          {pending ? 'Guardando…' : 'Guardar mi nivel'}
        </button>
        <button className="boton boton-secundario" disabled={pending} onClick={() => { setAnswers(QUESTIONS.map(() => null)); go(0); }}>Repetir</button>
      </div>
    );
  }

  const question = QUESTIONS[step];
  const choose = (value: string) => {
    setMissing(false);
    setAnswers((all) => all.map((a, i) => (i === step ? Number(value) : a)));
  };
  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); next(); }}>
      <div>
        <p className="font-semibold text-tinta-suave">Pregunta {step + 1} de {QUESTIONS.length}</p>
        <div className="my-3 flex gap-1.5" aria-hidden="true">
          {QUESTIONS.map((q, i) => <span key={q.text} className={`h-1.5 flex-1 ${i <= step ? 'bg-cielo' : 'bg-linea'}`} />)}
        </div>
        <h1 ref={title} tabIndex={-1} className="text-pagina outline-none">{question.text}</h1>
      </div>
      <Choice
        key={step} name={`pregunta-${step + 1}`} legend={question.text} hideLegend
        options={question.answers.map((a, i) => ({ value: String(i), label: a.text }))}
        value={answers[step] === null ? null : String(answers[step])} onChange={choose}
        error={missing ? 'Elige una respuesta para seguir.' : null}
      />
      <div className="flex gap-3">
        {step > 0 && <button type="button" className="boton boton-secundario flex-1" onClick={() => go(step - 1)}>Atrás</button>}
        <button className="boton boton-principal flex-1">Siguiente</button>
      </div>
    </form>
  );
}
