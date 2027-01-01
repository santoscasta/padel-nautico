import { isPlayer } from '@/lib/domain/match';
import { appUrl } from '@/lib/env';
import { getViewer, isActive } from '@/lib/session';
import { getDeps } from '@/lib/store';
import { icsOf } from '@/lib/view/match-ics';

const UUID = /^[0-9a-f-]{36}$/i;
const missing = () => new Response(null, { status: 404 });

/** Solo para quien juega el partido y mientras esté por jugar. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  const { id } = await params;
  if (!isActive(viewer) || !UUID.test(id)) return missing();
  const { store, now } = await getDeps();
  const match = await store.getMatch(id);
  if (!match || match.status !== 'programado' || !isPlayer(match, viewer.member.id)) return missing();
  return new Response(icsOf(match, `${appUrl()}/app/partidos/${id}`, now()), {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="partido.ics"', 'cache-control': 'private, no-store' },
  });
}
