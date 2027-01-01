-- Colas que no se atascan, copias sin datos de cuentas borradas, fecha en que se aceptó la privacidad e historial de administración.

-- ── Colas de avisos ──
-- Correo: cuándo se puede coger. Al cogerlo se aplaza; si el servidor se reinicia a medias, vuelve a salir pasado ese tiempo.
alter table public.club_notices add column mail_at timestamptz not null default now();
drop index public.club_notices_mail_idx;
create index club_notices_mail_idx on public.club_notices (mail_at) where mail_state in ('pendiente', 'enviando');
drop index public.club_notices_push_idx;
create index club_notices_push_idx on public.club_notices (push_at) where push_state in ('pendiente', 'enviando');

-- El proveedor reconoce el identificador de cada correo durante un día, así que recuperar uno no lo manda dos veces.
create or replace function public.club_claim_mail(p_limit int)
returns table (id uuid, email text, body text, href text)
language sql set search_path = ''
as $$
  with picked as (
    select n.id from public.club_notices n
    where n.mail_state in ('pendiente', 'enviando') and n.mail_at <= now() and n.created_at > now() - interval '1 day'
    order by n.mail_at, n.created_at limit p_limit for update skip locked
  ), claimed as (
    update public.club_notices n set mail_state = 'enviando', mail_at = now() + interval '15 minutes'
    from picked where n.id = picked.id
    returning n.id, n.member_id, n.text, n.href
  )
  select c.id, m.email, c.text, c.href from claimed c
  join public.club_members m on m.id = c.member_id where m.email is not null;
$$;

create or replace function public.club_claim_push(p_now timestamptz, p_limit int)
returns table (id uuid, body text, tag text, devices jsonb)
language sql set search_path = ''
as $$
  with picked as (
    select n.id from public.club_notices n
    where n.push_state in ('pendiente', 'enviando') and n.push_at <= p_now and n.push_at > p_now - interval '12 hours'
      and n.created_at > p_now - interval '24 hours'
    order by n.push_at limit p_limit for update skip locked
  ), claimed as (
    update public.club_notices n set push_state = 'enviando', push_at = p_now + interval '10 minutes'
    from picked where n.id = picked.id
    returning n.id, n.member_id, n.push_text, n.href
  )
  select c.id, c.push_text, c.href,
    (select coalesce(jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)), '[]')
     from public.club_devices d where d.member_id = c.member_id)
  from claimed c;
$$;

create or replace function public.club_notify(p_notices jsonb, p_force boolean) returns void
language plpgsql set search_path = ''
as $$
begin
  -- En el móvil, lo último sobre lo mismo sustituye a lo anterior que no haya sonado, también si se quedó a medias.
  update public.club_notices n set push_state = 'no'
  from jsonb_array_elements(p_notices) x
  where n.member_id = (x ->> 'to')::uuid and n.href = x ->> 'href' and n.push_state in ('pendiente', 'enviando')
    and x ->> 'push_text' is not null;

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

-- Igual que antes, pero también retira las ofertas que se quedaron a medio enviar.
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
    where push_state in ('pendiente', 'enviando') and href = '/app/partidos/' || r.id and kind in ('avisame', 'invitacion', 'turno', 'plaza_libre');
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

-- ── Privacidad ──
-- Cuándo aceptó la política y dijo ser mayor de edad. En las altas anteriores no consta y no se inventa.
alter table public.club_members add column privacy_at timestamptz;

-- ── Historial de administración ──
create table public.club_admin_log (
  id         bigint generated always as identity primary key,
  admin_id   uuid not null references public.club_members(id),
  action     text not null,
  -- Sobre quién. Null si es sobre un partido, una competición o las horas.
  member_id  uuid references public.club_members(id),
  detail     text,
  created_at timestamptz not null default now()
);
create index club_admin_log_member_idx on public.club_admin_log (member_id);

-- ── Copias ──
-- Borra a una persona de las copias de seguridad que viven en esta base (las crea scripts/backup.mjs).
create function public.club_forget_copies(p_id uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  v_copy text;
  c      record;
begin
  for v_copy in select nspname from pg_catalog.pg_namespace where nspname ~ '^respaldo_\d{13}$' loop
    -- Como en la base viva, se conserva quién jugó cada partido, pero ya sin nombre.
    for c in
      select table_name, column_name from information_schema.columns
      where table_schema = v_copy and table_name <> 'club_match_players'
        and (column_name in ('member_id', 'other_id', 'reported_by', 'account_id') or (table_name = 'club_accounts' and column_name = 'id'))
    loop
      execute format('delete from %I.%I where %I = $1', v_copy, c.table_name, c.column_name) using p_id;
    end loop;
    execute format('delete from %I.club_notices where kind = ''ausencias'' and href like ''%%&socio='' || $1', v_copy) using p_id;
    -- «search» repite el nombre: en la copia es una columna normal y no se recalcula sola.
    execute format('update %I.club_members set status = ''borrado'', first_name = null, last_name = null, member_number = null,
      gender = ''nd'', email = null, elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null, search = ''''
      where id = $1', v_copy) using p_id;
  end loop;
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
  delete from public.club_companions where p_id in (member_id, other_id);
  delete from public.club_mutes where p_id in (member_id, other_id);
  delete from public.club_absences where p_id in (member_id, reported_by);
  update public.club_members set
    status = 'borrado', role = 'socio', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null, privacy_at = null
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
