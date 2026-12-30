/** Pista vacía con una plaza esperando: acompaña a los días sin partidos. */
export const CourtSketch = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 200 100" className={className} aria-hidden="true">
    <rect width="200" height="100" rx="8" fill="#1F6B2E" />
    <g fill="none" stroke="#FFFFFF" strokeWidth="2">
      <rect x="6" y="6" width="188" height="88" rx="3" />
      <path d="M63 6V94M137 6V94M63 50H137" opacity="0.85" />
    </g>
    <path d="M100 2V98" stroke="#FFFFFF" strokeWidth="3" />
    <g fill="#1F6B2E" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="5 4">
      <circle cx="35" cy="72" r="14" /><circle cx="165" cy="28" r="14" /><circle cx="165" cy="72" r="14" />
    </g>
    <circle cx="35" cy="28" r="16" fill="#F2C73C" />
    <path d="M35 20V36M27 28H43" stroke="#0F2F3D" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
