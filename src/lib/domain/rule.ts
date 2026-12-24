/** Una regla que no se cumple. El texto es el que lee el socio. */
export class RuleError extends Error {}

export const fail = (text: string): never => { throw new RuleError(text); };
export const need = (ok: boolean, text: string): void => { if (!ok) fail(text); };
