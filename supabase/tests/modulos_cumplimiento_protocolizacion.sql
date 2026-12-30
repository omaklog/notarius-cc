\set ON_ERROR_STOP on
begin;
\ir fixtures/modulos_cumplimiento.sql

delete from public.configuracion_modulos_cumplimiento;
select public.fn_inicializar_modulos_cumplimiento('actualizacion');

insert into public.actos_juridicos (id, nombre, tipo, es_actividad_vulnerable)
values
  ('01700000-0000-0000-0000-000000000031', 'Prueba PLD no vulnerable', 'no_traslativo', false),
  ('01700000-0000-0000-0000-000000000032', 'Prueba PLD vulnerable', 'no_traslativo', true);

insert into public.acto_juridico_roles (acto_juridico_id, rol_compareciente_id)
select a.id, r.id from public.actos_juridicos a
cross join public.roles_compareciente r
where a.id in ('01700000-0000-0000-0000-000000000031', '01700000-0000-0000-0000-000000000032')
  and r.codigo = 'otorgante';

insert into public.comparecientes (id, nombre, tipo_persona)
values
  ('01700000-0000-0000-0000-000000000041', 'Compareciente 017', 'fisica'),
  ('01700000-0000-0000-0000-000000000042', 'Persona moral 017', 'moral');

update public.escrituras set acto_juridico_id = '01700000-0000-0000-0000-000000000031'
where id = '01700000-0000-0000-0000-000000000011';
update public.escrituras set acto_juridico_id = '01700000-0000-0000-0000-000000000032'
where id = '01700000-0000-0000-0000-000000000012';
insert into public.escritura_comparecientes (escritura_id, compareciente_id, rol_id)
select datos.escritura::uuid, datos.compareciente::uuid, r.id
from (values
  ('01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000041'),
  ('01700000-0000-0000-0000-000000000012', '01700000-0000-0000-0000-000000000042')
) datos(escritura, compareciente)
cross join public.roles_compareciente r
where r.codigo = 'otorgante';

insert into public.pld_consultas (
  escritura_id, compareciente_id, lista_id, resultado, evidencia_storage_path
)
select '01700000-0000-0000-0000-000000000012', '01700000-0000-0000-0000-000000000042',
  lista.id, 'coincidencia_bloqueante',
  'pld-evidencias/01700000-0000-0000-0000-000000000012/prueba.png'
from public.pld_listas_catalogo lista where lista.codigo = 'lpb_uif';
insert into public.pld_evaluaciones_escritura (
  escritura_id, uma_valor_aplicado, uma_fecha_aplicada, excede_limite_efectivo
)
values ('01700000-0000-0000-0000-000000000012', 100, current_date, true);
insert into public.pld_pep_diligencias (
  escritura_id, compareciente_id, condicion_pep, cargo_publico, dependencia, origen_fondos_declarado
)
values (
  '01700000-0000-0000-0000-000000000012', '01700000-0000-0000-0000-000000000042',
  'pep_directo', 'Cargo de prueba', 'Dependencia de prueba', 'Declaración de prueba'
);

insert into public.acto_juridico_requisitos_documentales (acto_juridico_id, tipo_documento_id)
select a.id, t.id
from public.actos_juridicos a
cross join public.cat_tipos_documento_notarial t
where a.id in ('01700000-0000-0000-0000-000000000031', '01700000-0000-0000-0000-000000000032')
  and t.codigo = 'titulo_propiedad';

insert into public.expediente_documentos (
  entidad_tipo, entidad_id, tipo_documento_id, categoria, archivo_nombre, archivo_path, mime_type
)
select 'escritura', '01700000-0000-0000-0000-000000000012', id, 'otro',
  'titulo.pdf', 'escrituras/01700000-0000-0000-0000-000000000012/otro/titulo.pdf', 'application/pdf'
from public.cat_tipos_documento_notarial where codigo = 'titulo_propiedad';

set local role authenticated;
set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000001';
do $$
declare
  v_limpia constant uuid := '01700000-0000-0000-0000-000000000011';
  v_bloqueada constant uuid := '01700000-0000-0000-0000-000000000012';
  v_motivos text;
begin
  v_motivos := array_to_string(public.fn_validar_protocolizacion(v_limpia), ' ');
  if v_motivos not like '%cotejos vencidos%' then
    raise exception 'Con PLD activo, los cotejos faltantes deben bloquear.';
  end if;
  begin
    update public.escrituras set estatus = 'protocolizada' where id = v_limpia;
    raise exception 'La transición aceptó un cotejo faltante.';
  exception when raise_exception then
    if sqlerrm not like '%cotejos vencidos%' then raise; end if;
  end;

  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":false,"revision":1}]');
  if cardinality(public.fn_validar_protocolizacion(v_limpia)) <> 0 then
    raise exception 'El expediente vacío debe permitir protocolizar aun con un requisito documental histórico.';
  end if;
  update public.escrituras set estatus = 'protocolizada' where id = v_limpia;
  if not exists (select 1 from public.escrituras where id = v_limpia and estatus = 'protocolizada') then
    raise exception 'No se aplicó la transición real a protocolizada.';
  end if;

  v_motivos := array_to_string(public.fn_validar_protocolizacion(v_bloqueada), ' ');
  if v_motivos is null or v_motivos not like '%coincidencia confirmada%'
    or v_motivos not like '%PEP con debida diligencia%'
    or v_motivos not like '%excede el límite legal%'
    or v_motivos not like '%Reactiva Cumplimiento PLD en Administración General%'
    or v_motivos not like '%Beneficiario Controlador%'
    or v_motivos like '%cotejos vencidos%'
    or v_motivos like '%Fe de cotejo requerida%'
    or v_motivos like '%Expediente incompleto%' then
    raise exception 'El módulo desactivado alteró los impedimentos vigentes: %', v_motivos;
  end if;
  begin
    update public.escrituras set estatus = 'protocolizada' where id = v_bloqueada;
    raise exception 'Se permitió protocolizar con un bloqueo existente.';
  exception when raise_exception then
    if sqlerrm not like '%coincidencia confirmada%' then raise; end if;
  end;

  begin
    insert into public.escrituras (instrumento, volumen, acto_juridico_id, objeto, responsable_id, created_by, estatus)
    values (
      (select max(instrumento) + 1 from public.escrituras), 1, '01700000-0000-0000-0000-000000000031',
      'Alta de prueba', auth.uid(), auth.uid(), 'protocolizada'
    );
    raise exception 'El alta directa debe respetar la transición a protocolo.';
  exception when insufficient_privilege then null;
  end;

  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":2}]');
  if not exists (
    select 1 from public.pld_consultas where escritura_id = v_bloqueada
      and resultado = 'coincidencia_bloqueante'
      and evidencia_storage_path = concat('pld-evidencias/', v_bloqueada, '/prueba.png')
  ) or not exists (
    select 1 from public.pld_pep_diligencias where escritura_id = v_bloqueada and not aprobado
  ) or not exists (
    select 1 from public.pld_evaluaciones_escritura where escritura_id = v_bloqueada and excede_limite_efectivo
  ) or exists (
    select 1 from public.pld_evaluaciones_escritura where escritura_id = v_limpia
  ) then
    raise exception 'El cambio de módulo no debe modificar ni crear datos de cumplimiento.';
  end if;
end;
$$;
rollback;
