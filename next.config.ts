import type { NextConfig } from 'next';

const toApp = (source: string, destination = '/app') => ({ source, destination, permanent: false });

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  async redirects() {
    return [
      toApp('/app/me', '/app/perfil'),
      toApp('/app/me/edit', '/app/perfil/editar'),
      toApp('/app/notifications', '/app/avisos'),
      toApp('/app/players/:path*'),
      toApp('/app/leaderboard'),
      toApp('/app/tournaments/:path*', '/app/competiciones'),
      toApp('/invite/:path*'),
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          // El código de un partido privado va en la dirección: no debe salir de la app.
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
