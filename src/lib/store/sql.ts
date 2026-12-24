/** Las filas viajan como JSON, para que fechas y números lleguen igual con cualquier cliente de Postgres. */
export const MATCH = `select to_jsonb(m) || jsonb_build_object('club_match_players',
  (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from club_match_players p where p.match_id = m.id)) as r from club_matches m`;
export const MEMBER = 'select to_jsonb(t) as r from club_members t';
