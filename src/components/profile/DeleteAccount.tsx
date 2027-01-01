'use client';
import { useState } from 'react';
import { deleteAccount } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useAct } from '@/components/ui/useAct';

const ACCOUNT = {
  action: 'Borrar mi cuenta', title: '¿Borras tu cuenta?', keep: 'Conservar mi cuenta',
  text: 'Se borrarán tu nombre, tu foto, tu número de socio y tu nivel. Saldrás de tus próximos partidos. En los ya jugados aparecerás como «Socio dado de baja». No se puede deshacer.',
} as const;
const REQUEST = {
  action: 'Borrar la solicitud', title: '¿Borras tu solicitud?', keep: 'Conservar la solicitud',
  text: 'Se borrarán los datos que has enviado y tu nivel, y se cerrará tu sesión. Para enviar otra, vuelve a entrar con la misma cuenta. No se puede deshacer.',
} as const;

/**
 * `request`: quien aún espera la respuesta a su alta. Se borra lo mismo, pero se cuenta como lo que es.
 * `asks`: después le llegará un correo que pregunta por qué se va.
 */
export function DeleteAccount({ request = false, asks = false }: { request?: boolean; asks?: boolean }) {
  const words = request ? REQUEST : ACCOUNT;
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const { run, pending, error, clear } = useAct();
  const close = () => { setOpen(false); setWord(''); clear(); };
  return (
    <>
      <button className="boton boton-baja" onClick={() => setOpen(true)}>{words.action}</button>
      <Sheet open={open} onClose={close} title={words.title}>
        <p>{words.text}</p>
        {asks && <p>Te mandaremos un último correo para preguntarte por qué te vas. Contestar es opcional.</p>}
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); run(() => deleteAccount(word)); }}>
          <TextField name="borrar" label="Escribe BORRAR para confirmarlo" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          <ErrorText>{error}</ErrorText>
          <button className="boton boton-destruir" disabled={pending || word.trim().toUpperCase() !== 'BORRAR'}>{pending ? 'Borrando…' : words.action}</button>
          <button type="button" className="boton boton-secundario" onClick={close}>{words.keep}</button>
        </form>
      </Sheet>
    </>
  );
}
