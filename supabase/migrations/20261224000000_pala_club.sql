-- Pala: partidos de pádel entre socios. Tablas nuevas; las de torneos se conservan intactas.
-- Ninguna tabla club_* es accesible con las claves del navegador: solo escribe y lee el servidor.

create table public.club_members (
  id            uuid primary key,
  status        text not null default 'pendiente'
                check (status in ('pendiente','aprobado','rechazado','suspendido','borrado')),
  first_name    text check (char_length(first_name) between 2 and 40),
  last_name     text check (char_length(last_name) between 2 and 60),
  member_number text check (member_number ~ '^[A-Z0-9-]{1,12}$'),
  gender        text not null default 'nd' check (gender in ('mujer','hombre','nd')),
  email         text,
  elo           numeric(8,4) check (elo between 800 and 2000),
  rated         int not null default 0 check (rated >= 0),
  played        int not null default 0 check (played >= 0),
  won           int not null default 0 check (won >= 0),
  mail          boolean not null default true,
  photo         text,
  reason        text,
  requested_at  timestamptz not null default now(),
  decided_at    timestamptz,
  -- Para buscar sin fijarse en tildes ni mayúsculas (igual que `plain` en src/lib/store/search.ts).
  search        text generated always as (translate(
    lower(coalesce(first_name, '') || ' ' || coalesce(last_name, '') || ' ' || coalesce(member_number, '')),
    'áéíóúüñàèìòùïç', 'aeiouunaeiouic')) stored
);
create index club_members_status_idx on public.club_members (status, requested_at);
create index club_members_number_idx on public.club_members (member_number);
create index club_members_email_idx on public.club_members (lower(email));

create table public.club_matches (
  id              uuid primary key,
  code            text not null unique check (char_length(code) = 16),
  day             date not null,
  time            text not null check (time ~ '^\d{2}:\d{2}$'),
  visibility      text not null check (visibility in ('abierto','privado')),
  range_min       int not null check (range_min between 10 and 70),
  range_max       int not null check (range_max between range_min and 70),
  kind            text not null check (kind in ('todos','femenino','masculino')),
  organizer_id    uuid not null references public.club_members(id),
  booker_id       uuid not null references public.club_members(id),
  court_state     text not null check (court_state in ('sin_reservar','reservada','no_conseguida')),
  court_number    int check (court_number between 1 and 4),
  court_holder_id uuid references public.club_members(id),
  status          text not null check (status in ('programado','por_resultado','propuesto','discutido',
                                                  'en_revision','cerrado','sin_resultado','cancelado')),
  proposal        jsonb,
  counter         jsonb,
  final           jsonb,
  review_at       timestamptz,
  reason          text,
  created_at      timestamptz not null,
  ticked_at       timestamptz not null,
  next_at         timestamptz,
  version         int not null default 1,
  constraint club_court_complete check (
    (court_state = 'reservada') = (court_number is not null and court_holder_id is not null))
);
create index club_matches_day_idx on public.club_matches (day, time);
create index club_matches_due_idx on public.club_matches (next_at) where next_at is not null;
create index club_matches_review_idx on public.club_matches (review_at) where status = 'en_revision';
create unique index club_court_once on public.club_matches (day, time, court_number)
  where court_state = 'reservada' and status <> 'cancelado';

create table public.club_match_players (
  match_id  uuid not null references public.club_matches(id) on delete cascade,
  member_id uuid not null references public.club_members(id),
  seat      int not null check (seat between 1 and 4),
  joined_at timestamptz not null,
  day       date not null,
  active    boolean not null,
  primary key (match_id, member_id),
  unique (match_id, seat)
);
-- El club permite un turno por persona y día.
create unique index club_one_per_day on public.club_match_players (member_id, day) where active;
create index club_match_players_member_idx on public.club_match_players (member_id, day desc);

create table public.club_level_changes (
  match_id   uuid not null references public.club_matches(id) on delete cascade,
  member_id  uuid not null references public.club_members(id),
  before     numeric(8,4) not null,
  after      numeric(8,4) not null,
  outcome    text not null check (outcome in ('gana','pierde','empata')),
  created_at timestamptz not null default now(),
  primary key (match_id, member_id)
);
create index club_level_changes_member_idx on public.club_level_changes (member_id, created_at desc);

