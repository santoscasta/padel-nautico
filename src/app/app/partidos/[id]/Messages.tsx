'use client';
import { startTransition, useEffect, useRef, useState } from 'react';
import { ArrowDown, SendHorizontal } from 'lucide-react';
import { markChatRead, sendMessage } from '@/app/actions/chat';
import { Face } from '@/components/match/Pista';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { MESSAGE_MAX } from '@/lib/domain/chat';
import { cn } from '@/lib/utils/cn';
import type { ChatLine, ChatView } from '@/lib/view/chat';

export const MESSAGES_ID = 'mensajes';
const ALMOST_FULL = MESSAGE_MAX - 50;

/** Lleva a los mensajes desde lo alto de la ficha: con fuerza si hay algo nuevo, discreto si no. */
export function MessagesLink({ chat, strong, className }: { chat: ChatView; strong: boolean; className?: string }) {
  if (!strong) return <a href={`#${MESSAGES_ID}`} className={cn('enlace inline-flex min-h-12 items-center self-start', className)}>{chat.summary}</a>;
  return (
    <a href={`#${MESSAGES_ID}`} className={cn('flex min-h-14 items-center gap-3 rounded-tarjeta bg-cielo-suave px-4 py-2 hover:bg-linea', className)}>
      {chat.isNew && <span className="punto-nuevo size-2.5 flex-none rounded-full bg-rio" aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <strong className="block">{chat.summary}</strong>
        {chat.preview && <span className="block truncate text-menor">{chat.preview}</span>}
      </span>
      <ArrowDown aria-hidden="true" size={20} className="flex-none" />
    </a>
  );
}

function Line({ line: l }: { line: ChatLine }) {
  return (
    <li className={cn('flex flex-col', l.first ? 'mt-4 first:mt-0' : 'mt-1')}>
      {l.day && <p className="mb-3 text-center text-etiqueta font-semibold text-tinta-suave">{l.day}</p>}
      <div className={cn('flex max-w-[88%] gap-2', l.mine && 'self-end')}>
        {!l.mine && <span className="cara w-8 flex-none [--cara:32px]">{l.first && <Face face={l.face} />}</span>}
        <div className={cn('flex min-w-0 flex-col', l.mine && 'items-end')}>
          <p className={l.first ? 'mb-1 flex flex-wrap items-baseline gap-x-2 text-menor' : 'sr-only'}>
            <strong>{l.name}</strong> <span className="cifras text-tinta-suave">{l.time}</span>
          </p>
          <p className={cn('max-w-full whitespace-pre-line break-words rounded-tarjeta px-3.5 py-2', l.mine ? 'bg-cielo-suave' : 'bg-niebla')}>{l.text}</p>
        </div>
      </div>
    </li>
  );
}

/** Conversación de los jugadores. Se actualiza al enviar y al volver a la pantalla, sin preguntar al servidor cada poco. */
export function Messages({ matchId, chat, className }: { matchId: string; chat: ChatView; className?: string }) {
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
    <section aria-labelledby={MESSAGES_ID} className={cn('tarjeta flex min-w-0 flex-col gap-4 p-4', className)}>
      <div>
        <h2 id={MESSAGES_ID} tabIndex={-1} className="scroll-mt-24 text-seccion">Mensajes</h2>
        <p className="text-menor text-tinta-suave">Solo los ven los jugadores de este partido.</p>
      </div>
      <div ref={list} role="log" aria-labelledby={MESSAGES_ID} tabIndex={lines.length > 0 ? 0 : undefined} className="max-h-[22rem] overflow-y-auto lg:max-h-[max(10rem,calc(100dvh-24rem))]">
        {lines.length === 0 ? <p>Todavía no hay mensajes. Escribe para cuadrar la hora, la pista o los botes.</p> : (
          <ol className="flex flex-col">{lines.map((l) => <Line key={l.id} line={l} />)}</ol>
        )}
      </div>
      <div ref={end} aria-hidden="true" className="-mt-4" />
      {closed ? <p className="font-semibold">{closed}</p> : (
        <form className="flex flex-col gap-2 border-t border-linea pt-4" onSubmit={(e) => { e.preventDefault(); if (!pending) run(() => sendMessage(matchId, text), () => setText((now) => (now === text ? '' : now))); }}>
          <label htmlFor="mensaje" className="sr-only">Escribe un mensaje</label>
          <div className="flex flex-wrap items-end gap-2">
            <textarea
              id="mensaje" name="mensaje" rows={2} required maxLength={MESSAGE_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un mensaje"
              aria-describedby={text.length >= ALMOST_FULL ? 'mensaje-quedan' : undefined} className="campo max-h-40 min-w-40 flex-1 basis-0 resize-none [field-sizing:content] placeholder:text-tinta-suave"
            />
            {/* Verde solo cuando hay algo que enviar: así no compite con la acción principal de la ficha. */}
            <button className={cn('boton', text.trim() ? 'boton-principal' : 'boton-secundario')} disabled={pending}><SendHorizontal aria-hidden="true" size={20} />{pending ? 'Enviando…' : 'Enviar'}</button>
          </div>
          {text.length >= ALMOST_FULL && <p id="mensaje-quedan" className="text-menor text-tinta-suave">Te quedan {MESSAGE_MAX - text.length} letras.</p>}
          <ErrorText>{error}</ErrorText>
        </form>
      )}
    </section>
  );
}
