'use client';
import type { MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

/** Vuelve a la pantalla anterior; si se entró directamente aquí, va a `href`. La app instalada no tiene botón «atrás». */
export function Back({ href, children = 'Volver' }: { href: string; children?: string }) {
  const router = useRouter();
  const back = (e: MouseEvent) => {
    if (window.history.length < 2 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    router.back();
  };
  return (
    <Link href={href} onClick={back} className="enlace inline-flex min-h-12 items-center gap-1 self-start">
      <ChevronLeft aria-hidden="true" size={20} />{children}
    </Link>
  );
}
