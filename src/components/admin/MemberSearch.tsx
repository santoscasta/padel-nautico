/** Administración → Socios y Equipo. */
import Link from 'next/link';
import Form from 'next/form';
import { Empty } from '@/components/ui/Notice';
import { SwitchLink } from '@/components/ui/SwitchLink';
import { listHref } from '@/lib/view/admin-members';
import { MemberList, type ListProps } from './MemberList';

const SEARCH_LIMIT = 50;

/** Quién ayuda a llevar la app. Solo lo ve el superadministrador. */
export function Team(props: Omit<ListProps, 'canName'>) {
  return (
    <>
      <p>Personas que ayudan a llevar Pádel Náutico. Solo un superadministrador puede dar y quitar cargos.</p>
      <MemberList {...props} canName place={{ section: 'equipo', text: '', onlyAbsent: false }} />
      <Link href={listHref({ section: 'socios', text: '', onlyAbsent: false })} className="boton boton-principal self-start">Buscar a otra persona</Link>
    </>
  );
}

export function MemberSearch({ text, onlyAbsent, ...list }: ListProps & { text: string; onlyAbsent: boolean }) {
  return (
    <>
      <Form action="/app/admin" className="flex flex-wrap items-end gap-3" role="search">
        <input type="hidden" name="seccion" value="socios" />
        <div className="min-w-0 flex-[1_1_12rem]">
          <label htmlFor="q" className="mb-1 block font-semibold">Nombre o número de socio</label>
          <input id="q" name="q" type="search" defaultValue={text} maxLength={60} className="campo" />
        </div>
        <button className="boton boton-principal">Buscar</button>
      </Form>
      <SwitchLink href={listHref({ section: 'socios', text: '', onlyAbsent: !onlyAbsent })} on={onlyAbsent}>Con ausencias</SwitchLink>
      {list.members.length === 0 && <Empty>{onlyAbsent ? 'Nadie tiene ausencias marcadas.' : 'No encontramos a nadie con esos datos.'}</Empty>}
      <MemberList {...list} place={{ section: 'socios', text, onlyAbsent }} />
      {list.members.length === SEARCH_LIMIT && <p>Hay más. Busca por nombre o número para encontrarlos.</p>}
    </>
  );
}
