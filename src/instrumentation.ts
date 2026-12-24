const HOUR = 60 * 60 * 1000;
const FIRST_RUN = 60 * 1000;

/**
 * En Railway el servidor está siempre encendido, así que él mismo lanza cada hora la tarea de plazos y avisos.
 * En Vercel lo hace `vercel.json`.
 */
export function register(): void {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (!process.env.RAILWAY_ENVIRONMENT_ID || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  // Si nadie ha puesto una contraseña para la tarea, vale una que solo conoce este proceso.
  process.env.CRON_SECRET ||= crypto.randomUUID();
  const url = `http://127.0.0.1:${process.env.PORT ?? 3000}/api/cron/plazos`;
  const run = async () => {
    try {
      const response = await fetch(url, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
      if (!response.ok) console.error('[plazos] la tarea respondió', response.status);
    } catch (e: unknown) {
      console.error('[plazos]', e instanceof Error ? e.message : 'no se pudo lanzar');
    }
  };
  setTimeout(run, FIRST_RUN).unref();
  setInterval(run, HOUR).unref();
}
