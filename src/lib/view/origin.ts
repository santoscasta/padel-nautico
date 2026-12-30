/** De dónde se viene a una ficha, para que «volver» lleve allí y lo diga. Viaja en la dirección como `de`. */
export type Origin = Readonly<{ href: string; name: string }>;
export type OriginKey = 'mis-partidos' | 'avisos' | 'perfil' | 'admin';

const PLACES: Readonly<Record<OriginKey, Origin>> = {
  'mis-partidos': { href: '/app/mis-partidos', name: 'Mis partidos' },
  avisos: { href: '/app/avisos', name: 'Avisos' },
  perfil: { href: '/app/perfil', name: 'Perfil' },
  admin: { href: '/app/admin?seccion=resultados', name: 'Administración' },
};
const COMPETITION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** `de` es una pantalla conocida o el identificador de una competición. */
export const withOrigin = (href: string, de: string): string => {
  const [path, hash] = href.split('#');
  return `${path}${path.includes('?') ? '&' : '?'}de=${encodeURIComponent(de)}${hash ? `#${hash}` : ''}`;
};

/** Un aviso lleva a fichas que saben volver a él. A las demás pantallas, tal cual. */
export const fromNotices = (href: string): string => (/^\/app\/(partidos|competiciones)\/[^/]+$/.test(href.split(/[?#]/)[0]) ? withOrigin(href, 'avisos') : href);

/** Lo que llega en la dirección no es de fiar: lo que no se reconoce se ignora. */
export function originOf(de: unknown): Origin | null {
  return typeof de === 'string' && Object.hasOwn(PLACES, de) ? PLACES[de as OriginKey] : null;
}
export const competitionIn = (de: unknown): string | null => (typeof de === 'string' && COMPETITION.test(de) ? de : null);

type Trail = ReadonlyArray<string>;
/**
 * Rastro de pantallas de esta visita, igual que el historial. Solo se recorta si se ha vuelto atrás (`popped`): llegar a la
 * misma pantalla por un enlace añade una entrada, y «atrás» llevaría a la de en medio.
 */
export function follow(trail: Trail, url: string, popped = false): Trail {
  if (trail.at(-1) === url) return trail;
  return popped && trail.at(-2) === url ? trail.slice(0, -1) : [...trail, url].slice(-50);
}
const pathOf = (url: string): string => url.split(/[?#]/)[0];
/** Si la pantalla anterior es el destino, basta con volver en el historial: conserva filtros y posición. */
export const cameFrom = (trail: Trail, href: string): boolean => {
  const previous = trail.at(-2);
  return previous !== undefined && pathOf(previous) === pathOf(href);
};
