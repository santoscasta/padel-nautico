/** El archivo que trabaja sin conexión (public/sw.js), ejecutado con una caché de mentira. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const ORIGIN = 'https://pala.example.com';
type FetchEvent = Readonly<{ request: { url: string; method: string; mode: string }; respondWith: (r: Promise<unknown>) => void }>;

function worker() {
  const stored = new Map<string, unknown>();
  const urlOf = (r: string | { url: string }) => (typeof r === 'string' ? r : r.url);
  const cache = {
    addAll: async (urls: string[]) => { for (const u of urls) stored.set(ORIGIN + u, 'fijo'); },
    match: async (r: { url: string }) => stored.get(r.url),
    put: async (r: { url: string }, body: unknown) => { stored.set(r.url, body); },
    keys: async () => [...stored.keys()].map((url) => ({ url })),
    delete: async (r: string | { url: string }) => stored.delete(urlOf(r)),
  };
  const listeners = new Map<string, (event: never) => void>();
  const self = {
    addEventListener: (type: string, run: (event: never) => void) => listeners.set(type, run),
    skipWaiting: () => undefined, location: { origin: ORIGIN },
  };
  const fetched: string[] = [];
  runInNewContext(readFileSync(path.resolve('public/sw.js'), 'utf8'), {
    self, URL, Response, caches: { open: async () => cache },
    fetch: async (r: { url: string }) => { fetched.push(r.url); return { ok: true, clone: () => 'copia' }; },
  });
  const install = async () => {
    let work: Promise<unknown> = Promise.resolve();
    listeners.get('install')?.({ waitUntil: (p: Promise<unknown>) => { work = p; } } as never);
    await work;
  };
  const load = async (file: string) => {
    let answer: Promise<unknown> = Promise.resolve();
    const event: FetchEvent = {
      request: { url: `${ORIGIN}/_next/static/${file}`, method: 'GET', mode: 'cors' }, respondWith: (r) => { answer = r; },
    };
    listeners.get('fetch')?.(event as never);
    await answer;
  };
  return { stored, fetched, install, load };
}

it('no crece sin fin: tira los archivos más antiguos y conserva los recientes y la página sin conexión', async () => {
  const sw = worker();
  await sw.install();
  for (let i = 0; i < 400; i += 1) await sw.load(`${i}.js`);
  const files = [...sw.stored.keys()].filter((u) => u.includes('/_next/static/'));
  expect(files).toHaveLength(150);
  expect(files).toContain(`${ORIGIN}/_next/static/399.js`);
  expect(files).not.toContain(`${ORIGIN}/_next/static/0.js`);
  expect([...sw.stored.keys()]).toEqual(expect.arrayContaining([`${ORIGIN}/offline`, `${ORIGIN}/icons/icon-192.png`]));
});

it('lo que ya tiene no lo vuelve a pedir', async () => {
  const sw = worker();
  await sw.load('a.js');
  await sw.load('a.js');
  expect(sw.fetched).toHaveLength(1);
});
