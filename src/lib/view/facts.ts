/** Datos menores de un partido, de más a menos importante. «Todos» no se dice: es lo normal. */
export function factsOf(m: Readonly<{ kind: string | null; friendly: boolean }>): ReadonlyArray<string> {
  return [m.kind === 'Todos' ? null : m.kind, m.friendly ? 'Amistoso' : 'Puntuable'].filter((f): f is string => Boolean(f));
}
