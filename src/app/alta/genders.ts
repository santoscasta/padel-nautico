export const GENDERS = [
  { value: 'mujer', label: 'Mujer' }, { value: 'hombre', label: 'Hombre' }, { value: 'nd', label: 'Prefiero no decirlo' },
] as const;

/** La regla está en `kindFits` y `personBlock`: en un partido privado, o con el enlace de quien juega, no se mira el género salvo en los mixtos abiertos. */
export const GENDER_LIMITS = 'Con «Prefiero no decirlo» puedes jugar lo que es para todos, y los partidos privados con enlace o invitación. En lo femenino o masculino solo entras con el enlace de alguien que juegue, y en lo mixto no puedes entrar.';
