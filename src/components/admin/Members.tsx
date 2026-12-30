/** Lee lo que enseñan Socios y Equipo. Quien llama comprueba antes el permiso. */
import { z } from 'zod';
import { activeStaff, type Deps } from '@/lib/service/deps';
import type { Member } from '@/lib/store/types';
import { absencesFor } from '@/lib/view/absences';
import { memberView } from '@/lib/view/admin-members';
import { MemberSearch, Team } from './MemberSearch';

const Id = z.uuid();

/** La persona de la dirección, aunque la lista ya no la incluya: por ejemplo, tras quitarle el cargo. */
async function pickedIn({ store }: Deps, listed: ReadonlyArray<Member>, asked: unknown): Promise<Member | null> {
  const id = Id.safeParse(asked);
  if (!id.success) return null;
  const member = listed.find((m) => m.id === id.data) ?? await store.getMember(id.data);
  return member?.status === 'borrado' ? null : member;
}

type MembersProps = { deps: Deps; me: string; text: string; onlyAbsent: boolean; canName: boolean; asked: unknown };

export async function Members({ deps, me, text, onlyAbsent, canName, asked }: MembersProps) {
  const { store } = deps;
  const absences = await absencesFor(store, me, deps.now());
  const found = onlyAbsent ? await store.getMembers([...absences.keys()]) : await store.searchMembers(text);
  const missed = (id: string) => absences.get(id)?.length ?? 0;
  const listed = onlyAbsent
    ? found.toSorted((a, b) => missed(b.id) - missed(a.id) || (a.lastName ?? '').localeCompare(b.lastName ?? '', 'es')) : found;
  const picked = await pickedIn(deps, listed, asked);
  const view = memberView(deps, absences);
  return <MemberSearch text={text} meId={me} onlyAbsent={onlyAbsent} canName={canName} members={listed.map(view)} picked={picked && view(picked)} />;
}

export async function TeamSection({ deps, me, asked }: { deps: Deps; me: string; asked: unknown }) {
  const [team, absences] = await Promise.all([activeStaff(deps), absencesFor(deps.store, me, deps.now())]);
  const picked = await pickedIn(deps, team, asked);
  const view = memberView(deps, absences);
  return <Team meId={me} members={team.map(view)} picked={picked && view(picked)} />;
}
