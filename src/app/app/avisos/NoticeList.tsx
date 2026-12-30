'use client';
import Link from 'next/link';
import { openNotice } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import { cn } from '@/lib/utils/cn';

type Item = Readonly<{ id: string; text: string; href: string; read: boolean; date: string }>;

/** El tanteo de un set («6-4») no se parte entre dos líneas. */
const unbroken = (text: string) => text.split(/(\d-\d,?)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));

export function NoticeList({ items }: { items: ReadonlyArray<Item> }) {
  const { run, pending, error } = useAct();
  return (
    <>
      {items.some((i) => !i.read) && (
        <button className="boton boton-secundario self-start" disabled={pending} onClick={() => run(() => openNotice('todos'))}>
          {pending ? 'Guardando…' : 'Marcar todo como leído'}
        </button>
      )}
      <ErrorText>{error}</ErrorText>
      <ul className="tarjeta overflow-hidden">
        {items.map((n) => (
          <li key={n.id} className="border-t border-linea first:border-t-0">
            <Link
              href={n.href} onClick={() => { if (!n.read) run(() => openNotice(n.id)); }}
              className={cn('flex gap-3 px-4 py-4 -outline-offset-3 hover:bg-niebla', !n.read && 'bg-cielo-suave')}
            >
              <span className={cn('mt-2 size-2.5 flex-none rounded-full', n.read ? 'bg-transparent' : 'punto-nuevo bg-rio')} aria-hidden="true" />
              <span className="min-w-0">
                <span className={cn('block break-words', !n.read && 'font-semibold')}>{!n.read && <span className="sr-only">Sin leer: </span>}{unbroken(n.text)}</span>
                <span className="mt-1 block text-menor text-tinta-suave">{n.date}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
