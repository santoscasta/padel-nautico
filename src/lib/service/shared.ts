import type { Match } from '@/lib/domain/match';
import type { Store } from '@/lib/store/types';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** `pass`: lo comparte quien juega, y deja entrar aunque no se cumplan las condiciones. */
export type Shared = Readonly<{ match: Match; pass: boolean }>;

/** El partido de un enlace compartido: con el código de quien juega o, si es abierto, con su identificador, que no da ningún pase. */
export async function sharedMatch(store: Store, code: string): Promise<Shared | null> {
  const byCode = await store.getMatchByCode(code);
  if (byCode) return { match: byCode, pass: true };
  const match = ID.test(code) ? await store.getMatch(code) : null;
  return match?.visibility === 'abierto' ? { match, pass: false } : null;
}
