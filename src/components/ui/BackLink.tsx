import type { MouseEventHandler } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

type Props = { href: string; children: string; onClick?: MouseEventHandler };

/** En el móvil ocupa el sitio de la marca en la cabecera fija (`.volver`); en escritorio es un enlace sobre el título. */
export const BackLink = ({ href, children, onClick }: Props) => (
  <Link href={href} onClick={onClick} className="volver enlace inline-flex items-center gap-1 self-start">
    <ChevronLeft aria-hidden="true" size={20} className="flex-none" /><span className="truncate">{children}</span>
  </Link>
);
