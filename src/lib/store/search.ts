const MAX_WORDS = 4;

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Palabras buscadas, sin tildes. Solo letras, cifras y guiones: nada que la consulta lea como parte del filtro. */
export const searchWords = (text: string): ReadonlyArray<string> =>
  plain(text).replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);

export const matchesWords = (haystack: string, words: ReadonlyArray<string>): boolean =>
  words.every((w) => plain(haystack).includes(w));
