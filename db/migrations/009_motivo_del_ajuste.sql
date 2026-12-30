-- El motivo de cada ajuste de nivel, para leerlo en el perfil. Los anteriores quedan sin él: solo está en el aviso que se envió.
alter table public.club_level_adjustments add column reason text;
