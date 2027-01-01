import { ImageResponse } from 'next/og';
import { peopleIn } from '@/lib/queries';
import { getRateLimiter } from '@/lib/security/rate-limit';
import { sharedMatch } from '@/lib/service/shared';
import { getDeps } from '@/lib/store';
import { previewOf } from '@/lib/view/preview';
import { PreviewImage, SIZE } from './PreviewImage';

/** La imagen de un partido al compartir su enlace. Sin sesión: la pide WhatsApp. */
export async function GET(_: Request, { params }: RouteContext<'/p/[codigo]/imagen'>): Promise<Response> {
  const { codigo } = await params;
  const { store, now } = await getDeps();
  const shared = await sharedMatch(store, codigo);
  const preview = shared && previewOf(shared.match, await peopleIn(store, [shared.match]), now());
  if (!preview) return new Response(null, { status: 404 });
  // Dibujarla cuesta: un enlace no puede pedirla sin fin.
  const limit = await getRateLimiter().check(`vista-previa:${shared.match.id}`);
  if (!limit.ok) return new Response(null, { status: 429, headers: { 'retry-after': String(Math.ceil(limit.retryAfterMs / 1000)) } });
  return new ImageResponse(<PreviewImage preview={preview} />, { ...SIZE, headers: { 'cache-control': 'public, max-age=60' } });
}
