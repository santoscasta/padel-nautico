/** Preguntar por qué se va quien borra su cuenta: el correo y la respuesta, que se guarda sin decir de quién es. */
import { z } from 'zod';
import { cleanComment, FAREWELL_LINK_DAYS, isLeaveReason } from '@/lib/domain/farewell';
import { RuleError } from '@/lib/domain/rule';
import { dayOf } from '@/lib/domain/time';
import type { OutgoingMail } from '@/lib/store/types';
import type { Deps } from './deps';
import { button, escapeHtml, frame } from './mail-layout';

const TEXT = [
  'Hemos borrado tu cuenta de Pádel Náutico y tus datos.',
  '¿Nos dices por qué te vas? Es una sola pregunta y nos ayuda a mejorar. Tu respuesta se guarda sin tu nombre ni tu correo.',
] as const;
const CTA = 'Decir por qué me voy';
const FAREWELL_FOOT = `Es el último correo que te mandamos. El enlace vale ${FAREWELL_LINK_DAYS} días. Pádel Náutico no reserva pistas ni es una app oficial del club.`;

export function farewellContent({ href }: Pick<OutgoingMail, 'href'>, origin: string) {
  const url = `${origin}${href}`;
  const paragraphs = TEXT.map((t) => `<p style="margin:0 0 24px">${escapeHtml(t)}</p>`).join('\n');
  return {
    subject: 'Tu cuenta está borrada. ¿Nos dices por qué?',
    text: [...TEXT, `${CTA}: ${url}`, FAREWELL_FOOT].join('\n\n'),
    html: frame(`${paragraphs}\n${button(url, CTA)}`, FAREWELL_FOOT),
  };
}

const Answer = z.object({ reason: z.unknown(), comment: z.string() });

export async function answerFarewell(deps: Deps, id: string, input: unknown): Promise<void> {
  const { reason, comment } = Answer.parse(input);
  if (!isLeaveReason(reason)) throw new RuleError('Elige un motivo.');
  const saved = await deps.store.farewells.answer(id, { reason, comment: cleanComment(comment), day: dayOf(deps.now()) });
  if (!saved) throw new RuleError('Este enlace ya no vale: se ha usado o ha caducado.');
}
