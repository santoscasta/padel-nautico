'use client';
import { useState, useSyncExternalStore } from 'react';
import { Copy, MessageCircle, Share2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils/cn';

export const whatsappUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function WhatsappLink({ text, main = false, children }: { text: string; main?: boolean; children: string }) {
  return (
    <a href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" className={cn('boton', main ? 'boton-principal' : 'boton-secundario')}>
      <MessageCircle aria-hidden="true" size={22} />{children}<span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

const never = () => () => {};
const canShare = () => typeof navigator.share === 'function';

/** Abre el menú de compartir del dispositivo. Donde no lo hay, WhatsApp. */
export function ShareButton({ text, main = false }: { text: string; main?: boolean }) {
  const native = useSyncExternalStore(never, canShare, () => false);
  const [failed, setFailed] = useState(false);
  if (!native || failed) return <WhatsappLink text={text} main={main}>{main ? 'Compartir por WhatsApp' : 'WhatsApp'}</WhatsappLink>;
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch (e: unknown) {
      // Cerrar el menú sin elegir no es un fallo.
      if (!(e instanceof Error && e.name === 'AbortError')) setFailed(true);
    }
  };
  return (
    <button type="button" className={cn('boton', main ? 'boton-principal' : 'boton-secundario')} onClick={share}>
      <Share2 aria-hidden="true" size={22} />{main ? 'Compartir partido' : 'Compartir'}
    </button>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Enlace copiado.');
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <button className="boton boton-secundario" onClick={copy}><Copy aria-hidden="true" size={22} />Copiar enlace</button>
      {failed && (
        <label className="col-span-full block">
          <span className="mb-1 block text-menor">No se ha podido copiar. Cópialo a mano:</span>
          <input className="campo" readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}
