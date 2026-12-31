-- Las 100 primeras cuentas: cada una se lleva un número que nadie más tendrá. Se pega una sola vez en Supabase, después de cuentas.sql: SQL Editor > New query > Run.
create table if not exists public.fundadores (
  numero int primary key check (numero between 1 and 100),
  quien text unique references public.cuentas (quien) on delete set null   -- si se borra la cuenta, su número queda sin dueño y no se vuelve a dar
);
alter table public.fundadores enable row level security;
revoke all on public.fundadores from anon, authenticated;
grant select, insert, update, delete on public.fundadores to service_role;
-- Da a una cuenta su número. Si ya tenía, devuelve el mismo; si no quedan o la cuenta no existe, nada. De una en una, para que no haya dos iguales.
create or replace function public.dar_numero(q text) returns int language plpgsql set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(100100);
  select f.numero into n from public.fundadores f where f.quien = q;
  if n is not null then return n; end if;
  if not exists (select 1 from public.cuentas c where c.quien = q) then return null; end if;
  select coalesce(max(f.numero), 0) + 1 into n from public.fundadores f;
  if n > 100 then return null; end if;
  insert into public.fundadores (numero, quien) values (n, q);
  return n;
end $$;
revoke all on function public.dar_numero(text) from public, anon, authenticated;
grant execute on function public.dar_numero(text) to service_role;
-- Las cuentas que ya había, por orden de llegada.
do $$ declare c record; begin for c in select quien from public.cuentas order by creada, quien limit 100 loop perform public.dar_numero(c.quien); end loop; end $$;
notify pgrst, 'reload schema';
