create table public.configuracion_modulos_cumplimiento (
  id uuid primary key default gen_random_uuid(),
  modulo text not null unique check (modulo in ('pld', 'avisos_sat')),
  activo boolean not null,
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

alter table public.configuracion_modulos_cumplimiento enable row level security;
revoke all on public.configuracion_modulos_cumplimiento from public, anon, authenticated;

create function public.fn_modulo_cumplimiento_activo(p_modulo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when count(*) = 2 then bool_or(c.activo) filter (where c.modulo = p_modulo) end
  from public.configuracion_modulos_cumplimiento c;
$$;

create function public.fn_mis_modulos_cumplimiento()
returns table (modulo text, activo boolean, revision integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select count(*) from public.configuracion_modulos_cumplimiento) <> 2 then
    raise exception 'La configuración de módulos de cumplimiento está pendiente.' using errcode = '55000';
  end if;
  return query
  select c.modulo, c.activo, c.revision from public.configuracion_modulos_cumplimiento c order by c.modulo;
end;
$$;

create function public.fn_inicializar_modulos_cumplimiento(p_modo text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_modo is null or p_modo not in ('nueva', 'actualizacion') then
    raise exception 'El modo debe ser nueva o actualizacion.' using errcode = '22023';
  end if;
  insert into public.configuracion_modulos_cumplimiento (modulo, activo)
  values ('avisos_sat', p_modo = 'actualizacion'), ('pld', p_modo = 'actualizacion')
  on conflict (modulo) do nothing;
end;
$$;

revoke all on function public.fn_modulo_cumplimiento_activo(text),
  public.fn_mis_modulos_cumplimiento(), public.fn_inicializar_modulos_cumplimiento(text)
  from public, anon, authenticated, service_role;
grant execute on function public.fn_modulo_cumplimiento_activo(text),
  public.fn_mis_modulos_cumplimiento() to authenticated, service_role;
