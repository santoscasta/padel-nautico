'use client';
import { useState, useSyncExternalStore } from 'react';
import { Megaphone } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { newsKey, type ReleaseView } from '@/lib/view/news';

type Props = { news: ReadonlyArray<ReleaseView> };
/** `mail`: a dónde escribir. Sin correo configurado, no se pide nada. */
type ButtonProps = Props & { mail: string | null };

const SEEN = 'pala-novedades';
const noChange = () => () => {};
/** Sin almacenamiento, la ventana funciona igual: solo se pierde la marca de visto. */
function lastSeen(): string | null {
  try { return localStorage.getItem(SEEN); } catch { return null; }
}
function remember(key: string): void {
  try { localStorage.setItem(SEEN, key); } catch { /* Nada que recordar en este dispositivo. */ }
}

/** Abre las novedades de la app. El punto sale si hay algo que no se ha abierto en este dispositivo. */
export function NewsButton({ news, mail }: ButtonProps) {
  const key = newsKey(news);
  const isSeen = useSyncExternalStore(noChange, () => lastSeen() === key, () => true);
  const [open, setOpen] = useState(false);
  const show = () => { remember(key); setOpen(true); };
  const label = isSeen ? 'Novedades' : 'Novedades sin ver';
  return (
    <>
      <button
        type="button" aria-haspopup="dialog" title={label} aria-label={label} onClick={show}
        className="relative grid size-12 cursor-pointer place-items-center rounded-campo text-blanco hover:bg-cesped"
      >
        <Megaphone aria-hidden="true" size={26} />
        {!isSeen && <span aria-hidden="true" className="absolute right-2 top-2 size-3 rounded-full border-2 border-cesped-hondo bg-oro" />}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Novedades">
        {mail && <Suggestions mail={mail} />}
        <NewsList news={news} />
        <button type="button" className="boton boton-secundario" onClick={() => setOpen(false)}>Cerrar</button>
      </Sheet>
    </>
  );
}

export const Suggestions = ({ mail }: { mail: string }) => (
  <p>
    ¿Tienes sugerencias? Escríbenos a{' '}
    <a href={`mailto:${mail}?subject=${encodeURIComponent('Sugerencia para Pádel Náutico')}`} className="enlace [overflow-wrap:anywhere]">{mail}</a>.
  </p>
);

const Changes = ({ items }: { items: ReadonlyArray<string> }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">{items.map((text) => <li key={text}>{text}</li>)}</ul>
);

export function NewsList({ news }: Props) {
  return (
    // El foco empieza aquí y no en «Cerrar», que está al final; el margen deja el título a la vista.
    <ol tabIndex={-1} data-foco className="flex scroll-mt-40 flex-col gap-6 outline-none">
      {news.map(({ day, date, title, items, staff }) => (
        <li key={day} className="flex flex-col gap-2 border-t border-linea pt-4">
          <div>
            <h3 className="font-semibold">{title}</h3>
            <time dateTime={day} className="text-etiqueta text-tinta-suave">{date}</time>
          </div>
          {items.length > 0 && <Changes items={items} />}
          {staff.length > 0 && (
            <div className="mt-1 flex flex-col gap-2 rounded-campo bg-cielo-suave p-4">
              <h4 className="text-etiqueta font-semibold">Solo para administración</h4>
              <Changes items={staff} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
