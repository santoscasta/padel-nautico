/** Correo de bienvenida: sale al aprobar el alta y cuenta qué se puede hacer en la app. */
import type { OutgoingMail } from '@/lib/store/types';
import { FOOT } from './mail-layout';
import { welcomeHtml } from './welcome-html';

export const WELCOME_KIND = 'bienvenida';

type Step = Readonly<{ title: string; text: string; href: string }>;
/** `icon` es el nombre del dibujo en public/correo. */
type Extra = Step & Readonly<{ icon: string }>;

/** Lo primero, en orden. */
export const WELCOME_STEPS: ReadonlyArray<Step> = [
  { title: 'Di tu nivel', text: 'Son cinco preguntas. Sin nivel no puedes unirte a partidos ni crearlos.', href: '/nivel' },
  { title: 'Únete a un partido', text: 'Elige una plaza libre en un partido de tu nivel. ¿Está completo? Apúntate a la lista de espera.', href: '/app' },
  { title: 'O monta el tuyo', text: 'Pon día, hora y nivel, y compártelo por WhatsApp. Puede ser abierto o privado, amistoso o de los que cuentan.', href: '/app/partidos/nuevo' },
];
export const WELCOME_EXTRAS: ReadonlyArray<Extra> = [
  { icon: 'avisame', title: 'Que te avisemos', text: 'Marca tus días y horas, y te avisamos en la campana o en el móvil cuando salga partido.', href: '/app/avisame' },
  { icon: 'partidos', title: 'Resultados y revancha', text: 'Apunta el marcador, confirma el de la otra pareja y repite partido con los mismos.', href: '/app/mis-partidos' },
  { icon: 'companeros', title: 'Tus compañeros', text: 'Guarda a la gente con la que juegas e invítala al siguiente.', href: '/app/companeros' },
  { icon: 'torneos', title: 'Torneos y liga', text: 'Apúntate en pareja cuando se abra la inscripción y sigue los cruces.', href: '/app/competiciones' },
  { icon: 'nivel', title: 'Tu nivel, al día', text: 'Va de 1,0 a 7,0 y cambia con cada resultado confirmado; los amistosos no cuentan.', href: '/app/perfil' },
];
export const WELCOME_COPY = {
  approved: 'Tu alta está aprobada. En pádel hacen falta cuatro, y ya tienes tu plaza.',
  start: 'Empieza por aquí',
  more: 'Y cuando le cojas el gusto',
  courtsTitle: 'La pista se reserva aparte',
  courts: 'Pádel Náutico no reserva pistas. Resérvala en el Área de Socios del club y apúntala en el partido para que la vean los demás.',
  cta: 'Buscar partido',
} as const;

const line = (origin: string) => (s: Step): string => `${s.title}\n${s.text}\n${origin}${s.href}`;

export function welcomeContent({ firstName, href }: OutgoingMail, origin: string) {
  const headline = firstName ? `Faltabas tú, ${firstName}` : 'Faltabas tú';
  const url = `${origin}${href}`;
  const c = WELCOME_COPY;
  return {
    subject: firstName ? `Ya puedes jugar, ${firstName}. Faltabas tú` : 'Ya puedes jugar. Faltabas tú',
    text: [
      headline, c.approved, `${c.cta}: ${url}`, c.start.toUpperCase(), ...WELCOME_STEPS.map(line(origin)),
      c.more.toUpperCase(), ...WELCOME_EXTRAS.map(line(origin)), `${c.courtsTitle}\n${c.courts}`, FOOT,
    ].join('\n\n'),
    html: welcomeHtml({ headline, url, origin, copy: c, steps: WELCOME_STEPS, extras: WELCOME_EXTRAS }),
  };
}
