/** El navegador nunca necesita leer la sesión: solo la usa el servidor. */
export const SESSION_COOKIES = {
  httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/',
} as const;
