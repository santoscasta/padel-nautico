export const GENDERS = [
  { value: 'mujer', label: 'Mujer' }, { value: 'hombre', label: 'Hombre' }, { value: 'nd', label: 'Prefiero no decirlo' },
] as const;

/** La regla está en `kindFits` y `personBlock`: a un partido privado se entra sin mirar el género. */
export const GENDER_LIMITS = 'Con «Prefiero no decirlo» puedes jugar lo que es para todos, y los partidos privados con enlace o invitación. En lo femenino, masculino o mixto no puedes entrar.';
