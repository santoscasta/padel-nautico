import Link from 'next/link';

type Option = Readonly<{ href: string; text: string; count: number; on: boolean }>;

/** Filtro de opciones que se excluyen; el estado vive en la dirección. */
export const Segments = ({ label, options }: { label: string; options: ReadonlyArray<Option> }) => (
  <nav aria-label={label} className="segmentos">
    {options.map((o) => (
      <Link key={o.href} href={o.href} scroll={false} aria-current={o.on ? 'true' : undefined} className="segmento">
        {o.text}&nbsp;<span className="cifras">({o.count})</span>
      </Link>
    ))}
  </nav>
);
