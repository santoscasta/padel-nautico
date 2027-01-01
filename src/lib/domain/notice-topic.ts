/**
 * Avisos que cada uno puede apagar en el móvil y en el correo. En la campana salen siempre.
 * Lo que cambia un partido propio o hay que contestar no tiene tema: no se puede apagar.
 */
export const TOPICS = [
  { id: 'invitaciones', name: 'Invitaciones a partidos', kinds: ['invitacion'] },
  { id: 'mensajes', name: 'Mensajes de tus partidos', kinds: ['chat'] },
  { id: 'recordatorios', name: 'Recordatorios', hint: 'El del día antes y el de apuntar el resultado', kinds: ['listo', 'apuntar'] },
] as const;
export type Topic = (typeof TOPICS)[number]['id'];
export const TOPIC_IDS: ReadonlyArray<Topic> = TOPICS.map((t) => t.id);

export const topicOf = (kind: string): Topic | null =>
  TOPICS.find((t) => (t.kinds as ReadonlyArray<string>).includes(kind))?.id ?? null;
