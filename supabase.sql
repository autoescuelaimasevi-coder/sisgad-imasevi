-- Pega y ejecuta este texto COMPLETO en Supabase > SQL Editor > New query > Run.
-- Si ya lo habías ejecutado antes, vuelve a ejecutarlo completo: no borra nada.

-- 1) Perfiles y roles de las personas que usan la plataforma
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nombre text,
  rol text not null default 'pendiente'
    check (rol in ('pendiente','admin','captador','academico','cajero','inactivo')),
  creado_at timestamptz not null default now()
);
alter table public.perfiles enable row level security;

create or replace function public.mi_rol()
returns text language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid()
$$;

drop policy if exists "ver perfil" on public.perfiles;
create policy "ver perfil" on public.perfiles for select to authenticated
  using (id = auth.uid() or public.mi_rol() = 'admin');

-- Cada cuenta nueva queda "pendiente"; la primera de todas es el administrador.
create or replace function public.al_crear_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, email, nombre, rol)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nombre', ''),
          case when exists (select 1 from public.perfiles where rol = 'admin') then 'pendiente' else 'admin' end)
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.al_crear_usuario();

-- Cuentas que ya existían: se les crea su perfil; la más antigua queda como administrador.
insert into public.perfiles (id, email, nombre, rol, creado_at)
  select id, email, coalesce(raw_user_meta_data->>'nombre', ''), 'pendiente', created_at
  from auth.users order by created_at
  on conflict (id) do nothing;
update public.perfiles set rol = 'admin'
  where id = (select id from public.perfiles order by creado_at, id limit 1)
    and not exists (select 1 from public.perfiles where rol = 'admin');

create or replace function public.mi_perfil()
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(p) from public.perfiles p where p.id = auth.uid()
$$;

