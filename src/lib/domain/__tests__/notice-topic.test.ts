import { expect, it } from 'vitest';
import { TOPICS, topicOf } from '../notice-topic';

it('cada tema reúne sus avisos', () => {
  expect(['invitacion', 'chat', 'listo', 'apuntar'].map(topicOf)).toEqual(['invitaciones', 'mensajes', 'recordatorios', 'recordatorios']);
  expect(TOPICS.map((t) => t.id)).toEqual(['invitaciones', 'mensajes', 'recordatorios']);
});

it('lo que cambia un partido propio o hay que contestar no se puede apagar', () => {
  for (const kind of ['cancelado', 'hora', 'pista', 'sin_pista', 'falta_pista', 'falta_gente', 'baja', 'quitado', 'turno', 'confirmar', 'responder', 'reserva', 'revision_admin']) expect(topicOf(kind)).toBeNull();
});
