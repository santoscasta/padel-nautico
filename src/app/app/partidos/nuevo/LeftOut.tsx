import { Banner } from '@/components/ui/Notice';
import { joinNames } from '@/lib/view/text';
import type { Companion } from './types';

/** Aviso, junto a lo que se acaba de cambiar, de quién deja de estar invitado. El hueco está siempre para que se anuncie. */
export function LeftOut({ people, by }: { people: ReadonlyArray<Companion>; by: 'este nivel' | 'este tipo de partido' }) {
  const many = people.length > 1;
  return (
    <div role="status">
      {people.length > 0 && (
        <div className="mt-3">
          <Banner tone="aviso">
            {joinNames(people.map((c) => c.name))} {many ? 'no encajan' : 'no encaja'} con {by} y no {many ? 'recibirán' : 'recibirá'} la invitación. Si vuelves a cambiarlo, {many ? 'seguirán' : 'seguirá'} en tu lista.
          </Banner>
        </div>
      )}
    </div>
  );
}
