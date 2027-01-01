/** Responsable y contacto: salen de la configuración. Lo que falta se dice; no se inventa. */
import { isDemo } from '@/lib/env';

export type PrivacyInfo = Readonly<{
  /** Título del apartado, o null si no hay nada que publicar. */
  title: string | null;
  owner: string | null;
  contact: string | null;
  /** Aviso al principio de la página, o null si el texto está completo. */
  notice: string | null;
}>;

const read = (value: string | undefined): string | null => value?.trim() || null;
export const privacyContact = (): string | null => read(process.env.PRIVACY_CONTACT);
/** A dónde van las sugerencias: al contacto publicado, si es un correo. */
export function suggestionsMail(): string | null {
  if (isDemo()) return 'sugerencias@example.com';
  const contact = privacyContact();
  return contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? contact : null;
}
/** A quién se pide revisar una suspensión. Lo decide el club: el contacto de privacidad no vale en su lugar. */
export const reviewContact = (): string | null => read(process.env.REVIEW_CONTACT);

const DEMO: PrivacyInfo = {
  title: null, owner: null, contact: null,
  notice: 'Es una muestra con datos inventados. El texto definitivo dirá quién es el responsable de los datos y cómo contactar.',
};

export function privacyInfo(): PrivacyInfo {
  if (isDemo()) return DEMO;
  const owner = read(process.env.PRIVACY_OWNER);
  const contact = privacyContact();
  if (owner && contact) return { title: 'Responsable y contacto', owner, contact, notice: null };
  if (contact) return { title: 'Contacto', owner, contact, notice: 'Texto provisional. Falta indicar quién es el responsable de los datos.' };
  const missing = owner ? 'un contacto' : 'quién es el responsable de los datos y su contacto';
  return { title: owner && 'Responsable', owner, contact, notice: `Texto provisional. Falta indicar ${missing} antes de abrir la app a los socios.` };
}
