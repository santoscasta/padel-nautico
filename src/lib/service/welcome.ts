/** Correo de bienvenida: sale al aprobar el alta y cuenta qué se puede hacer en la app. */
import type { OutgoingMail } from '@/lib/store/types';
import { ACCENT, button, escapeHtml, FOOT, frame, INK_SOFT } from './mail-layout';

export const WELCOME_KIND = 'bienvenida';
const SUBJECT = 'Te damos la bienvenida a Pádel Náutico';
const INTRO = 'Ya hemos aprobado tu alta. Esto es lo que puedes hacer en la web:';
const NO_COURTS = 'Una cosa importante: Pádel Náutico no reserva pistas. La pista se reserva en el Área de Socios del club, y luego se apunta en el partido para que la vean los demás.';

type Step = Readonly<{ title: string; text: string; href: string }>;
export const WELCOME_STEPS: ReadonlyArray<Step> = [
  { title: 'Empieza por tu nivel', text: 'Contesta cinco preguntas si aún no lo has hecho. Sin nivel no puedes unirte a partidos ni crearlos.', href: '/nivel' },
  { title: 'Únete a un partido', text: 'Mira los partidos abiertos de tu nivel y elige una plaza libre. Si está completo, apúntate a la lista de espera.', href: '/app' },
  { title: 'Crea el tuyo', text: 'Elige día, hora y nivel. Puede ser abierto o privado, amistoso o que cuente para el nivel, y se comparte por WhatsApp.', href: '/app/partidos/nuevo' },
  { title: 'Pide que te avisemos', text: 'Marca qué días y a qué horas te viene bien, y te avisaremos en la campana cuando salga uno de tu nivel. Si activas los avisos, también en el móvil.', href: '/app/avisame' },
  { title: 'Lleva tus partidos al día', text: 'Consulta los próximos, apunta el resultado y confirma el que apunte la otra pareja. Después puedes repetirlo e invitar a los mismos.', href: '/app/mis-partidos' },
  { title: 'Guarda a tus compañeros', text: 'Cuando juegues con alguien, guárdalo para invitarlo a tus próximos partidos.', href: '/app/companeros' },
  { title: 'Juega torneos y liga', text: 'Apúntate en pareja cuando haya inscripción abierta y sigue los cruces y la clasificación.', href: '/app/competiciones' },
  { title: 'Sigue tu nivel', text: 'Va de 1,0 a 7,0 y cambia con los resultados confirmados; los amistosos no cuentan. En tu perfil también puedes poner tu foto, instalar la app en el móvil y activar los avisos.', href: '/app/perfil' },
];

const stepHtml = (origin: string) => ({ title, text, href }: Step): string =>
  `<p style="margin:0 0 20px"><a href="${escapeHtml(origin + href)}" style="color:${ACCENT};font-weight:bold">${escapeHtml(title)}</a><br>${escapeHtml(text)}</p>`;

export function welcomeContent({ firstName, href }: OutgoingMail, origin: string) {
  const hello = firstName ? `Hola, ${firstName}:` : 'Hola:';
  const url = `${origin}${href}`;
  return {
    subject: SUBJECT,
    text: [
      hello, INTRO, ...WELCOME_STEPS.map((s) => `${s.title}\n${s.text}\n${origin}${s.href}`),
      NO_COURTS, `Abrir Pádel Náutico: ${url}`, FOOT,
    ].join('\n\n'),
    html: frame([
      `<p style="margin:0 0 16px">${escapeHtml(hello)}</p>`,
      `<p style="margin:0 0 24px">${INTRO}</p>`,
      ...WELCOME_STEPS.map(stepHtml(origin)),
      `<p style="margin:0 0 24px;padding:14px 16px;border-left:4px solid ${ACCENT};color:${INK_SOFT}">${NO_COURTS}</p>`,
      button(url, 'Buscar partido'),
    ].join('\n')),
  };
}
