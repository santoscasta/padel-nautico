'use client';
import { startTransition, useEffect, useRef, useState } from 'react';
import { markChatRead, sendMessage } from '@/app/actions/chat';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { MESSAGE_MAX } from '@/lib/domain/chat';
import { cn } from '@/lib/utils/cn';
import type { ChatView } from '@/lib/view/chat';

export const MESSAGES_ID = 'mensajes';
const ALMOST_FULL = MESSAGE_MAX - 50;

/** Conversación de los jugadores. Se actualiza al enviar y al volver a la pantalla, sin preguntar al servidor cada poco. */
export function Messages({ matchId, chat }: { matchId: string; chat: ChatView }) {
  const [text, setText] = useState('');
  const { run, pending, error } = useAct();
  const end = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { lines, closed, isNew } = chat;
  const last = lines.at(-1)?.id;

  // Lo último, a la vista.
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last]);

  // El aviso se da por leído cuando se llega al último mensaje, no al abrir la ficha.
  useEffect(() => {
    if (!isNew || !end.current) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      startTransition(async () => { await markChatRead(matchId).catch(() => undefined); });
    });
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [isNew, matchId, last]);

  return (
    <section aria-labelledby={MESSAGES_ID} className="flex flex-col gap-3 border-t border-linea pt-6">
      <div>
        <h2 id={MESSAGES_ID} tabIndex={-1} className="scroll-mt-24 text-seccion">Mensajes</h2>
        <p className="text-menor text-tinta-suave">Solo los jugadores de este partido ven estos mensajes.</p>
      </div>
      <div ref={list} role="log" aria-labelledby={MESSAGES_ID} tabIndex={lines.length > 0 ? 0 : undefined} className="max-h-[26rem] overflow-y-auto">
        {lines.length === 0 && <p>Todavía no hay mensajes. Escribe para cuadrar la hora, la pista o los botes.</p>}
        <ol className="flex flex-col gap-2">
          {lines.map((l) => (
            <li key={l.id} className={cn('rounded-tarjeta px-4 py-3', l.mine ? 'bg-cielo-suave' : 'bg-blanco')}>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <strong>{l.name}</strong><span className="cifras text-menor text-tinta-suave">{l.when}</span>
              </p>
              <p className="whitespace-pre-line break-words">{l.text}</p>
            </li>
          ))}
        </ol>
      </div>
      <div ref={end} aria-hidden="true" />
      {closed ? <p className="font-semibold">{closed}</p> : (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (!pending) run(() => sendMessage(matchId, text), () => setText((now) => (now === text ? '' : now))); }}>
          <div>
            <label htmlFor="mensaje" className="mb-1 block font-semibold">Escribe un mensaje</label>
            <textarea
              id="mensaje" name="mensaje" rows={2} required maxLength={MESSAGE_MAX} value={text} onChange={(e) => setText(e.target.value)}
              aria-describedby={text.length >= ALMOST_FULL ? 'mensaje-quedan' : undefined} className="campo resize-y"
            />
            {text.length >= ALMOST_FULL && <p id="mensaje-quedan" className="mt-1 text-menor text-tinta-suave">Te quedan {MESSAGE_MAX - text.length} letras.</p>}
          </div>
          <ErrorText>{error}</ErrorText>
          <button className="boton boton-principal sm:self-start" disabled={pending}>{pending ? 'Enviando…' : 'Enviar'}</button>
        </form>
      )}
    </section>
  );
}
