-- Plazas: espera, turnos, invitaciones y a quién ya se avisó. Va con el partido para guardarse todo a la vez.
alter table public.club_matches
  add column extra jsonb not null default
    '{"waiting":[],"missed":[],"invites":[],"barred":[],"known":[],"announceAt":null,"fixture":null}',
  add column repeat_of uuid references public.club_matches(id) on delete set null;

-- Una sola repetición viva por partido.
create unique index club_repeat_once on public.club_matches (repeat_of) where repeat_of is not null and status <> 'cancelado';
create index club_matches_waiting_idx on public.club_matches using gin ((extra -> 'waiting') jsonb_path_ops) where status = 'programado';
create index club_matches_invites_idx on public.club_matches using gin ((extra -> 'invites') jsonb_path_ops);

create table public.club_availability (
  member_id uuid primary key references public.club_members(id) on delete cascade,
  is_on     boolean not null,
  slots     text[] not null check (cardinality(slots) <= 21),
  updated_at timestamptz not null default now()
);
create index club_availability_slots_idx on public.club_availability using gin (slots) where is_on;

create table public.club_companions (
  member_id  uuid not null references public.club_members(id) on delete cascade,
  other_id   uuid not null references public.club_members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, other_id),
  check (member_id <> other_id)
);
create index club_companions_other_idx on public.club_companions (other_id);

-- `member_id` no quiere invitaciones de `other_id`.
create table public.club_mutes (
  member_id uuid not null references public.club_members(id) on delete cascade,
  other_id  uuid not null references public.club_members(id) on delete cascade,
  primary key (member_id, other_id)
);
create index club_mutes_other_idx on public.club_mutes (other_id);

-- Solo la leen los administradores.
create table public.club_absences (
  match_id    uuid not null references public.club_matches(id) on delete cascade,
  member_id   uuid not null references public.club_members(id) on delete cascade,
  reported_by uuid not null references public.club_members(id) on delete cascade,
  match_start timestamptz not null,
  dismissed   boolean not null default false,
  primary key (match_id, member_id, reported_by),
  check (member_id <> reported_by)
);
create index club_absences_member_idx on public.club_absences (member_id, match_start);
create index club_absences_by_idx on public.club_absences (reported_by);
create index club_absences_start_idx on public.club_absences (match_start);

create or replace function public.club_commit(p jsonb) returns text
language plpgsql set search_path = ''
as $$
declare
  r              public.club_matches := jsonb_populate_record(null::public.club_matches, p -> 'match');
  expected       int := (p ->> 'expected')::int;
  c              jsonb;
  constraint_hit text;
begin
  if expected is null then
    insert into public.club_matches select r.*;
  else
    update public.club_matches m set
      time = r.time, visibility = r.visibility, range_min = r.range_min, range_max = r.range_max, kind = r.kind,
      organizer_id = r.organizer_id, booker_id = r.booker_id, court_state = r.court_state,
      court_number = r.court_number, court_holder_id = r.court_holder_id, status = r.status,
      proposal = r.proposal, counter = r.counter, final = r.final, review_at = r.review_at, reason = r.reason,
      ticked_at = r.ticked_at, extra = r.extra, next_at = r.next_at, version = expected + 1
    where m.id = r.id and m.version = expected;
    if not found then return 'conflicto'; end if;
    delete from public.club_match_players where match_id = r.id;
  end if;

  insert into public.club_match_players (match_id, member_id, seat, joined_at, day, active)
  select r.id, (x ->> 'member_id')::uuid, (x ->> 'seat')::int, (x ->> 'joined_at')::timestamptz,
         r.day, r.status <> 'cancelado'
  from jsonb_array_elements(p -> 'players') x;

  for c in select * from jsonb_array_elements(p -> 'levels') loop
    update public.club_members set
      elo = (c ->> 'after')::numeric,
      rated = rated + (case when c ->> 'outcome' = 'empata' then 0 else 1 end),
      won = won + (case when c ->> 'outcome' = 'gana' then 1 else 0 end),
      played = played + 1
    where id = (c ->> 'member_id')::uuid and elo = (c ->> 'before')::numeric;
    if not found then raise exception 'nivel cambiado' using errcode = 'P0409'; end if;
    insert into public.club_level_changes (match_id, member_id, before, after, outcome)
    values (r.id, (c ->> 'member_id')::uuid, (c ->> 'before')::numeric, (c ->> 'after')::numeric, c ->> 'outcome');
  end loop;

  -- Lo que aún no ha sonado y ya no es cierto, no suena.
  if r.status <> 'programado' or jsonb_array_length(p -> 'players') >= 4 then
    update public.club_notices set push_state = 'no'
    where push_state = 'pendiente' and href = '/app/partidos/' || r.id and kind in ('avisame', 'invitacion', 'turno', 'plaza_libre');
  end if;
  perform public.club_notify(p -> 'notices', false);

  return 'ok';
exception
  when sqlstate 'P0409' then return 'conflicto';
  when unique_violation then
    get stacked diagnostics constraint_hit = constraint_name;
    if constraint_hit = 'club_one_per_day' then return 'dia_ocupado'; end if;
    if constraint_hit = 'club_repeat_once' then return 'ya_repetido'; end if;
    if constraint_hit = 'club_court_once' then return 'pista_ocupada'; end if;
    return 'conflicto';
end;
$$;

create or replace function public.club_forget(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_notices where member_id = p_id or (kind = 'ausencias' and href like '%&socio=' || p_id);
  delete from public.club_level_changes where member_id = p_id;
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

create or replace function public.club_purge(p_now timestamptz) returns setof uuid
language plpgsql set search_path = ''
as $$
begin
  delete from public.club_notices where created_at < p_now - interval '90 days';
  delete from public.club_availability where not is_on and updated_at < p_now - interval '90 days';
  -- Un mes después del partido ya no hace falta saber quién invitó a quién.
  update public.club_matches set extra = extra || '{"invites":[],"known":[],"missed":[],"barred":[]}', version = version + 1
    where day < (p_now - interval '30 days')::date and (extra -> 'invites' <> '[]' or extra -> 'known' <> '[]' or extra -> 'barred' <> '[]');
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
