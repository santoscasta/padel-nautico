import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Jost } from 'next/font/google';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ServiceWorker } from '@/components/ServiceWorker';
import { Trail } from '@/components/ui/Trail';
import { appUrl, isDemo } from '@/lib/env';
import '../styles/global.css';

const jost = Jost({ subsets: ['latin'], variable: '--fuente-titulo', display: 'swap' });
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--fuente-texto', display: 'swap' });

const description = 'Pádel entre socios';
export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: 'Pádel Náutico', template: '%s · Pádel Náutico' },
  description,
  applicationName: 'Pádel Náutico',
  robots: { index: false, follow: false },
  appleWebApp: { title: 'Pádel Náutico', capable: true, statusBarStyle: 'default' },
  openGraph: { title: 'Pádel Náutico', description, siteName: 'Pádel Náutico', locale: 'es_ES', type: 'website' },
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#144A27', colorScheme: 'light', width: 'device-width', initialScale: 1, viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // La política de seguridad usa un nonce por petición: ninguna página puede ser estática.
  await connection();
  return (
    <html lang="es" className={`${jost.variable} ${atkinson.variable}`}>
      <body>
        {isDemo() && <p className="bg-tinta px-4 py-1 text-center text-menor text-blanco">Muestra con datos inventados</p>}
        {children}<ServiceWorker />
        <Suspense><Trail /></Suspense>
      </body>
    </html>
  );
}
