/** Opciones del formulario de crear; la hoja de abrir un partido usa las mismas. */
import type { SameKind } from '@/lib/domain/commands';
import { formatTenths, rangeAround, type RangeKind } from '@/lib/domain/level';
import { kindText, type Gender, type MatchKind } from '@/lib/domain/match';

export function rangeOptions(elo: number) {
  const span = (kind: RangeKind) => {
    const r = rangeAround(elo, kind);
    return `De ${formatTenths(r.min)} a ${formatTenths(r.max)}`;
  };
  return [
    { value: 'parecido', label: 'Parecido', hint: span('parecido') },
    { value: 'amplio', label: 'Amplio', hint: span('amplio') },
    { value: 'cualquiera', label: 'Cualquiera', hint: span('cualquiera') },
  ] as const;
}
type KindOption<K extends MatchKind> = Readonly<{ value: K; label: string }>;
export function sameKindOptions(gender: Gender): ReadonlyArray<KindOption<SameKind>> {
  const own: ReadonlyArray<SameKind> = gender === 'mujer' ? ['femenino'] : gender === 'hombre' ? ['masculino'] : [];
  return (['todos', ...own] as const).map((value) => ({ value, label: kindText[value] }));
}
export const kindOptions = (gender: Gender): ReadonlyArray<KindOption<MatchKind>> =>
  (gender === 'nd' ? sameKindOptions(gender) : [...sameKindOptions(gender), { value: 'mixto', label: kindText.mixto }]);
