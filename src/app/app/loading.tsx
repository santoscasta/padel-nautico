export default function Loading() {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-4" role="status">
      <span className="sr-only">Cargando…</span>
      <div className="silueta h-9 w-40" />
      <div className="flex gap-2 overflow-hidden">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="silueta h-19 w-14 flex-none" />)}</div>
      {[0, 1].map((i) => (
        <div key={i} className="tarjeta flex flex-col gap-3 p-4">
          <div className="flex justify-between"><div className="silueta h-8 w-20" /><div className="silueta h-8 w-24" /></div>
          <div className="silueta h-5 w-44" />
          <div className="silueta h-36" />
        </div>
      ))}
    </div>
  );
}
