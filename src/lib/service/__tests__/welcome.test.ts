import { existsSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '@/lib/store/memory-store';
import type { Member } from '@/lib/store/types';
import type { Deps } from '../deps';
import { deliverMail, mailContent } from '../mail';
import { approve, readmit, suspend } from '../members';
import { WELCOME_EXTRAS, WELCOME_KIND, WELCOME_STEPS } from '../welcome';

const ALL = [...WELCOME_STEPS, ...WELCOME_EXTRAS];
const NOW = Date.parse('2026-12-30T10:00:00Z');
const ORIGIN = 'https://pala.example.com';
let store: MemoryStore;
let deps: Deps;

const nora: Member = {
  id: 'nora', status: 'pendiente', role: 'socio', firstName: 'Nora', lastName: 'Ejemplo', memberNumber: 'N-1', gender: 'nd',
  email: 'nora@example.com', elo: null, rated: 0, played: 0, won: 0, mail: true, photo: null, reason: null,
  requestedAt: NOW, decidedAt: null,
};
const mail = (patch: object = {}) => ({
  id: '1', email: 'nora@example.com', body: 'Ya puedes jugar.', href: '/app', kind: WELCOME_KIND, firstName: 'Nora', ...patch,
});
async function sentMails() {
  const send = vi.fn(async () => new Response('{}', { status: 200 }));
  await deliverMail(deps, { key: 'k', from: 'Pádel Náutico <a@example.com>', origin: ORIGIN, send, pause: async () => undefined });
  return send.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)));
}

beforeEach(async () => {
  store = new MemoryStore(() => NOW);
  deps = { store, now: () => NOW, adminEmails: [] };
  await store.insertMember(nora);
});

describe('correo de bienvenida', () => {
  it('sale una sola vez al aprobar el alta y saluda por el nombre', async () => {
    await approve(deps, 'nora');
    const [first, ...rest] = await sentMails();
    expect(rest).toEqual([]);
    expect(first.to).toEqual(['nora@example.com']);
    expect(first.subject).toBe('Ya puedes jugar, Nora. Faltabas tú');
    expect(first.text).toContain('Faltabas tú, Nora');
    expect(first.html).toContain('Faltabas tú, Nora');
    expect(await sentMails()).toEqual([]);
  });

  it('en la campana sigue saliendo el aviso corto', async () => {
    await approve(deps, 'nora');
    expect((await store.listNotices('nora', 5)).map((n) => n.text)).toEqual(['Ya puedes jugar. Busca un partido de tu nivel o crea el tuyo.']);
  });

  it('no se repite al readmitir a alguien', async () => {
    await approve(deps, 'nora');
    await sentMails();
    await suspend(deps, 'nora', 'Motivo de prueba');
    await readmit(deps, 'nora');
    expect((await sentMails()).map((m) => m.subject).join()).not.toContain('Faltabas tú');
  });

  it('avisa a quien se readmite, aunque tenga apagados los correos', async () => {
    await approve(deps, 'nora');
    await suspend(deps, 'nora', 'Motivo de prueba');
    await store.updateMember('nora', ['suspendido'], { mail: false });
    await sentMails();
    await readmit(deps, 'nora');
    expect((await store.listNotices('nora', 1))[0]).toMatchObject({
      kind: 'cuenta', href: '/app', text: 'Vuelves a tener acceso a Pádel Náutico. Ya puedes jugar.',
    });
    expect((await sentMails()).map((m) => m.subject)).toEqual(['Vuelves a tener acceso a Pádel Náutico']);
  });

  it('cuenta lo mismo en texto y en HTML, con la dirección de cada pantalla', () => {
    const { text, html } = mailContent(mail(), ORIGIN);
    for (const step of ALL) {
      for (const part of [text, html]) {
        expect(part).toContain(step.title);
        expect(part).toContain(step.text);
        expect(part).toContain(`${ORIGIN}${step.href}`);
      }
    }
  });

  it('solo enlaza pantallas que existen', () => {
    for (const { href } of ALL) expect(existsSync(path.join('src/app', href, 'page.tsx')), href).toBe(true);
  });

  it('todas sus imágenes existen y se piden a la dirección de la app', () => {
    const images = [...mailContent(mail(), ORIGIN).html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
    expect(images).toHaveLength(WELCOME_EXTRAS.length + 2);
    for (const src of images) {
      expect(src.startsWith(`${ORIGIN}/`), src).toBe(true);
      expect(existsSync(path.join('public', src.slice(ORIGIN.length))), src).toBe(true);
    }
  });

  it('aclara que no reserva pistas y no deja pasar HTML en el nombre', () => {
    const { text, html } = mailContent(mail({ firstName: '<b>Nora</b>' }), ORIGIN);
    expect(text).toContain('no reserva pistas');
    expect(html).not.toContain('<b>Nora</b>');
  });

  it('sin nombre, saluda igual', () => {
    expect(mailContent(mail({ firstName: null }), ORIGIN)).toMatchObject({ subject: 'Ya puedes jugar. Faltabas tú', text: expect.stringMatching(/^Faltabas tú\n/) });
  });

  it('los demás avisos conservan su formato', () => {
    expect(mailContent(mail({ kind: 'cuenta' }), ORIGIN).subject).toBe('Ya puedes jugar');
  });
});
