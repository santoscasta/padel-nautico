/** El Resumen del club: KPIs y bloques de Socios, Nivel y Actividad. Quien llama comprueba el permiso `socios`. */
import type { Deps } from '@/lib/service/deps';
import { summarize, type Bar, type Kpi } from '@/lib/view/summary';

const EMPTY = 'Aún no hay datos.';

function KpiCard({ label, value }: Kpi) {
  return (
    <div className="tarjeta flex flex-col gap-1 p-4">
      <dt className="text-etiqueta text-tinta-suave">{label}</dt>
      <dd className="cifras text-dato text-tinta">{value}</dd>
    </div>
  );
}

function BarRow({ bar }: { bar: Bar }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
      <span className="text-etiqueta text-tinta-suave">{bar.label}</span>
      <span className="cifras text-tinta">{bar.count}</span>
      <div className="col-span-2 mt-1 h-2 overflow-hidden rounded-full bg-brote">
        <div className="h-full rounded-full bg-verde-club" style={{ width: `${Math.round(bar.fraction * 100)}%` }} />
      </div>
    </div>
  );
}

function Bars({ title, bars }: { title: string; bars: ReadonlyArray<Bar> }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-etiqueta font-semibold text-tinta">{title}</h4>
      <div className="flex flex-col gap-3">{bars.map((b) => <BarRow key={b.label} bar={b} />)}</div>
    </div>
  );
}

function Rate({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-etiqueta text-tinta-suave">{label}</dt>
      <dd className="cifras text-tinta">{value}</dd>
    </div>
  );
}

function Block({ title, empty, children }: { title: string; empty?: boolean; children: React.ReactNode }) {
  return (
    <section className="tarjeta flex flex-col gap-4 p-5" aria-label={title}>
      <h3 className="text-seccion">{title}</h3>
      {empty ? <p className="text-tinta-suave">{EMPTY}</p> : children}
    </section>
  );
}

export async function Summary({ deps }: { deps: Deps }) {
  const v = summarize(await deps.store.clubStats(deps.now()));
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {v.kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Block title="Socios" empty={!v.socios.hasData}>
          <Bars title="Por estado" bars={v.socios.estado} />
          <Bars title="Por sexo" bars={v.socios.sexo} />
          <dl className="flex flex-col gap-2">
            <Rate label="Con foto" value={v.socios.conFoto} />
            <Rate label="Aceptan correos" value={v.socios.correos} />
          </dl>
        </Block>

        <Block title="Nivel" empty={!v.nivel.hasData}>
          <dl>
            <Rate label="Nivel medio" value={v.nivel.medio} />
          </dl>
          <Bars title="Reparto por nivel" bars={v.nivel.bandas} />
          <dl className="flex flex-col gap-1">
            <Rate label="Con nivel medido" value={v.nivel.medido} />
          </dl>
          <p className="text-menor text-tinta-suave">El resto tiene nivel provisional del cuestionario.</p>
        </Block>
      </div>

      <Block title="Actividad" empty={!v.actividad.hasData}>
        <dl className="flex flex-wrap gap-x-10 gap-y-2">
          <Rate label="Últimos 30 días" value={String(v.actividad.d30)} />
          <Rate label="Últimos 90 días" value={String(v.actividad.d90)} />
        </dl>
        <div className="grid gap-5 lg:grid-cols-3">
          <Bars title="Por modalidad" bars={v.actividad.modalidad} />
          <Bars title="Amistosos y competitivos" bars={v.actividad.amistoso} />
          <Bars title="Cómo acabó la pista" bars={v.actividad.pista} />
        </div>
      </Block>
    </div>
  );
}
