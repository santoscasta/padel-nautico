'use client';
import { removeCompanion, saveCompanions, setMute } from '@/app/actions/social';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';

type Who = Readonly<{ id: string; name: string }>;

export function RemoveCompanion({ id, name }: Who) {
  const { run, pending, error } = useAct();
  return (
    <>
      <button className="boton boton-baja" disabled={pending} onClick={() => run(() => removeCompanion(id))}>Quitar<span className="sr-only"> a {name}</span></button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

export function MuteOff({ id, name }: Who) {
  const { run, pending, error } = useAct();
  return (
    <>
      <button className="boton boton-secundario" disabled={pending} onClick={() => run(() => setMute(id, false))}>Volver a permitir<span className="sr-only"> a {name}</span></button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

/** En el perfil de otra persona. */
export function CompanionToggle({ id, saved }: { id: string; saved: boolean }) {
  const { run, pending, error } = useAct();
  return (
    <div className="flex flex-col gap-2">
      <button className="boton boton-secundario self-start" disabled={pending} onClick={() => run(() => (saved ? removeCompanion(id) : saveCompanions([id])))}>
        {saved ? 'Quitar de compañeros' : 'Guardar en compañeros'}
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
