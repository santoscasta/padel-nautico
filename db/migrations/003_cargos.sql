-- Cargos que nombra el superadministrador desde la app. Él mismo no se guarda aquí: sale de ADMIN_EMAILS.
alter table public.club_members
  add column role text not null default 'socio' check (role in ('socio','gestor','admin'));
create index club_members_role_idx on public.club_members (role) where role <> 'socio';

-- La ficha lleva el correo de la última entrada con Google (desde ahora se actualiza al entrar).
update public.club_members m set email = a.email
from public.club_accounts a
where a.id = m.id and m.status <> 'borrado' and a.email is not null and m.email is distinct from a.email;

-- Igual que en 001, y además quita el cargo.
create or replace function public.club_forget(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_notices where member_id = p_id;
  delete from public.club_level_changes where member_id = p_id;
  delete from public.club_photos where member_id = p_id;
  update public.club_members set
    status = 'borrado', role = 'socio', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null
  where id = p_id;
  delete from public.club_accounts where id = p_id;
end;
$$;