create or replace function public.cambiar_rol(p_id uuid, p_rol text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.mi_rol() is distinct from 'admin' then
    raise exception 'Solo el administrador puede cambiar roles';
  end if;
  if p_rol not in ('pendiente','admin','captador','academico','cajero','inactivo') then
    raise exception 'Rol no válido';
  end if;
  if p_rol <> 'admin'
     and (select rol from public.perfiles where id = p_id) = 'admin'
     and (select count(*) from public.perfiles where rol = 'admin') <= 1 then
    raise exception 'Debe quedar al menos un administrador';
  end if;
  update public.perfiles set rol = p_rol where id = p_id;
end;
$$;

create or replace function public.eliminar_usuario(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.mi_rol() is distinct from 'admin' then
    raise exception 'Solo el administrador puede eliminar usuarios';
  end if;
  if p_id = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  delete from auth.users where id = p_id;
end;
$$;

-- 2) Datos de la plataforma
create table if not exists public.registros (
  id text primary key,
  tipo text not null,
  data jsonb not null,
  updated_at timestamptz default now()
);
create index if not exists registros_tipo_idx on public.registros (tipo);
alter table public.registros enable row level security;

-- Quién puede escribir cada tipo de dato
create or replace function public.puede_escribir(p_tipo text, p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    case
      when public.mi_rol() = 'admin' then true
      when p_tipo in ('student','sched') then public.mi_rol() = 'captador'
      when p_tipo = 'img' then public.mi_rol() = 'captador' and p_id not like 'cfg\_%'
      when p_tipo = 'pago' then public.mi_rol() in ('cajero','captador')
      when p_tipo = 'cert' then public.mi_rol() = 'academico'
      else false
    end, false)
$$;

-- Quién puede corregir o borrar lo ya guardado (un captador puede cobrar, pero no cambiar pagos ya hechos)
create or replace function public.puede_modificar(p_tipo text, p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_tipo = 'pago' then coalesce(public.mi_rol() in ('admin','cajero'), false)
    else public.puede_escribir(p_tipo, p_id)
  end
$$;

drop policy if exists "solo usuarios autenticados" on public.registros;
drop policy if exists "registros leer" on public.registros;
drop policy if exists "registros insertar" on public.registros;
drop policy if exists "registros cambiar" on public.registros;
drop policy if exists "registros borrar" on public.registros;
create policy "registros leer" on public.registros for select to authenticated using (
  coalesce(case tipo
    when 'pago' then public.mi_rol() in ('admin','cajero','captador')
    when 'cert' then public.mi_rol() in ('admin','academico')
    else public.mi_rol() in ('admin','captador','academico','cajero')
  end, false));
create policy "registros insertar" on public.registros for insert to authenticated
  with check (public.puede_escribir(tipo, id));
create policy "registros cambiar" on public.registros for update to authenticated
  using (public.puede_modificar(tipo, id)) with check (public.puede_escribir(tipo, id));
create policy "registros borrar" on public.registros for delete to authenticated
  using (public.puede_modificar(tipo, id));

-- 3) Evaluaciones prácticas (enlace de un solo uso para el instructor)
create table if not exists public.evaluaciones (
  id text primary key,
  token text not null unique,
  estado text not null default 'pendiente',   -- pendiente, enviada, guardada
  datos jsonb not null,
  respuesta jsonb,
  creado_at timestamptz not null default now(),
  enviada_at timestamptz,
  guardada_at timestamptz
);
alter table public.evaluaciones enable row level security;
drop policy if exists "usuarios autenticados" on public.evaluaciones;
drop policy if exists "evaluaciones leer" on public.evaluaciones;
drop policy if exists "evaluaciones insertar" on public.evaluaciones;
drop policy if exists "evaluaciones cambiar" on public.evaluaciones;
drop policy if exists "evaluaciones borrar" on public.evaluaciones;
create policy "evaluaciones leer" on public.evaluaciones for select to authenticated
  using (coalesce(public.mi_rol() in ('admin','captador','academico'), false));
create policy "evaluaciones insertar" on public.evaluaciones for insert to authenticated
  with check (coalesce(public.mi_rol() = 'admin'
    or (public.mi_rol() in ('captador','academico') and estado <> 'guardada'), false));
create policy "evaluaciones cambiar" on public.evaluaciones for update to authenticated
  using (coalesce(public.mi_rol() in ('admin','academico')
    or (public.mi_rol() = 'captador' and estado <> 'guardada'), false))
  with check (coalesce(public.mi_rol() in ('admin','academico')
    or (public.mi_rol() = 'captador' and estado <> 'guardada'), false));
create policy "evaluaciones borrar" on public.evaluaciones for delete to authenticated
  using (coalesce(public.mi_rol() in ('admin','academico')
    or (public.mi_rol() = 'captador' and estado = 'pendiente'), false));

-- El instructor NO inicia sesión: usa solo estas dos funciones con el enlace.
-- Solo sirven mientras la evaluación está pendiente (y por 30 días).
create or replace function public.obtener_evaluacion(p_token text)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'datos', datos)
  from public.evaluaciones
  where token = p_token and estado = 'pendiente'
    and creado_at > now() - interval '30 days'
  limit 1;
$$;

create or replace function public.enviar_evaluacion(p_token text, p_respuesta jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if jsonb_typeof(p_respuesta) <> 'object' or length(p_respuesta::text) > 20000 then
    return false;
  end if;
  update public.evaluaciones
     set respuesta = p_respuesta, estado = 'enviada', enviada_at = now()
   where token = p_token and estado = 'pendiente'
     and creado_at > now() - interval '30 days';
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 4) Permisos de las funciones y tablas
revoke all on function public.mi_rol() from public;
revoke all on function public.mi_perfil() from public;
revoke all on function public.cambiar_rol(uuid, text) from public;
revoke all on function public.eliminar_usuario(uuid) from public;
revoke all on function public.puede_escribir(text, text) from public;
revoke all on function public.puede_modificar(text, text) from public;
revoke all on function public.obtener_evaluacion(text) from public;
revoke all on function public.enviar_evaluacion(text, jsonb) from public;
grant execute on function public.mi_rol() to authenticated;
grant execute on function public.mi_perfil() to authenticated;
grant execute on function public.cambiar_rol(uuid, text) to authenticated;
grant execute on function public.eliminar_usuario(uuid) to authenticated;
grant execute on function public.puede_escribir(text, text) to authenticated;
grant execute on function public.puede_modificar(text, text) to authenticated;
grant execute on function public.obtener_evaluacion(text) to anon, authenticated;
grant execute on function public.enviar_evaluacion(text, jsonb) to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.perfiles to authenticated;
grant select, insert, update, delete on public.registros to authenticated;
grant select, insert, update, delete on public.evaluaciones to authenticated;
