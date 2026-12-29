/** El navegador nunca necesita leer la sesión: solo la usa el servidor. */
const SAFE = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' } as const;
const DAY = 24 * 60 * 60;

export const SESSION_COOKIE = 'pala_sesion';
export const ATTEMPT_COOKIE = 'pala_google';
export const sessionOptions = (days: number) => ({ ...SAFE, path: '/', maxAge: days * DAY });
export const ATTEMPT_OPTIONS = { ...SAFE, path: '/auth', maxAge: 10 * 60 };
