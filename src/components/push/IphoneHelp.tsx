import { Sheet } from '@/components/ui/Sheet';

export function IphoneHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Avisos en el iPhone">
      <ol className="flex list-decimal flex-col gap-3 pl-5">
        <li>En Safari, pulsa Compartir y «Añadir a pantalla de inicio».</li>
        <li>Abre Pádel Náutico desde el icono nuevo y entra otra vez con Google.</li>
        <li>Ve a Perfil y enciende los avisos.</li>
      </ol>
      <button type="button" className="boton boton-principal" onClick={onClose}>Entendido</button>
    </Sheet>
  );
}
