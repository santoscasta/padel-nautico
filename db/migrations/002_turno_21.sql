-- El club ofrece un turno de 21:00 a 22:30 también en invierno (visto en el Área de Socios el 2026-12-24).
-- Solo se añade si nadie ha cambiado la lista inicial en Administración.
update public.club_settings
set value = '["09:00","10:30","12:00","13:30","15:00","16:30","18:00","19:30","21:00"]'
where key = 'horas'
  and value = '["09:00","10:30","12:00","13:30","15:00","16:30","18:00","19:30"]'::jsonb;
