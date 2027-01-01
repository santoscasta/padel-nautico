-- Por qué se va la gente: un correo al borrar la cuenta y una respuesta que no dice de quién es.

-- Cada fila es una pregunta sin contestar. El correo solo está hasta que sale, o un día como mucho; no entra en las copias (scripts/backup.mjs).
-- `id` va en el enlace del correo: quien lo tiene puede contestar una vez.
create table public.club_farewells (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  mail_state text not null default 'pendiente' check (mail_state in ('pendiente','enviando','enviado','fallido')),
  mail_at    timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Sin nada que lleve a la persona: ni su identificador, ni el de la pregunta, ni la hora.
create table public.club_leave_reasons (
  id      bigint generated always as identity primary key,
  reason  text not null,
  comment text check (char_length(comment) <= 500),
  day     date not null
);
