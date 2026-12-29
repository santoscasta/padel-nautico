import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signIn, signInDemo } from '@/app/actions/session';
import { Brand, River } from '@/components/brand/Brand';
import { OpenOutside } from '@/components/login/OpenOutside';
import { Pista } from '@/components/match/Pista';
import { ErrorText } from '@/components/ui/Notice';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { DEMO_LOGINS } from '@/lib/demo/seed';
import { appUrl, canSignIn, isDemo } from '@/lib/env';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { safePath } from '@/lib/safe-path';
import { getViewer } from '@/lib/session';
import type { SeatView } from '@/lib/view/match-view';

export const metadata: Metadata = { title: 'Entrar' };

/** Personas inventadas: aquí no se enseña a ningún socio. */
const sample = (seat: 1 | 2 | 3, name: string, initials: string, level: string): SeatView =>
  ({ id: null, memberId: `ejemplo-${seat}`, name, initials, photo: null, seat, level, provisional: seat === 3, isMe: false });
const SEATS = [sample(1, 'Marta R.', 'MR', '3,5'), sample(2, 'Ana P.', 'AP', '3,1'), sample(3, 'Jaime L.', 'JL', '3,6'), null];

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" className="rounded-full bg-blanco p-0.5">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" />
      <path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z" />
      <path fill="#FBBC05" d="M10.500 28.600A14.500 14.500 0 0 1 9.500 24c0-1.600.3-3.200.8-4.600l-8-6.200A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800l7.900-6.200z" />
      <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const query = await searchParams;
  const next = safePath(typeof query.next === 'string' ? query.next : null);
  if (await getViewer()) redirect(next);
  const inApp = !isDemo() && canSignIn() && isInAppBrowser((await headers()).get('user-agent'));

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sobre-cesped bg-cesped px-4 py-6 lg:px-8"><div className="mx-auto max-w-[1200px]"><Brand size={48} tagline /></div></header>
      <River />
      <main className="mx-auto grid w-full max-w-[1200px] flex-1 content-center items-center gap-12 px-4 py-10 lg:grid-cols-2 lg:px-8">
        <div className="flex max-w-xl flex-col items-start gap-6">
          <h1 className="text-entrada lg:text-entrada-ancha">Pádel entre socios del Náutico</h1>
          <p className="text-seccion font-normal">Encuentra partido con gente de tu nivel, o crea el tuyo y completa los cuatro.</p>
          {query.error && <ErrorText>No hemos podido entrar con Google. Inténtalo otra vez.</ErrorText>}
          {inApp && <OpenOutside url={`${appUrl()}${next}`} />}
          {isDemo() ? (
            <form action={signInDemo} className="flex w-full flex-col gap-3 sm:max-w-sm">
              <input type="hidden" name="next" value={next} />
              <p className="font-semibold">Demostración con datos inventados. Entra como:</p>
              {DEMO_LOGINS.map((l, i) => (
                <button key={l.id} name="id" value={l.id} className={`boton ${i ? 'boton-secundario' : 'boton-principal'}`}>{l.label}</button>
              ))}
            </form>
          ) : !canSignIn() ? (
            <p className="rounded-campo bg-cielo-suave px-4 py-3 font-semibold">Todavía no se puede entrar. Abriremos pronto.</p>
          ) : (
            <form action={signIn} className="w-full sm:w-auto">
              <input type="hidden" name="next" value={next} />
              <SubmitButton pendingText="Abriendo Google…" className="w-full sm:w-auto"><GoogleG />Entrar con Google</SubmitButton>
            </form>
          )}
          <p className="text-menor text-tinta-suave">Solo para socios y aspirantes mayores de 18 años. Un administrador comprueba cada alta.</p>
        </div>
        <div className="hidden lg:block" aria-hidden="true"><Pista seats={SEATS} big /></div>
      </main>
      <footer className="mx-auto w-full max-w-[1200px] px-4 pb-8 text-menor text-tinta-suave lg:px-8">
        <p className="max-w-2xl">Pádel Náutico es una iniciativa de socios. No es una app oficial del Club Náutico Sevilla ni reserva pistas.</p>
        <Link href="/privacidad" className="enlace inline-flex min-h-12 items-center">Privacidad</Link>
      </footer>
    </div>
  );
}
