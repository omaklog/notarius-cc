alter table public.audit_log drop constraint audit_log_entidad_check;
alter table public.audit_log add constraint audit_log_entidad_check
  check (entidad in ('roles', 'rol_permisos', 'profiles', 'escrituras', 'configuracion_modulos_cumplimiento'));

create trigger audit_log_modulos_cumplimiento
  after update on public.configuracion_modulos_cumplimiento
  for each row execute function public.fn_audit_log_generic();

create function public.fn_guardar_modulos_cumplimiento(p_cambios jsonb)
returns table (modulo text, activo boolean, revision integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_cambio record;
  v_actual public.configuracion_modulos_cumplimiento%rowtype;
begin
  if not public.fn_has_permiso('administracion', 'acceso') then
    raise exception 'No tienes permiso para modificar los módulos.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_cambios) is distinct from 'array' then
    raise exception 'Los cambios deben enviarse como lista.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_cambios) not between 1 and 2
     or exists (
       select 1 from jsonb_array_elements(p_cambios) as a(cambio)
       where coalesce(cambio ->> 'modulo', '') not in ('pld', 'avisos_sat')
         or jsonb_typeof(cambio -> 'activo') is distinct from 'boolean'
         or jsonb_typeof(cambio -> 'revision') is distinct from 'number'
         or coalesce(cambio ->> 'revision', '') !~ '^[1-9][0-9]{0,9}$'
     )
     or (select count(distinct cambio ->> 'modulo') from jsonb_array_elements(p_cambios) as a(cambio))
          <> jsonb_array_length(p_cambios) then
    raise exception 'Envía un estado y una revisión válida por módulo modificado.' using errcode = '22023';
  end if;

  perform public.fn_mis_modulos_cumplimiento();

  for v_cambio in
    select cambio ->> 'modulo' as modulo, (cambio ->> 'activo')::boolean as activo,
      (cambio ->> 'revision')::bigint as revision
    from jsonb_array_elements(p_cambios) as a(cambio)
    order by 1
  loop
    select c.* into strict v_actual
    from public.configuracion_modulos_cumplimiento c
    where c.modulo = v_cambio.modulo
    for update;

    if v_actual.activo = v_cambio.activo then
      continue;
    end if;
    if v_actual.revision <> v_cambio.revision then
      raise sqlstate 'PT409' using message = 'Otro usuario cambió la configuración. Revisa los estados vigentes.';
    end if;

    update public.configuracion_modulos_cumplimiento c
    set activo = v_cambio.activo, revision = v_actual.revision + 1,
        updated_by = auth.uid(), updated_at = clock_timestamp()
    where c.id = v_actual.id;
  end loop;

  return query select * from public.fn_mis_modulos_cumplimiento();
end;
$$;

revoke all on function public.fn_guardar_modulos_cumplimiento(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fn_guardar_modulos_cumplimiento(jsonb) to authenticated;
