'use client';
import { useState } from 'react';
import { deleteAccount } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const { run, pending, error, clear } = useAct();
  const close = () => { setOpen(false); setWord(''); clear(); };
  return (
    <>
      <button className="boton boton-baja" onClick={() => setOpen(true)}>Borrar mi cuenta</button>
      <Sheet open={open} onClose={close} title="¿Borras tu cuenta?">
        <p>Se borrarán tu nombre, tu foto, tu número de socio y tu nivel. Saldrás de tus próximos partidos. En los ya jugados aparecerás como «Socio dado de baja». No se puede deshacer.</p>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => deleteAccount(word)); }}>
          <TextField name="borrar" label="Escribe BORRAR para confirmarlo" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          <ErrorText>{error}</ErrorText>
          <button className="boton boton-destruir" disabled={pending || word.trim().toUpperCase() !== 'BORRAR'}>{pending ? 'Borrando…' : 'Borrar mi cuenta'}</button>
          <button type="button" className="boton boton-secundario" onClick={close}>Conservar mi cuenta</button>
        </form>
      </Sheet>
    </>
  );
}
