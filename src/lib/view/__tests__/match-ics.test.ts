import { expect, it } from 'vitest';
import { at, match } from '@/lib/domain/__tests__/helpers';
import { icsOf } from '../match-ics';

const NOW = at('2026-12-24', '12:00');
const URL = 'https://padelnautico.es/app/partidos/m1';
const lines = (text: string) => text.replaceAll('\r\n ', '').split('\r\n');

it('lleva el día, la hora y el enlace, en hora universal', () => {
  const out = lines(icsOf(match(['a']), URL, NOW));
  expect(out).toEqual(expect.arrayContaining([
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:m1@padelnautico.es', 'DTSTAMP:20261224T110000Z',
    'DTSTART:20261226T183000Z', 'DTEND:20261226T200000Z', 'SUMMARY:Pádel en el Náutico', 'LOCATION:Club Náutico Sevilla', `URL:${URL}`, 'END:VCALENDAR',
  ]));
});

it('con pista apuntada, dice cuál', () => {
  const m = match(['a'], { court: { state: 'reservada', number: 3, holderId: 'a' } });
  expect(lines(icsOf(m, URL, NOW))).toContain('LOCATION:Club Náutico Sevilla\\, pista 3');
});

it('ninguna línea pasa de 75 octetos y todas acaban en CRLF', () => {
  const text = icsOf(match(['a'], { id: 'x'.repeat(90) }), URL.repeat(3), NOW);
  expect(text.endsWith('\r\n')).toBe(true);
  for (const line of text.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});
