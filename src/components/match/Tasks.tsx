import Link from 'next/link';
import { ChevronRight, CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import type { MyTask } from '@/lib/view/my-tasks';

/** «Te toca a ti», entera: una fila por cosa. */
export const TaskList = ({ tasks }: { tasks: ReadonlyArray<MyTask> }) => (
  <ul className="tarjeta overflow-hidden">
    {tasks.map((t) => (
      <li key={t.id} className="border-t border-linea first:border-t-0">
        <Link href={t.href} className={cn('fila', t.soon && 'fila-urgente')}>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t.text}<span className="cifras block text-menor font-normal">{t.detail}</span></span>
          <ChevronRight aria-hidden="true" className="flex-none" />
        </Link>
      </li>
    ))}
  </ul>
);

/** Lo más urgente, en la portada. */
export function TaskStrip({ tasks }: { tasks: ReadonlyArray<MyTask> }) {
  if (tasks.length === 0) return null;
  const [first, ...rest] = tasks;
  return (
    <Link href={rest.length > 0 ? '/app/mis-partidos' : first.href} className="fila fila-urgente rounded-campo">
      <CircleAlert aria-hidden="true" size={24} className="flex-none" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {first.text}
        <span className="cifras block text-menor font-normal">{first.detail}{rest.length > 0 && ` · y\u00a0${rest.length}\u00a0más`}</span>
      </span>
      <ChevronRight aria-hidden="true" className="flex-none" />
    </Link>
  );
}
