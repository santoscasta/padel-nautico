/** Una operación detrás de otra para la misma clave. Vale para un solo servidor, que es como funciona Pádel Náutico. */
const tails = new Map<string, Promise<unknown>>();

export async function inTurn<T>(key: string, run: () => Promise<T>): Promise<T> {
  const mine = (tails.get(key) ?? Promise.resolve()).then(run);
  const tail = mine.catch(() => undefined);
  tails.set(key, tail);
  try {
    return await mine;
  } finally {
    if (tails.get(key) === tail) tails.delete(key);
  }
}
