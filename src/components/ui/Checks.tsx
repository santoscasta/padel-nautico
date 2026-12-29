'use client';
export type Check = Readonly<{ value: string; label: string; hint?: string }>;
type Props = {
  name: string; legend: string; hideLegend?: boolean; options: ReadonlyArray<Check>;
  value: ReadonlyArray<string>; onChange: (value: ReadonlyArray<string>) => void;
};

/** Lista para marcar varias opciones. */
export function Checks({ name, legend, hideLegend, options, value, onChange }: Props) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? 'sr-only' : 'mb-2 font-jost text-seccion font-semibold'}>{legend}</legend>
      <div className="grid gap-2">
        {options.map((o) => (
          <label key={o.value} className="opcion">
            <input type="checkbox" name={name} value={o.value} checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
            <span className="min-w-0">
              <span className="block font-semibold">{o.label}</span>
              {o.hint && <span className="block text-menor text-tinta-suave">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
