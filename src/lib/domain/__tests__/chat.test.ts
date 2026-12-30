import { describe, expect, it } from 'vitest';
import { chatClosed, chatClosesAt, cleanMessage, MESSAGE_MAX } from '../chat';
import { at, match, SATURDAY } from './helpers';

const m = match(['a', 'b']); // sábado, 19:30–21:00

describe('hasta cuándo se puede escribir', () => {
  it('se cierra una hora después de acabar el partido, no de empezar', () => {
    expect(chatClosesAt(m)).toBe(at(SATURDAY, '22:00'));
  });
  it('se abre al crear el partido y sigue abierto hasta el último instante', () => {
    expect(chatClosed(m, m.createdAt)).toBeNull();
    expect(chatClosed(m, at(SATURDAY, '20:15'))).toBeNull();
    expect(chatClosed(m, at(SATURDAY, '22:00') - 1)).toBeNull();
    expect(chatClosed(m, at(SATURDAY, '22:00'))).toBe('El partido ha terminado. Ya no se pueden enviar mensajes.');
  });
  it('un partido de última hora se cierra ya de noche', () => {
    expect(chatClosesAt(match(['a'], { time: '21:00' }))).toBe(at(SATURDAY, '23:30'));
  });
  it('apuntar el resultado no lo cierra antes de tiempo', () => {
    expect(chatClosed({ ...m, status: 'cerrado' }, at(SATURDAY, '21:30'))).toBeNull();
  });
  it('se cierra en cuanto se cancela', () => {
    expect(chatClosed({ ...m, status: 'cancelado' }, m.createdAt)).toBe('Se ha cancelado el partido. Ya no se pueden enviar mensajes.');
  });
});

describe('texto del mensaje', () => {
  it('quita lo que sobra y conserva los saltos de línea', () => {
    expect(cleanMessage('  Llevo botes \r\n\r\n\r\n\r\n Nos vemos  ')).toBe('Llevo botes\n\nNos vemos');
  });
  it('quita caracteres de control, que la base de datos no admite', () => {
    expect(cleanMessage('ho\u0000la\u0007')).toBe('hola');
  });
  it('un tabulador separa palabras', () => {
    expect(cleanMessage('pista\t3')).toBe('pista 3');
  });
  it('avisa si está vacío o es demasiado largo', () => {
    expect(() => cleanMessage(' \n ')).toThrow('Escribe un mensaje.');
    expect(cleanMessage('x'.repeat(MESSAGE_MAX))).toHaveLength(MESSAGE_MAX);
    expect(() => cleanMessage('x'.repeat(MESSAGE_MAX + 1))).toThrow('500');
  });
});
