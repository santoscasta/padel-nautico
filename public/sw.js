// Guarda solo archivos de la app. Nunca páginas, respuestas ni fotos: ahí hay datos de socios.
const CACHE = 'padel-nautico-v3';
// Cada versión de la app trae unos 50 archivos con nombre nuevo: caben las últimas y se tiran las anteriores.
const MAX_FILES = 150;
const OFFLINE = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isBuildFile = (url) => new URL(url).pathname.startsWith('/_next/static/');

// La caché los devuelve por orden de llegada: los primeros son los más antiguos.
async function dropOldest(cache) {
  const files = (await cache.keys()).filter(({ url }) => isBuildFile(url));
  await Promise.all(files.slice(0, Math.max(0, files.length - MAX_FILES)).map((file) => cache.delete(file)));
}

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await dropOldest(cache);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE)) ?? Response.error()));
    return;
  }
  if (isBuildFile(url)) event.respondWith(fromCacheFirst(request));
});

// Avisos en el móvil. El contenido llega cifrado y solo se abre dentro de la app.
const readPush = (event) => {
  try {
    return event.data?.json() ?? {};
  } catch {
    return {};
  }
};

self.addEventListener('push', (event) => {
  const { body, tag, href } = readPush(event);
  event.waitUntil(self.registration.showNotification('Pádel Náutico', {
    body: body ?? 'Tienes un aviso nuevo.', tag, renotify: Boolean(tag), lang: 'es',
    icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { href: href ?? '/app/avisos' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.href ?? '/app/avisos', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window' });
    const tab = open.find((c) => new URL(c.url).pathname.startsWith('/app'));
    if (!tab) return self.clients.openWindow(url.href);
    await tab.focus();
    return tab.navigate(url.href).catch(() => self.clients.openWindow(url.href));
  })());
});
