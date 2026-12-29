-- Partidos mixtos: cada pareja, una mujer y un hombre. Si un partido es amistoso se guarda en `extra`.
alter table public.club_matches drop constraint club_matches_kind_check;
alter table public.club_matches add constraint club_matches_kind_check check (kind in ('todos','femenino','masculino','mixto'));

-- Niveles corregidos por un administrador.
create table public.club_level_adjustments (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.club_members(id),
  admin_id   uuid not null references public.club_members(id),
  before     numeric(8,4) not null,
  after      numeric(8,4) not null check (after between 800 and 2000),
  created_at timestamptz not null default now(),
  check (member_id <> admin_id)
);
create index club_level_adjustments_member_idx on public.club_level_adjustments (member_id, created_at desc);

create or replace function public.club_forget(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_notices where member_id = p_id or (kind = 'ausencias' and href like '%&socio=' || p_id);
  delete from public.club_level_changes where member_id = p_id;
  delete from public.club_level_adjustments where member_id = p_id;
  delete from public.club_photos where member_id = p_id;
  update public.club_matches m set version = version + 1, extra = m.extra || jsonb_build_object(
      'invites', (select coalesce(jsonb_agg(i), '[]') from jsonb_array_elements(m.extra -> 'invites') i
                  where p_id::text not in (i ->> 'by', i ->> 'memberId')),
      'waiting', (select coalesce(jsonb_agg(w), '[]') from jsonb_array_elements(m.extra -> 'waiting') w where w ->> 'memberId' <> p_id::text),
      'missed', (select coalesce(jsonb_agg(w), '[]') from jsonb_array_elements(m.extra -> 'missed') w where w ->> 'memberId' <> p_id::text),
      'known', (m.extra -> 'known') - p_id::text, 'barred', (m.extra -> 'barred') - p_id::text)
    where jsonb_path_exists(m.extra, '$.** ? (@ == $id)', jsonb_build_object('id', p_id::text));
  delete from public.club_devices where member_id = p_id;
  delete from public.club_availability where member_id = p_id;
  delete from public.club_companions where p_id in (member_id, other_id);
  delete from public.club_mutes where p_id in (member_id, other_id);
  delete from public.club_absences where p_id in (member_id, reported_by);
  update public.club_members set
    status = 'borrado', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null
  where id = p_id;
  delete from public.club_accounts where id = p_id;
end;
$$;
