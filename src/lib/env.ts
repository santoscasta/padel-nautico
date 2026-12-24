import { z } from 'zod';

const blankIsMissing = (value: unknown): unknown => (value === '' ? undefined : value);
const optional = z.preprocess(blankIsMissing, z.string().min(1).optional());

const ServerEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ADMIN_EMAILS: optional,
  CRON_SECRET: optional,
  RESEND_API_KEY: optional,
  RESEND_FROM: optional,
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

export function getServerEnv(): ServerEnv {
  const parsed = ServerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Faltan variables de entorno o no son válidas: ${missing}`);
  }
  return parsed.data;
}

/** Correos de Google que administran la app. Solo se configuran por entorno. */
export const adminEmails = (): ReadonlyArray<string> =>
  (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

/** Datos inventados en memoria, para enseñar y probar la app en local. Nunca en un despliegue. */
export const isDemo = (): boolean =>
  process.env.PALA_DEMO === '1' && !process.env.VERCEL && !process.env.RAILWAY_ENVIRONMENT_ID;

/** Sin las claves de Supabase nadie puede entrar: la portada lo dice en vez de ofrecer un botón que falla. */
export const canSignIn = (): boolean => Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY,
);

export const appUrl = (): string => (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export const canSendMail = (): boolean => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
