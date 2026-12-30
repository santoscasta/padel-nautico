'use client';
import { useRef, useState } from 'react';
import { removePhoto, savePhoto, setGender } from '@/app/actions/members';
import { GENDER_LIMITS, GENDERS } from '@/app/alta/genders';
import { Face } from '@/components/match/Pista';
import { Choice } from '@/components/ui/Choice';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';
import type { Gender } from '@/lib/domain/match';
import type { FaceView } from '@/lib/view/match-view';

const MAX_BYTES = 5 * 1024 * 1024;
const SIDE = 512;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Reduce la foto antes de enviarla: sube antes con mala cobertura. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  canvas.getContext('2d')?.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
  return blob ?? file;
}

export function PhotoForm({ face }: { face: FaceView }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { run, pending, error } = useAct();

  const pick = (file: File | undefined) => {
    setProblem(null);
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setProblem('Elige una imagen JPG, PNG o WebP de hasta 5 MB.');
      return;
    }
    run(async () => {
      const small = await shrink(file).catch(() => file);
      const form = new FormData();
      form.set('foto', new File([small], 'foto', { type: small.type }));
      return savePhoto(form);
    });
  };

  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-labelledby="foto">
      <h2 id="foto" className="text-seccion">Foto</h2>
      <div className="flex flex-wrap items-center gap-4">
        <span className="cara [--cara:80px]"><Face face={face} /></span>
        <input
          ref={input} type="file" accept={TYPES.join(',')} className="sr-only" tabIndex={-1} aria-label="Elegir foto"
          onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }}
        />
        <button className="boton boton-secundario" disabled={pending} onClick={() => input.current?.click()}>
          {pending ? 'Guardando…' : face.photo ? 'Cambiar foto' : 'Subir foto'}
        </button>
        {face.photo && <button className="boton boton-baja" disabled={pending} onClick={() => run(removePhoto)}>Quitar foto</button>}
      </div>
      <p className="text-menor text-tinta-suave">JPG, PNG o WebP de hasta 5 MB. La ven los socios aprobados.</p>
      <ErrorText>{problem ?? error}</ErrorText>
    </section>
  );
}

export function GenderForm({ gender }: { gender: Gender }) {
  const [value, setValue] = useState(gender);
  const { run, pending, error } = useAct();
  return (
    <form className="tarjeta flex flex-col gap-4 p-5" onSubmit={(e) => { e.preventDefault(); run(() => setGender(value)); }}>
      <Choice<Gender> name="gender" legend="Género" options={GENDERS} value={value} onChange={setValue} />
      <p className="text-menor text-tinta-suave">No se muestra en tu perfil, pero en un mixto se ve por la plaza que ocupas.</p>
      <p className="text-menor text-tinta-suave">{GENDER_LIMITS}</p>
      <ErrorText>{error}</ErrorText>
      <button className="boton boton-principal self-start" disabled={pending || value === gender}>{pending ? 'Guardando…' : 'Guardar'}</button>
    </form>
  );
}
