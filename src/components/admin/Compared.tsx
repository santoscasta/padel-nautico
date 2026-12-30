import type { RequestView, SharedPerson } from '@/lib/view/admin-requests';

type Row = Pick<SharedPerson, 'name' | 'email' | 'date' | 'state'>;

const Person = ({ person: p }: { person: Row }) => (
  <li className="border-t border-linea py-3 first:border-t-0">
    <p className="text-menor font-semibold">{p.state}</p>
    <p className="break-words font-semibold">{p.name}</p>
    <p className="break-all text-menor text-tinta-suave">{p.email || 'Sin correo'}</p>
    <p className="text-menor text-tinta-suave">Solicitud del {p.date}</p>
  </li>
);

/** Las personas con el mismo número, y qué le pasa a cada una si se aprueba la solicitud. */
export function Compared({ request: r }: { request: RequestView }) {
  return (
    <>
      <p tabIndex={-1} data-foco className="outline-none">Estas personas han dado el número <strong className="cifras">{r.number}</strong>. Compáralas antes de decidir.</p>
      <ul className="rounded-campo border border-linea px-4">
        <Person person={{ ...r, state: 'La solicitud que vas a aprobar' }} />
        {r.sharing.map((p) => <Person key={p.id} person={p} />)}
      </ul>
      <div>
        <h3 className="mb-1 font-semibold">Si la apruebas</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li><strong>{r.name}</strong> podrá entrar y jugar, y le llegará un aviso.</li>
          {r.sharing.map((p) => <li key={p.id}><strong>{p.name}</strong> no cambia: {p.stays}, con el mismo número.</li>)}
        </ul>
      </div>
      <p className="text-menor text-tinta-suave">Si el número no es el suyo, vuelve y recházala con un motivo: podrá corregirlo y enviarla otra vez.</p>
    </>
  );
}
