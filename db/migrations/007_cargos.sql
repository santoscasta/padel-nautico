-- Cargos que nombra el superadministrador desde la app. Él mismo no se guarda aquí: sale de ADMIN_EMAILS.
alter table public.club_members
  add column role text not null default 'socio' check (role in ('socio','gestor','admin'));
create index club_members_role_idx on public.club_members (role) where role <> 'socio';

-- La ficha lleva el correo de la última entrada con Google (desde ahora se actualiza al entrar).
update public.club_members m set email = a.email
from public.club_accounts a
where a.id = m.id and m.status <> 'borrado' and a.email is not null and m.email is distinct from a.email;

-- Igual que en 006, y además quita el cargo.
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
    status = 'borrado', role = 'socio', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null
  where id = p_id;
  delete from public.club_accounts where id = p_id;
end;
$$;
