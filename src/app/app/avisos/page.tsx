import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty } from '@/components/ui/Notice';
import { clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { freshDeps } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { NoticeList } from './NoticeList';

export const metadata: Metadata = { title: 'Avisos' };
const PAGE = 30;

export default async function NoticesPage({ searchParams }: PageProps<'/app/avisos'>) {
  const { member } = await requireActive();
  const { ver } = await searchParams;
  const limit = Math.min(300, Math.max(PAGE, Number(ver) || PAGE));
  const { store, now } = await freshDeps();
  const today = dayOf(now());
  const notices = await store.listNotices(member.id, limit + 1);
  const date = (ms: number) => `${dayOf(ms) === today ? 'Hoy' : dayShort(dayOf(ms))}, ${clockOf(ms)}`;

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-5">
      <h1 className="text-pagina">Avisos</h1>
      {notices.length === 0
        ? <Empty>No tienes avisos. Aquí verás los cambios de tus partidos.</Empty>
        : <NoticeList items={notices.slice(0, limit).map((n) => ({ id: n.id, text: n.text, href: n.href, read: n.readAt !== null, date: date(n.createdAt) }))} />}
      {notices.length > limit && <Link href={`?ver=${limit + PAGE}`} scroll={false} className="boton boton-secundario self-start">Ver más</Link>}
    </div>
  );
}
