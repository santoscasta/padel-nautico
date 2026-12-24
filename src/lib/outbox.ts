import 'server-only';
import { appUrl, canSendMail } from '@/lib/env';
import { deliverMail } from '@/lib/service/mail';
import { getDeps } from '@/lib/store';

/** Envía los avisos en cola. Sin proveedor de correo configurado no hace nada. */
export async function sendQueuedMail(): Promise<number> {
  if (!canSendMail()) return 0;
  return deliverMail(await getDeps(), {
    key: process.env.RESEND_API_KEY as string, from: process.env.RESEND_FROM as string, origin: appUrl(),
  });
}
