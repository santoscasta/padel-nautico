import Link from 'next/link';
import { Bell } from 'lucide-react';
import { Brand, River } from '@/components/brand/Brand';
import { PushSync } from '@/components/push/PushSync';
import { BottomNav, Count, TopNav } from '@/components/shell/Nav';
import { ToastProvider } from '@/components/ui/Toast';
import { freshDeps, pendingForAdmin } from '@/lib/queries';
import { requireActive } from '@/lib/session';

export default async function AppLayout({ children }: LayoutProps<'/app'>) {
  const { member, isAdmin } = await requireActive();
  const { store } = await freshDeps();
  const [unread, pending] = await Promise.all([store.countUnread(member.id), isAdmin ? pendingForAdmin(member.id) : null]);
  const admin = pending && { pending: pending.requests.length + pending.reviews.length + pending.competitions };

  return (
    <ToastProvider>
      <a href="#contenido" className="sr-only z-50 rounded-campo bg-blanco px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Saltar al contenido</a>
      <header className="sobre-cesped bg-cesped pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-16 max-w-[1200px] items-center gap-6 px-4 lg:min-h-20 lg:px-8">
          <Link href="/app" aria-label="Pádel Náutico, ver partidos"><Brand /></Link>
          <TopNav admin={admin} />
          <Link href="/app/avisos" className="relative ml-auto grid size-12 place-items-center rounded-campo text-blanco hover:bg-cesped-hondo lg:ml-0">
            <Bell aria-hidden="true" size={26} />
            <span className="sr-only">Avisos</span>
            {unread > 0 && <span className="absolute right-0 top-0"><Count n={unread} label="sin leer" /></span>}
          </Link>
        </div>
      </header>
      <River />
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-[1200px] px-4 pb-32 pt-6 outline-none lg:px-8 lg:pb-16 lg:pt-10">{children}</main>
      <BottomNav />
      <PushSync memberId={member.id} />
    </ToastProvider>
  );
}
