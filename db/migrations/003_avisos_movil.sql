-- Avisos en el móvil: a qué dispositivos se envían y qué falta por enviar.
create table public.club_devices (
  endpoint   text primary key check (char_length(endpoint) <= 1000),
  member_id  uuid not null references public.club_members(id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  -- Al cerrar la sesión, o al caducar, ese móvil deja de recibir avisos.
  session_hash bytea references public.club_sessions(token_hash) on delete cascade,
  created_at timestamptz not null default now()
);
create index club_devices_member_idx on public.club_devices (member_id, created_at desc);
create index club_devices_session_idx on public.club_devices (session_hash);

alter table public.club_notices
  -- Texto para la pantalla bloqueada: sin nombres, motivos ni tanteos.
  add column push_text text,
  add column push_state text not null default 'no' check (push_state in ('no','pendiente','enviando','enviado','fallido')),
  -- No antes de esta hora: así se respetan las horas de silencio.
  add column push_at timestamptz;
create index club_notices_push_idx on public.club_notices (push_at) where push_state = 'pendiente';

-- Reserva avisos por enviar, con sus dispositivos, sin que dos procesos cojan el mismo.
create function public.club_claim_push(p_now timestamptz, p_limit int)
returns table (id uuid, body text, tag text, devices jsonb)
language sql set search_path = ''
as $$
  with picked as (
    select n.id from public.club_notices n
    where n.push_state = 'pendiente' and n.push_at <= p_now and n.push_at > p_now - interval '12 hours'
      and n.created_at > p_now - interval '24 hours'
    order by n.push_at limit p_limit for update skip locked
  ), claimed as (
    update public.club_notices n set push_state = 'enviando' from picked where n.id = picked.id
    returning n.id, n.member_id, n.push_text, n.href
  )
  select c.id, c.push_text, c.href,
    (select coalesce(jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)), '[]')
     from public.club_devices d where d.member_id = c.member_id)
  from claimed c;
$$;

-- Único sitio donde se crea un aviso. El correo es el respaldo de quien no tiene avisos en ningún dispositivo.
create function public.club_notify(p_notices jsonb, p_force boolean) returns void
language plpgsql set search_path = ''
as $$
begin
  -- En el móvil, lo último sobre lo mismo sustituye a lo anterior que aún no haya sonado.
  update public.club_notices n set push_state = 'no'
  from jsonb_array_elements(p_notices) x
  where n.member_id = (x ->> 'to')::uuid and n.href = x ->> 'href' and n.push_state = 'pendiente' and x ->> 'push_text' is not null;

  insert into public.club_notices (member_id, kind, text, href, mail_state, push_text, push_state, push_at)
  select mb.id, x ->> 'kind', x ->> 'text', x ->> 'href',
         case when (x ->> 'mail')::boolean and mb.email is not null and (p_force or (mb.mail and not d.has)) then 'pendiente' else 'no' end,
         x ->> 'push_text',
         case when d.has and x ->> 'push_text' is not null then 'pendiente' else 'no' end,
         (x ->> 'push_at')::timestamptz
  from jsonb_array_elements(p_notices) x
  join public.club_members mb on mb.id = (x ->> 'to')::uuid and mb.status <> 'borrado'
  cross join lateral (select exists (select 1 from public.club_devices v where v.member_id = mb.id) as has) d;
end;
$$;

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
      ticked_at = r.ticked_at, next_at = r.next_at, version = expected + 1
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

  perform public.club_notify(p -> 'notices', false);

  return 'ok';
exception
  when sqlstate 'P0409' then return 'conflicto';
  when unique_violation then
    get stacked diagnostics constraint_hit = constraint_name;
    if constraint_hit = 'club_one_per_day' then return 'dia_ocupado'; end if;
    if constraint_hit = 'club_court_once' then return 'pista_ocupada'; end if;
    return 'conflicto';
end;
$$;
