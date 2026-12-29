export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="rounded-[7px]">
      <rect width="64" height="64" fill="#1F6B2E" />
      <g transform="rotate(24 32 32)">
        <path d="M32 3C22 3 16.5 10 16.5 19.5C16.5 28 21 33 26 37L29 41V57H35V41L38 37C43 33 47.5 28 47.5 19.5C47.5 10 42 3 32 3Z" fill="#FFFFFF" />
        <g fill="#1F6B2E"><circle cx="26.5" cy="14" r="3.2" /><circle cx="37.5" cy="14" r="3.2" /><circle cx="26.5" cy="24.5" r="3.2" /></g>
        <circle cx="37.5" cy="24.5" r="3.2" fill="#F2C73C" stroke="#1F6B2E" strokeWidth="1.6" />
      </g>
      <path d="M0 64V54L8 48L16 54L24 48L32 54L40 48L48 54L56 48L64 54V64Z" fill="#78A8DC" />
    </svg>
  );
}

export function Brand({ size = 36, tagline = false }: { size?: number; tagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-blanco">
      <Mark size={size} />
      <span className="flex flex-col">
        <span className="font-jost text-hora font-semibold leading-none">Pádel Náutico</span>
        {tagline && <span className="mt-1 text-etiqueta">Pádel entre socios</span>}
      </span>
    </span>
  );
}

export const River = () => <div className="rio" aria-hidden="true" />;
