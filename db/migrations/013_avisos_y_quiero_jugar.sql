-- Qué avisos no quiere cada uno fuera de la campana, y los días sueltos en los que alguien quiere jugar.

-- Temas apagados (src/lib/domain/notice-topic.ts). En la campana salen siempre.
alter table public.club_members add column quiet text[] not null default '{}';

-- «Quiero jugar»: un día concreto por franjas. Se borra al pasar el día y con la cuenta.
create table public.club_wishes (
  member_id uuid not null references public.club_members(id),
  day       date not null,
  band      text not null check (band in ('manana', 'tarde', 'noche')),
  -- Cuándo se le dijo que ya hay gente para ese día: se avisa una sola vez.
  told_at   timestamptz,
  primary key (member_id, day, band)
);
create index club_wishes_day_idx on public.club_wishes (day, band);

-- Como antes, pero lo de un tema apagado no suena, no va por correo ni quita de la cola otro aviso.
create or replace function public.club_notify(p_notices jsonb, p_force boolean) returns void
language plpgsql set search_path = ''
as $$
begin
  -- En el móvil, lo último sobre lo mismo sustituye a lo anterior que no haya sonado, también si se quedó a medias.
  update public.club_notices n set push_state = 'no'
  from jsonb_array_elements(p_notices) x
  join public.club_members q on q.id = (x ->> 'to')::uuid and not coalesce(x ->> 'topic' = any(q.quiet), false)
  where n.member_id = q.id and n.href = x ->> 'href' and n.push_state in ('pendiente', 'enviando')
    and x ->> 'push_text' is not null;

  insert into public.club_notices (member_id, kind, text, href, mail_state, push_text, push_state, push_at)
  select mb.id, x ->> 'kind', x ->> 'text', x ->> 'href',
         case when (x ->> 'mail')::boolean and mb.email is not null and (p_force or (mb.mail and not d.has and not d.hushed)) then 'pendiente' else 'no' end,
         x ->> 'push_text',
         case when d.has and not d.hushed and x ->> 'push_text' is not null then 'pendiente' else 'no' end,
         (x ->> 'push_at')::timestamptz
  from jsonb_array_elements(p_notices) x
  join public.club_members mb on mb.id = (x ->> 'to')::uuid and mb.status <> 'borrado'
  cross join lateral (select exists (select 1 from public.club_devices v where v.member_id = mb.id) as has,
    coalesce(x ->> 'topic' = any(mb.quiet), false) as hushed) d;
end;
$$;

create or replace function public.club_forget(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  perform public.club_forget_copies(p_id);
  delete from public.club_admin_log where member_id = p_id;
  delete from public.club_messages where member_id = p_id;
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
  delete from public.club_wishes where member_id = p_id;
  delete from public.club_companions where p_id in (member_id, other_id);
  delete from public.club_mutes where p_id in (member_id, other_id);
  delete from public.club_absences where p_id in (member_id, reported_by);
  update public.club_members set
    status = 'borrado', role = 'socio', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null, privacy_at = null, quiet = '{}'
  where id = p_id;
  delete from public.club_accounts where id = p_id;
end;
$$;

create or replace function public.club_purge(p_now timestamptz) returns setof uuid
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_admin_log where created_at < p_now - interval '365 days';
  delete from public.club_notices where created_at < p_now - interval '90 days';
  delete from public.club_availability where not is_on and updated_at < p_now - interval '90 days';
  delete from public.club_wishes where day < (p_now at time zone 'Europe/Madrid')::date;
  -- Un mes después del partido ya no hace falta saber quién invitó a quién.
  update public.club_matches set extra = extra || '{"invites":[],"known":[],"missed":[],"barred":[]}', version = version + 1
    where day < (p_now - interval '30 days')::date and (extra -> 'invites' <> '[]' or extra -> 'known' <> '[]' or extra -> 'barred' <> '[]');
  -- Los mensajes eran para jugar ese partido.
  delete from public.club_messages c using public.club_matches m
    where m.id = c.match_id and m.day < (p_now - interval '30 days')::date;
  delete from public.club_absences where match_start < p_now - interval '180 days';
  delete from public.club_sessions where expires_at < p_now;
  -- Quien entró con Google pero nunca llegó a pedir el alta.
  delete from public.club_accounts a where a.created_at < p_now - interval '90 days'
    and not exists (select 1 from public.club_members m where m.id = a.id)
    and not exists (select 1 from public.club_sessions s where s.account_id = a.id);
  return query select id from public.club_members
    where status = 'rechazado' and decided_at < p_now - interval '90 days';
end;
$$;
