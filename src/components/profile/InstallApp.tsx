'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';

type InstallPrompt = Event & { prompt: () => Promise<void> };
const noChange = () => () => {};
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;

export function InstallApp({ className }: { className: string }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [help, setHelp] = useState(false);
  const installed = useSyncExternalStore(noChange, isInstalled, () => false);

  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    window.addEventListener('beforeinstallprompt', keep);
    return () => window.removeEventListener('beforeinstallprompt', keep);
  }, []);

  if (installed) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => (prompt ? void prompt.prompt() : setHelp(true))}>
        Instalar la app<Download aria-hidden="true" />
      </button>
      <Sheet open={help} onClose={() => setHelp(false)} title="Instalar la app">
        <p><strong>En iPhone:</strong> abre Pádel Náutico en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».</p>
        <p><strong>En Android:</strong> abre el menú de Chrome y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
        <button className="boton boton-principal" onClick={() => setHelp(false)}>Entendido</button>
      </Sheet>
    </>
  );
}
