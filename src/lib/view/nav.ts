/** En qué parte del menú está cada pantalla, para marcarla. */
export type Section = 'partidos' | 'crear' | 'mis-partidos' | 'torneos' | 'perfil' | 'admin' | 'avisos';

const under = (path: string, base: string): boolean => path === base || path.startsWith(`${base}/`);

/** Gana la primera que encaja: «Crear» va antes que las fichas de partido. */
const PLACES: ReadonlyArray<readonly [base: string, section: Section]> = [
  ['/app/partidos/nuevo', 'crear'],
  ['/app/partidos', 'partidos'],
  ['/app/competiciones', 'torneos'],
  ['/app/avisame', 'partidos'],
  ['/app/socios', 'partidos'],
  ['/app/mis-partidos', 'mis-partidos'],
  ['/app/perfil', 'perfil'],
  ['/app/companeros', 'perfil'],
  ['/app/admin', 'admin'],
  ['/app/avisos', 'avisos'],
];

export function sectionOf(path: string): Section | null {
  if (path === '/app') return 'partidos';
  return PLACES.find(([base]) => under(path, base))?.[1] ?? null;
}

/** En la barra del móvil solo caben cuatro: a Administración se entra desde Perfil y a Torneos, desde Partidos. */
export function bottomTab(path: string): Section | null {
  const section = sectionOf(path);
  if (section === 'admin') return 'perfil';
  return section === 'torneos' ? 'partidos' : section;
}
