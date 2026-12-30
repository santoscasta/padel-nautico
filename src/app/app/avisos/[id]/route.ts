import { redirect } from 'next/navigation';
import { safePath } from '@/lib/safe-path';
import { fromNotices } from '@/lib/view/origin';
import { requireActive } from '@/lib/session';
import { getDeps } from '@/lib/store';

const RECENT = 300;

/** Donde lleva un aviso del móvil: lo marca leído y abre su pantalla. */
export async function GET(_: Request, { params }: RouteContext<'/app/avisos/[id]'>) {
  const { member } = await requireActive();
  const { id } = await params;
  const { store } = await getDeps();
  const notice = (await store.listNotices(member.id, RECENT)).find((n) => n.id === id);
  if (notice) await store.markRead(member.id, notice.id);
  redirect(notice ? safePath(fromNotices(notice.href)) : '/app/avisos');
}
