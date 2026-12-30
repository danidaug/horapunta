-- Tabla de cuentas. Se pega una sola vez en Supabase: SQL Editor > New query > Run.
create table if not exists public.cuentas (
  quien text primary key,                       -- huella del número de usuario de Google; ni nombre ni correo
  clave text not null unique,                   -- huella del código de la cuenta
  datos jsonb not null,                         -- puntos, cosas conseguidas y lo que lleva puesto
  creada timestamptz not null default now(),
  visto timestamptz not null default now()
);
-- Nadie llega a la tabla desde un navegador: solo el servidor del juego, con su clave secreta.
alter table public.cuentas enable row level security;
revoke all on public.cuentas from anon, authenticated;
grant select, insert, update, delete on public.cuentas to service_role;
