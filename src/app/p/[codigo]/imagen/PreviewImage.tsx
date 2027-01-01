import type { CSSProperties } from 'react';
import type { Preview, PreviewSeat } from '@/lib/view/preview';

export const SIZE = { width: 1200, height: 630 } as const;

// La imagen se dibuja fuera del navegador: no puede leer las variables de tokens.css.
const COLOR = {
  cesped: '#1f6b2e', oro: '#f2c73c', cieloSuave: '#dceaf8', brote: '#e1f0df', cascoSuave: '#fce8e6',
  tinta: '#0f2f3d', tintaSuave: '#45606b', niebla: '#f3f6f3', blanco: '#ffffff',
} as const;
const TONE = { oro: COLOR.oro, cielo: COLOR.cieloSuave, cesped: COLOR.brote, brote: COLOR.brote, casco: COLOR.cascoSuave, niebla: COLOR.niebla } as const;
/** La única letra disponible es fina: se engorda con un borde del mismo color. */
const bold = (color: string, px = 2): CSSProperties => ({ color, WebkitTextStroke: `${px}px ${color}` });
const line = (style: CSSProperties) => <div style={{ position: 'absolute', background: COLOR.blanco, ...style }} />;

const FACE = 104;
/** Con una etiqueta más larga que «Completo», el día y la hora se encogen para caber al lado. */
const LONG_TAG = 10;

function Person() {
  return (
    <svg width="60" height="60" viewBox="0 0 24 24" fill={COLOR.tinta}>
      <circle cx="12" cy="7.5" r="4.5" />
      <path d="M3 21c0-4.6 4-7.5 9-7.5s9 2.9 9 7.5z" />
    </svg>
  );
}

function Spot({ seat: { state, text }, right }: { seat: PreviewSeat; right: boolean }) {
  const isTaken = state === 'ocupada';
  const isFree = state === 'libre';
  return (
    <div style={{ display: 'flex', flex: 1, alignItems: 'center', flexDirection: right ? 'row-reverse' : 'row', padding: '0 78px' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', width: FACE, height: FACE, borderRadius: FACE, fontSize: 76,
        background: isTaken ? COLOR.cieloSuave : isFree ? COLOR.oro : COLOR.cesped, border: `4px ${isTaken || isFree ? 'solid' : 'dashed'} ${COLOR.blanco}`,
      }}>
        {isTaken && <Person />}
        {isFree && (
          <svg width="56" height="56" viewBox="0 0 24 24" stroke={COLOR.tinta} strokeWidth="3.5" strokeLinecap="round"><path d="M12 4v16M4 12h16" /></svg>
        )}
      </div>
      {text && <div style={{ display: 'flex', margin: '0 22px', padding: '0 6px', fontSize: isTaken ? 56 : 44, background: COLOR.cesped, ...bold(COLOR.blanco) }}>{text}</div>}
    </div>
  );
}

function Court({ seats }: { seats: ReadonlyArray<PreviewSeat> }) {
  const service = 78 + FACE / 2;
  return (
    <div style={{ display: 'flex', position: 'relative', height: 344, borderRadius: 22, background: COLOR.cesped }}>
      <div style={{ position: 'absolute', top: 10, bottom: 10, left: 10, right: 10, border: `4px solid ${COLOR.blanco}`, borderRadius: 14 }} />
      {line({ top: 12, bottom: 12, left: service - 2, width: 4 })}
      {line({ top: 12, bottom: 12, right: service - 2, width: 4 })}
      {line({ top: 170, left: service, right: service, height: 4 })}
      {line({ top: 4, bottom: 4, left: 548, width: 8 })}
      {[0, 2].map((side) => (
        <div key={side} style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '14px 0' }}>
          {[0, 1].map((n) => <Spot key={n} seat={seats[side + n]} right={side === 2} />)}
        </div>
      ))}
    </div>
  );
}

/** El partido, como en su tarjeta de la app pero sin nombres. */
export function PreviewImage({ preview: p }: { preview: Preview }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '38px 48px 44px', background: COLOR.blanco }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', fontSize: p.tag.text.length > LONG_TAG ? 56 : 84, ...bold(COLOR.tinta, 3) }}>{p.day}, {p.time}</div>
        <div style={{ display: 'flex', padding: '12px 30px', borderRadius: 20, fontSize: 46, background: TONE[p.tag.tone], ...bold(COLOR.tinta) }}>{p.tag.text}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 40, ...bold(COLOR.tintaSuave, 1) }}>{p.details.join(' · ')}</div>
      <Court seats={p.seats} />
    </div>
  );
}
