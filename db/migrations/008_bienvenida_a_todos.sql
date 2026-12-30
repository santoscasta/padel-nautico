-- Una sola vez: el correo de bienvenida para quien ya tenía el alta aprobada y no lo ha recibido.
-- Respeta a quien ha apagado los correos. Entra como leído y sin aviso al móvil: aquí solo importa el correo.
insert into public.club_notices (member_id, kind, text, href, mail_state, read_at)
select m.id, 'bienvenida', 'Ya puedes jugar. Busca un partido de tu nivel o crea el tuyo.', '/app', 'pendiente', now()
from public.club_members m
where m.status = 'aprobado' and m.mail and m.email is not null
  and not exists (
    select 1 from public.club_notices n
    where n.member_id = m.id and n.kind = 'bienvenida' and n.mail_state in ('pendiente', 'enviando', 'enviado')
  );
