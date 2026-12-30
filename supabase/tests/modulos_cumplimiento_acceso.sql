\set ON_ERROR_STOP on
begin;
\ir fixtures/modulos_cumplimiento.sql

delete from public.configuracion_modulos_cumplimiento;
select public.fn_inicializar_modulos_cumplimiento('actualizacion');
update public.configuracion_modulos_cumplimiento set activo = false where modulo = 'pld';

insert into public.avisos_sat (id, escritura_id, periodo_anio, periodo_mes, tipo_aviso, archivo_acuse_pdf_url)
values
  ('01700000-0000-0000-0000-000000000021', '01700000-0000-0000-0000-000000000011', 2020, 5, 'ordinario', 'avisos_sat/2020/propio-017.pdf'),
  ('01700000-0000-0000-0000-000000000022', '01700000-0000-0000-0000-000000000012', 2020, 5, 'ordinario', 'avisos_sat/2020/ajeno-017.pdf'),
  ('01700000-0000-0000-0000-000000000023', null, 2020, 5, 'ceros', null);

insert into storage.buckets (id, name, public) values ('expedientes', 'expedientes', false) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name) values
  ('expedientes', 'avisos_sat/2020/propio-017.pdf'),
  ('expedientes', 'avisos_sat/2020/ajeno-017.pdf'),
  ('expedientes', 'expedientes-ordinarios/archivo-017.pdf');

set local role anon;
do $$
begin
  begin
    perform 1 from public.avisos_sat limit 1;
    raise exception 'La cuenta anónima obtuvo acceso a Avisos.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.v_avisos_sat_detalle limit 1;
    raise exception 'La vista concedió acceso a una sesión anónima.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000003';
do $$
begin
  if (select count(*) from public.avisos_sat where periodo_anio = 2020 and periodo_mes = 5) <> 1
     or (select count(*) from public.v_avisos_sat_detalle where periodo_anio = 2020 and periodo_mes = 5) <> 1
     or (select count(*) from public.fn_avisos_sat_para_xml_mensual(2020, 5)) <> 1
     or (select count(*) from storage.objects where bucket_id = 'expedientes' and name like '%-017.pdf') <> 2 then
    raise exception 'Las tablas, vistas, exportación o archivos no respetan el alcance propio.';
  end if;
  if public.fn_senal_lpb_aviso_sat('01700000-0000-0000-0000-000000000011') <> 'pendiente_evaluacion' then
    raise exception 'Sin cotejo disponible la señal debe quedar pendiente.';
  end if;
  begin
    perform public.fn_guardar_xml_aviso_sat('01700000-0000-0000-0000-000000000012', 'prueba.xml', 100, 'ordinario');
    raise exception 'La exportación individual se permitió para una escritura ajena.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fn_declarar_ceros_sat(2020, 6, 'PRUEBA', '2020-07-01', null);
    raise exception 'Se permitió declarar ceros a una cuenta sin el permiso.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000004';
do $$
begin
  begin
    perform public.fn_avisos_sat_para_xml_mensual(2020, 5);
    raise exception 'Se exportó un lote sin permiso.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000001';
do $$
begin
  if not exists (select 1 from public.avisos_sat where id = '01700000-0000-0000-0000-000000000023') then
    raise exception 'El alcance global debe incluir informes del periodo.';
  end if;
  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"avisos_sat","activo":false,"revision":1}]');
  if exists (select 1 from public.avisos_sat where periodo_anio = 2020 and periodo_mes = 5)
    or exists (select 1 from storage.objects where bucket_id = 'expedientes' and name like 'avisos_sat/%-017.pdf')
    or not exists (select 1 from storage.objects where name = 'expedientes-ordinarios/archivo-017.pdf') then
    raise exception 'La desactivación debe ocultar avisos y acuses sin impedir el expediente ordinario.';
  end if;
  begin
    perform public.fn_avisos_sat_para_xml_mensual(2020, 5);
    raise exception 'Se exportó un lote con Avisos desactivado.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fn_registrar_acuse_aviso_sat('01700000-0000-0000-0000-000000000021', 'PRUEBA', '2020-06-01', null);
    raise exception 'Se actualizó un acuse con Avisos desactivado.';
  exception when insufficient_privilege then null;
  end;
  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"avisos_sat","activo":true,"revision":2}]');
  if (select count(*) from public.avisos_sat where periodo_anio = 2020 and periodo_mes = 5) <> 3 then
    raise exception 'La reactivación debe recuperar los registros previos.';
  end if;
end;
$$;

reset role;
insert into public.comparecientes (id, nombre, tipo_persona)
values ('01700000-0000-0000-0000-000000000041', 'Compareciente de prueba SAT', 'fisica');
insert into public.acto_juridico_roles (acto_juridico_id, rol_compareciente_id)
select e.acto_juridico_id, r.id from public.escrituras e cross join public.roles_compareciente r
where e.id = '01700000-0000-0000-0000-000000000011' and r.codigo = 'otorgante'
on conflict do nothing;
insert into public.escritura_comparecientes (escritura_id, compareciente_id, rol_id)
select '01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000041', id
from public.roles_compareciente where codigo = 'otorgante';
insert into public.pld_consultas (escritura_id, compareciente_id, lista_id, resultado, evidencia_storage_path)
select '01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000041', id, 'limpio', 'pld-evidencias/prueba-017.pdf'
from public.pld_listas_catalogo where codigo = 'lpb_uif';

set local role authenticated;
do $$
begin
  if public.fn_senal_lpb_aviso_sat('01700000-0000-0000-0000-000000000011') is distinct from 'evaluada_sin_coincidencia' then
    raise exception 'Un cotejo válido y limpio debe entregar una señal evaluada.';
  end if;
end;
$$;

reset role;
update public.pld_consultas set resultado = 'coincidencia_bloqueante'
where escritura_id = '01700000-0000-0000-0000-000000000011';
set local role authenticated;
do $$
begin
  if public.fn_senal_lpb_aviso_sat('01700000-0000-0000-0000-000000000011') is distinct from 'coincidencia_confirmada' then
    raise exception 'La señal debe conservar una coincidencia vigente con PLD desactivado.';
  end if;
end;
$$;
rollback;
