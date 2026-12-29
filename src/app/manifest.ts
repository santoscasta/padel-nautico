import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pádel Náutico', short_name: 'Pádel Náutico', description: 'Pádel entre socios', lang: 'es',
    start_url: '/app', scope: '/', display: 'standalone', background_color: '#EAF2F6', theme_color: '#1F6B2E',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    categories: ['sports'],
  };
}
