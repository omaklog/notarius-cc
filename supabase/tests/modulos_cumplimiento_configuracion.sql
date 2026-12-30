\set ON_ERROR_STOP on
begin;
\ir fixtures/modulos_cumplimiento.sql
delete from public.configuracion_modulos_cumplimiento;
select public.fn_inicializar_modulos_cumplimiento('nueva');
set local role authenticated;
set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000003';

do $$
begin
  begin
    perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":1}]');
    raise exception 'Auxiliar obtuvo acceso administrativo.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000001';
do $$
begin
  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":1}]');
  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":1}]');
  if not exists (select 1 from public.fn_mis_modulos_cumplimiento() where modulo = 'pld' and activo and revision = 2)
    or not exists (select 1 from public.fn_mis_modulos_cumplimiento() where modulo = 'avisos_sat' and not activo and revision = 1) then
    raise exception 'El guardado debe afectar únicamente al módulo cambiado.';
  end if;

  if (select count(*) from public.audit_log
      where entidad = 'configuracion_modulos_cumplimiento' and changed_by = auth.uid()
      and datos_anteriores ->> 'activo' = 'false' and datos_nuevos ->> 'activo' = 'true') <> 1 then
    raise exception 'La bitácora debe registrar solo un cambio efectivo y asignar el actor autenticado.';
  end if;

  begin
    perform public.fn_guardar_modulos_cumplimiento('[
      {"modulo":"avisos_sat","activo":true,"revision":1},
      {"modulo":"pld","activo":false,"revision":1}]');
    raise exception 'Se aceptó una revisión obsoleta.';
  exception when sqlstate 'PT409' then null;
  end;
  if public.fn_modulo_cumplimiento_activo('avisos_sat') then
    raise exception 'Un lote con conflicto no debe dejar cambios parciales.';
  end if;

  begin
    perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":1},
      {"modulo":"pld","activo":false,"revision":2}]');
    raise exception 'Se aceptó un módulo duplicado.';
  exception when invalid_parameter_value then null;
  end;

  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"avisos_sat","activo":true,"revision":1}]');
  if not public.fn_modulo_cumplimiento_activo('avisos_sat') then
    raise exception 'Debe poder guardarse la revisión del otro módulo independientemente.';
  end if;
end;
$$;
rollback;
