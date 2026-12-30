import type { Metadata } from 'next';
import Link from 'next/link';
import { TaskList } from '@/components/match/Tasks';
import { Expiry } from '@/components/ui/Expiry';
import { Empty } from '@/components/ui/Notice';
import { clockOf, dayOf, dayShort } from '@/lib/domain/time';
import { tasksOfMember, unreadOf } from '@/lib/my-tasks';
import { freshDeps } from '@/lib/queries';
import { requireActive } from '@/lib/session';
import { expiryOf, isPending, tasksText } from '@/lib/view/my-tasks';
import { NoticeList } from './NoticeList';

export const metadata: Metadata = { title: 'Avisos' };
const PAGE = 30;
const STATE = { true: 'Pendiente', false: 'Cerrado' } as const;

export default async function NoticesPage({ searchParams }: PageProps<'/app/avisos'>) {
  const { member } = await requireActive();
  const { ver } = await searchParams;
  const limit = Math.min(300, Math.max(PAGE, Number(ver) || PAGE));
  const deps = await freshDeps();
  const [{ tasks, now }, notices, unread] = await Promise.all([
    tasksOfMember(deps, member), deps.store.listNotices(member.id, limit + 1), unreadOf(deps, member),
  ]);
  const today = dayOf(now);
  const answers = tasks.filter((t) => t.answer);
  const date = (ms: number) => `${dayOf(ms) === today ? 'Hoy' : dayShort(dayOf(ms))}, ${clockOf(ms)}`;
  const items = notices.slice(0, limit).map((n) => {
    const pending = isPending(n, tasks);
    return { id: n.id, text: n.text, href: n.href, read: n.readAt !== null || pending === false, date: date(n.createdAt), state: pending === null ? null : STATE[`${pending}`], closed: pending === false };
  });

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6">
      <Expiry {...expiryOf(tasks, now)} />
      <h1 className="text-pagina">Avisos</h1>
      {answers.length > 0 && (
        <section aria-labelledby="respuesta" className="flex flex-col gap-3">
          <h2 id="respuesta" className="text-seccion">Necesitan respuesta</h2>
          <TaskList tasks={answers} from="avisos" />
          {tasks.length > answers.length && <Link href="/app/mis-partidos" className="enlace inline-flex min-h-12 items-center self-start">{tasksText(tasks.length)}</Link>}
        </section>
      )}
      <section aria-labelledby="historial" className="flex flex-col gap-3">
        <h2 id="historial" className={answers.length > 0 ? 'text-seccion' : 'sr-only'}>Historial</h2>
        {notices.length === 0
          ? <Empty>No tienes avisos. Aquí verás los cambios de tus partidos.</Empty>
          : <NoticeList unread={unread} items={items} />}
        {notices.length > limit && <Link href={`?ver=${limit + PAGE}`} scroll={false} className="boton boton-secundario self-start">Ver más</Link>}
      </section>
    </div>
  );
}