create table public.club_notices (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.club_members(id) on delete cascade,
  kind       text not null,
  text       text not null,
  href       text not null,
  mail_state text not null default 'no' check (mail_state in ('no','pendiente','enviando','enviado','fallido')),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index club_notices_member_idx on public.club_notices (member_id, created_at desc);
create index club_notices_mail_idx on public.club_notices (created_at) where mail_state = 'pendiente';

create table public.club_settings (
  key   text primary key,
  value jsonb not null
);
insert into public.club_settings (key, value) values
  ('horas', '["09:00","10:30","12:00","13:30","15:00","16:30","18:00","19:30"]');

-- Guarda un partido entero (plazas, niveles y avisos) o nada.
-- Devuelve: ok | conflicto (otro cambio se adelantó) | dia_ocupado | pista_ocupada
create function public.club_commit(p jsonb) returns text
language plpgsql security definer set search_path = ''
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

  insert into public.club_notices (member_id, kind, text, href, mail_state)
  select mb.id, x ->> 'kind', x ->> 'text', x ->> 'href',
         case when (x ->> 'mail')::boolean and mb.mail and mb.email is not null then 'pendiente' else 'no' end
  from jsonb_array_elements(p -> 'notices') x
  join public.club_members mb on mb.id = (x ->> 'to')::uuid and mb.status <> 'borrado';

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

-- Borra los datos de una persona. Sus partidos jugados quedan a nombre de «Socio dado de baja».
create function public.club_forget(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.club_notices where member_id = p_id;
  delete from public.club_level_changes where member_id = p_id;
  update public.club_members set
    status = 'borrado', first_name = null, last_name = null, member_number = null, gender = 'nd', email = null,
    elo = null, rated = 0, played = 0, won = 0, mail = false, photo = null, reason = null
  where id = p_id;
  -- Solo existe si la base viene de la app anterior.
  if to_regclass('public.profiles') is not null then
    execute 'update public.profiles set display_name = $1, email = null, avatar_url = null where id = $2'
      using 'Socio dado de baja', p_id;
  end if;
end;
$$;

-- Conservación: avisos y solicitudes rechazadas, 90 días. Devuelve las cuentas que hay que borrar.
create function public.club_purge(p_now timestamptz) returns setof uuid
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.club_notices where created_at < p_now - interval '90 days';
  return query select id from public.club_members
    where status = 'rechazado' and decided_at < p_now - interval '90 days';
end;
$$;

-- Reserva correos por enviar sin que dos procesos cojan el mismo.
create function public.club_claim_mail(p_limit int)
returns table (id uuid, email text, body text, href text)
language sql security definer set search_path = ''
as $$
  with picked as (
    select n.id from public.club_notices n
    where n.mail_state = 'pendiente' and n.created_at > now() - interval '1 day'
    order by n.created_at limit p_limit for update skip locked
  ), claimed as (
    update public.club_notices n set mail_state = 'enviando' from picked where n.id = picked.id
    returning n.id, n.member_id, n.text, n.href
  )
  select c.id, m.email, c.text, c.href from claimed c
  join public.club_members m on m.id = c.member_id where m.email is not null;
$$;

alter table public.club_members       enable row level security;
alter table public.club_matches       enable row level security;
alter table public.club_match_players enable row level security;
alter table public.club_level_changes enable row level security;
alter table public.club_notices       enable row level security;
alter table public.club_settings      enable row level security;

-- Cierra el acceso directo con las claves del navegador, también a los nombres y correos de la app anterior.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant all on public.club_members, public.club_matches, public.club_match_players, public.club_level_changes,
  public.club_notices, public.club_settings to service_role;
grant execute on function public.club_commit(jsonb), public.club_forget(uuid), public.club_purge(timestamptz),
  public.club_claim_mail(int) to service_role;

-- El alta ya no copia el nombre de Google a las tablas antiguas, y una cuenta se puede borrar aunque jugara torneos.
drop trigger if exists on_auth_user_created on auth.users;
alter table if exists public.profiles drop constraint if exists profiles_id_fkey;

-- Fotos: cajón privado; las sirve la app a socios aprobados. Las antiguas dejan de ser públicas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-fotos', 'club-fotos', false, 1048576, array['image/webp'])
on conflict (id) do nothing;
update storage.buckets set public = false where id = 'avatars';

-- El navegador ya no sube nada: se quitan los permisos de escritura del cajón antiguo.
drop policy if exists "avatars_insert_own" on storage.objects;
drop policy if exists "avatars_update_own" on storage.objects;
drop policy if exists "avatars_delete_own" on storage.objects;
