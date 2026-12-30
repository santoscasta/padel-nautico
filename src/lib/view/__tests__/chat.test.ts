import { expect, it } from 'vitest';
import { at, match, SATURDAY } from '@/lib/domain/__tests__/helpers';
import type { ChatMessage, Member } from '@/lib/store/types';
import { chatView } from '../chat';

const m = match(['a', 'b']);
const people = new Map([['b', { id: 'b', firstName: 'Bea', lastName: 'Ruiz' } as Member]]);
const line = (memberId: string, clock: string, text = 'Hola', day = SATURDAY): ChatMessage => ({ id: `${memberId}${clock}`, matchId: 'm1', memberId, text, at: at(day, clock) });
const view = (messages: ReadonlyArray<ChatMessage>, now = at(SATURDAY, '12:00'), isNew = false) => chatView({ match: m, messages, people, viewerId: 'a', now, isNew });

it('dice quién y cuándo; el día, solo si no es hoy', () => {
  expect(view([line('b', '18:42', 'Hola', '2026-12-25'), line('a', '09:05')])?.lines).toMatchObject([
    { name: 'Bea R.', mine: false, when: 'viernes 25, 18:42' }, { name: 'Tú', mine: true, when: '09:05' },
  ]);
});
it('el enlace de arriba resume lo que hay', () => {
  expect(view([])?.summary).toBe('Escribir a los jugadores');
  expect(view([line('a', '09:05')])?.summary).toBe('1 mensaje');
  expect(view([line('a', '09:05'), line('b', '09:06')])?.summary).toBe('2 mensajes');
  expect(view([line('b', '09:06')], undefined, true)?.summary).toBe('Mensajes nuevos');
});
it('cerrado conserva lo escrito; si nadie escribió, no sale', () => {
  const late = at('2026-12-27', '09:00');
  expect(view([line('b', '18:42')], late)?.closed).toContain('Ya no se pueden enviar mensajes');
  expect(view([], late)).toBeNull();
});
