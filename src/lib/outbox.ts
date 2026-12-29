import 'server-only';
import { appUrl, canSendMail, isDemo } from '@/lib/env';
import { deliverMail } from '@/lib/service/mail';
import { deliverPush } from '@/lib/service/push';
import { getDeps } from '@/lib/store';

/** Envía los avisos en cola. Sin proveedor de correo configurado no hace nada. */
async function sendQueuedMail(): Promise<number> {
  if (!canSendMail()) return 0;
  return deliverMail(await getDeps(), {
    key: process.env.RESEND_API_KEY as string, from: process.env.RESEND_FROM as string, origin: appUrl(),
  });
}

const sendQueuedPush = async (): Promise<number> => (isDemo() ? 0 : deliverPush(await getDeps(), { subject: appUrl() }));

/** Vacía las dos colas. Que falle una no detiene la otra. */
export async function sendQueued(): Promise<Readonly<{ mailed: number; pushed: number }>> {
  const [mail, push] = await Promise.allSettled([sendQueuedMail(), sendQueuedPush()]);
  for (const r of [mail, push]) if (r.status === 'rejected') console.error('[avisos]', r.reason);
  return { mailed: mail.status === 'fulfilled' ? mail.value : 0, pushed: push.status === 'fulfilled' ? push.value : 0 };
}
