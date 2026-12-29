/** Correos de Google de los superadministradores. Solo se configuran por entorno; los demás cargos se nombran en la app. */
export const adminEmails = (): ReadonlyArray<string> =>
  (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

/**
 * Datos inventados en memoria, para enseñar y probar la app. Con base de datos no se activa nunca:
 * la entrada sin contraseña de la muestra no puede llegar a los datos de los socios.
 */
export const isDemo = (): boolean =>
  process.env.PALA_DEMO === '1' && !process.env.DATABASE_URL && !process.env.VERCEL;

/** Sin base de datos o sin el acceso de Google nadie puede entrar: la portada lo dice en vez de ofrecer un botón que falla. */
export const canSignIn = (): boolean => Boolean(
  process.env.DATABASE_URL && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

export const appUrl = (): string => (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export const canSendMail = (): boolean => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
