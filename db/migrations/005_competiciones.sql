-- Torneos y liga. Cada competición se guarda entera en `state` (competición, parejas y cruces), sin nombres de personas:
-- así, quien borra su cuenta queda como «Socio dado de baja» sin tocar nada aquí.
create table public.club_competitions (
  id         uuid primary key,
  status     text not null check (status in ('inscripcion','en_juego','terminada','cancelada')),
  state      jsonb not null,
  version    int not null default 1,
  next_at    timestamptz,
  created_at timestamptz not null
);
create index club_competitions_status_idx on public.club_competitions (status, created_at desc);
create index club_competitions_due_idx on public.club_competitions (next_at) where next_at is not null;

-- Partidos de un cruce que aún no se han jugado, para comprobar que su cruce los sigue esperando.
create index club_matches_fixture_idx on public.club_matches ((extra #>> '{fixture,competitionId}'))
  where status in ('programado','por_resultado') and extra #>> '{fixture,competitionId}' is not null;

-- Guarda la competición y sus avisos, o nada. Devuelve falso si otro cambio se adelantó.
create function public.club_save_competition(p jsonb) returns boolean
language plpgsql set search_path = ''
as $$
declare
  expected int := (p ->> 'expected')::int;
begin
  if expected is null then
    insert into public.club_competitions (id, status, state, version, next_at, created_at)
    values ((p ->> 'id')::uuid, p ->> 'status', p -> 'state', 1, (p ->> 'next_at')::timestamptz, (p ->> 'created_at')::timestamptz)
    on conflict (id) do nothing;
  else
    update public.club_competitions set
      status = p ->> 'status', state = p -> 'state', next_at = (p ->> 'next_at')::timestamptz, version = expected + 1
    where id = (p ->> 'id')::uuid and version = expected;
  end if;
  if not found then return false; end if;
  perform public.club_notify(p -> 'notices', false);
  return true;
end;
$$;

-- Partidos de cruces que no cuadran con su competición, porque uno de los dos se guardó y el otro no:
-- los que tienen novedades sin contar, y los que siguen en pie cuando su cruce ya no los espera.
create function public.club_fixture_drift(p_before timestamptz) returns setof uuid
language sql stable set search_path = ''
as $$
  with links as (
    select (f ->> 'matchId')::uuid as match_id, (f ->> 'reported')::boolean as reported, (f ->> 'matchAt')::numeric as match_at
    from public.club_competitions c cross join lateral jsonb_array_elements(c.state -> 'fixtures') f
    where c.status = 'en_juego' and f ->> 'status' = 'con_fecha'
  )
  select m.id from links l join public.club_matches m on m.id = l.match_id
  where m.status in ('cancelado','cerrado','sin_resultado')
    or (m.status in ('propuesto','discutido','en_revision') and not l.reported)
    or (m.status in ('programado','por_resultado')
        and extract(epoch from (m.day + m.time::time) at time zone 'Europe/Madrid') * 1000 <> l.match_at)
  union all
  select m.id from public.club_matches m
  where m.status in ('programado','por_resultado') and m.extra #>> '{fixture,competitionId}' is not null
    and m.created_at < p_before and not exists (select 1 from links l where l.match_id = m.id);
$$;
