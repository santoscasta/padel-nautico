import { getViewer, isActive } from '@/lib/session';
import { getDeps } from '@/lib/store';

const missing = () => new Response(null, { status: 404 });

/** Las fotos solo las ven los socios aprobados. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isActive(await getViewer())) return missing();
  const { id } = await params;
  const { store } = await getDeps();
  const member = await store.getMember(id);
  const photo = member?.photo ? await store.readPhoto(id) : null;
  if (!photo) return missing();
  return new Response(new Uint8Array(photo), {
    headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=86400' },
  });
}
