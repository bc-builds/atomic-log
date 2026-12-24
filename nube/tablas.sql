-- Lo que hay en Supabase para sincronizar. El id es una huella del código, que nunca llega aquí; el cuerpo va cifrado.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
create table privado.listas (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  version integer not null default 1,
  cuerpo text not null check (length(cuerpo) <= 1000000),
  mod timestamptz not null default now()
);
alter table privado.listas enable row level security;

-- Si quien pregunta ya tiene esa versión, el cuerpo vuelve a null y no se gasta red.
create function public.traer_lista(p_id text, p_version integer default 0) returns table (version integer, cuerpo text)
language sql stable security definer set search_path = '' as $$
  select l.version, case when l.version = p_version then null else l.cuerpo end from privado.listas l where l.id = p_id;
$$;

-- Devuelve la versión nueva, o null si otro aparato ha guardado antes: entonces se vuelve a traer y se junta.
-- 300 listas de 1 MB como mucho: cabe en el plan gratis aunque alguien intente llenarlo.
create function public.guardar_lista(p_id text, p_version integer, p_cuerpo text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  if p_version = 0 then
    if (select count(*) from privado.listas) >= 300 then raise exception 'lleno'; end if;
    insert into privado.listas as l (id, cuerpo) values (p_id, p_cuerpo) on conflict do nothing returning l.version into v;
  else
    update privado.listas l set cuerpo = p_cuerpo, version = l.version + 1, mod = now()
      where l.id = p_id and l.version = p_version returning l.version into v;
  end if;
  return v;
end $$;

create function public.borrar_lista(p_id text) returns void
language sql security definer set search_path = '' as $$ delete from privado.listas where id = p_id; $$;

revoke all on function public.traer_lista(text, integer), public.guardar_lista(text, integer, text), public.borrar_lista(text) from public, authenticated;
grant execute on function public.traer_lista(text, integer), public.guardar_lista(text, integer, text), public.borrar_lista(text) to anon;
