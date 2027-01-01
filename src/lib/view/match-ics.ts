/** El partido como archivo de calendario (iCalendar, RFC 5545). */
import type { Match } from '@/lib/domain/match';
import { MATCH_MINUTES, MINUTE, startOf } from '@/lib/domain/time';

const MAX_OCTETS = 75;
const stamp = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
const escapeText = (s: string): string => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

/** Parte las líneas largas por octetos sin romper ningún carácter; la continuación empieza por un espacio. */
function fold(line: string): string {
  return [...line].reduce<ReadonlyArray<string>>((parts, char) => {
    const last = parts[parts.length - 1];
    return Buffer.byteLength(last + char) <= MAX_OCTETS ? [...parts.slice(0, -1), last + char] : [...parts, ` ${char}`];
  }, ['']).join('\r\n');
}

export function icsOf(m: Match, url: string, now: number): string {
  const start = startOf(m);
  const place = m.court.number ? `Club Náutico Sevilla, pista ${m.court.number}` : 'Club Náutico Sevilla';
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Padel Nautico//ES', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${m.id}@padelnautico.es`, `DTSTAMP:${stamp(now)}`, `SEQUENCE:${m.version}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + MATCH_MINUTES * MINUTE)}`,
    'SUMMARY:Pádel en el Náutico', `LOCATION:${escapeText(place)}`, `DESCRIPTION:${escapeText(`Si cambia la hora o se cancela, lo verás en la ficha: ${url}`)}`, `URL:${url}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].map((line) => `${fold(line)}\r\n`).join('');
}
