\set ON_ERROR_STOP on
begin;
delete from public.configuracion_modulos_cumplimiento;

do $$
begin
  if public.fn_modulo_cumplimiento_activo('pld') is not null then
    raise exception 'Una configuración pendiente no equivale a un módulo desactivado.';
  end if;
  begin
    perform public.fn_mis_modulos_cumplimiento();
    raise exception 'La consulta debía informar que faltaba inicializar.';
  exception when object_not_in_prerequisite_state then null;
  end;

  perform public.fn_inicializar_modulos_cumplimiento('nueva');
  if (select count(*) from public.fn_mis_modulos_cumplimiento() where not activo) <> 2 then
    raise exception 'Una instalación nueva debe iniciar con ambos módulos desactivados.';
  end if;

  delete from public.configuracion_modulos_cumplimiento;
  perform public.fn_inicializar_modulos_cumplimiento('actualizacion');
  if (select count(*) from public.fn_mis_modulos_cumplimiento() where activo) <> 2 then
    raise exception 'Una actualización debe conservar ambos módulos activos.';
  end if;

  update public.configuracion_modulos_cumplimiento set activo = false where modulo = 'pld';
  perform public.fn_inicializar_modulos_cumplimiento('actualizacion');
  if public.fn_modulo_cumplimiento_activo('pld') is distinct from false then
    raise exception 'Un reintento no debe sobrescribir una elección anterior.';
  end if;
end;
$$;

set local role authenticated;
select * from public.fn_mis_modulos_cumplimiento();
do $$
begin
  begin
    perform public.fn_inicializar_modulos_cumplimiento('nueva');
    raise exception 'La inicialización no debe estar disponible para clientes.';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
