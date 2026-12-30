'use client';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export type Option<T extends string> = Readonly<{ value: T; label: ReactNode; hint?: string; disabled?: boolean }>;
type Props<T extends string> = {
  name: string;
  legend: string;
  options: ReadonlyArray<Option<T>>;
  value: T | null;
  onChange: (value: T) => void;
  hideLegend?: boolean;
  /** Botones cortos en rejilla, sin círculo. */
  columns?: 2 | 3 | 4;
  error?: string | null;
};

/** Con el texto ampliado caben menos por fila, en vez de salirse. */
const GRID = {
  2: 'grid-cols-[repeat(auto-fill,minmax(max(7rem,calc(50%-4px)),1fr))]',
  3: 'grid-cols-[repeat(auto-fill,minmax(max(6.25rem,calc(33.33%-6px)),1fr))]',
  4: 'grid-cols-[repeat(auto-fill,minmax(max(4rem,calc(25%-6px)),1fr))]',
} as const;

export function Choice<T extends string>({ name, legend, options, value, onChange, hideLegend, columns, error }: Props<T>) {
  const errorId = `${name}-error`;
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="min-w-0">
      <legend className={hideLegend ? 'sr-only' : 'leyenda'}>{legend}</legend>
      <div className={cn('grid gap-2', columns && GRID[columns])}>
        {options.map((o) => (
          <label key={o.value} className={cn('opcion', columns && 'opcion-corta')}>
            <input
              type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled}
              onChange={() => onChange(o.value)}
            />
            <span className="min-w-0">
              <span className={cn('block font-semibold', columns && 'text-center')}>{o.label}</span>
              {o.hint && <span className={cn('block text-menor text-tinta-suave', columns && 'text-center')}>{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p id={errorId} role="alert" className="mt-2 font-semibold text-casco">{error}</p>}
    </fieldset>
  );
}
