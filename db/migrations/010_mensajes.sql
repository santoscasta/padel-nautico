-- Mensajes entre los jugadores de un partido. Se borran con la cuenta y 30 días después del partido.
create table public.club_messages (
  id         bigint generated always as identity primary key,
  match_id   uuid not null references public.club_matches(id) on delete cascade,
  member_id  uuid not null references public.club_members(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index club_messages_match_idx on public.club_messages (match_id, id desc);
create index club_messages_member_idx on public.club_messages (member_id);
-- Quién tiene mensajes sin leer en un partido.
create index club_notices_chat_idx on public.club_notices (href) where kind = 'chat' and read_at is null;

create or replace function public.club_forget(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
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

create or replace function public.club_purge(p_now timestamptz) returns setof uuid
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_notices where created_at < p_now - interval '90 days';
  delete from public.club_availability where not is_on and updated_at < p_now - interval '90 days';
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
