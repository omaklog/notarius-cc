\set ON_ERROR_STOP on
begin;
\ir fixtures/modulos_cumplimiento.sql

delete from public.configuracion_modulos_cumplimiento;
select public.fn_inicializar_modulos_cumplimiento('nueva');

insert into public.comparecientes (id, nombre)
values ('01700000-0000-0000-0000-000000000061', 'Compareciente reutilización 017');

insert into public.acto_juridico_roles (acto_juridico_id, rol_compareciente_id)
select distinct e.acto_juridico_id, r.id
from public.escrituras e cross join public.roles_compareciente r
where e.id in ('01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000012')
  and r.codigo = 'otorgante'
on conflict (acto_juridico_id, rol_compareciente_id) do nothing;

insert into public.escritura_comparecientes (escritura_id, compareciente_id, rol_id)
select e.id, '01700000-0000-0000-0000-000000000061', r.id
from public.escrituras e cross join public.roles_compareciente r
where e.id in ('01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000012')
  and r.codigo = 'otorgante';

insert into public.pld_consultas (
  escritura_id, compareciente_id, lista_id, metodo, resultado, evidencia_storage_path, escritura_origen_id
)
select datos.escritura::uuid, '01700000-0000-0000-0000-000000000061', l.id, datos.metodo, 'limpio',
  'pld-evidencias/01700000-0000-0000-0000-000000000012/017-compartido.png', datos.origen::uuid
from (values
  ('01700000-0000-0000-0000-000000000012', 'manual', null),
  ('01700000-0000-0000-0000-000000000011', 'reutilizado_asistido', '01700000-0000-0000-0000-000000000012')
) datos(escritura, metodo, origen)
cross join public.pld_listas_catalogo l where l.codigo = 'lpb_uif';

insert into storage.buckets (id, name, public)
values ('pld-evidencias', 'pld-evidencias', false), ('evidencias-pld', 'evidencias-pld', false)
on conflict (id) do nothing;

insert into storage.objects (bucket_id, name)
values
  ('pld-evidencias', '01700000-0000-0000-0000-000000000012/017-compartido.png'),
  ('pld-evidencias', '01700000-0000-0000-0000-000000000012/017-ajeno.png'),
  ('evidencias-pld', '01700000-0000-0000-0000-000000000011/017-propio.png');

set local role authenticated;
set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000001';
do $$
begin
  if exists (select 1 from public.pld_consultas where escritura_id in (
    '01700000-0000-0000-0000-000000000011', '01700000-0000-0000-0000-000000000012'
  )) or exists (
    select 1 from storage.objects
    where bucket_id in ('pld-evidencias', 'evidencias-pld') and name like '01700000-%'
  ) then
    raise exception 'PLD desactivado debe ocultar registros y evidencias incluso al administrador.';
  end if;

  begin
    perform public.fn_evaluar_pld_escritura('01700000-0000-0000-0000-000000000011');
    raise exception 'Se permitió evaluar una escritura con PLD desactivado.';
  exception when insufficient_privilege then
    if sqlerrm not like '%módulo está desactivado%' then raise; end if;
  end;

  perform public.fn_guardar_modulos_cumplimiento('[{"modulo":"pld","activo":true,"revision":1}]');
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000003';
do $$
declare
  v_propia constant uuid := '01700000-0000-0000-0000-000000000011';
  v_ajena constant uuid := '01700000-0000-0000-0000-000000000012';
  v_compareciente constant uuid := '01700000-0000-0000-0000-000000000061';
begin
  if not exists (select 1 from public.pld_consultas where escritura_id = v_propia)
    or exists (select 1 from public.pld_consultas where escritura_id = v_ajena) then
    raise exception 'La lectura de PLD debe aplicar el alcance de Escrituras.';
  end if;
  if (select count(*) from storage.objects
      where bucket_id in ('pld-evidencias', 'evidencias-pld') and name like '01700000-%') <> 2
    or exists (select 1 from storage.objects where name = concat(v_ajena, '/017-ajeno.png')) then
    raise exception 'Las evidencias deben respetar su prefijo o una relación de reutilización autorizada.';
  end if;

  begin
    perform public.fn_obtener_screening_vigente(v_compareciente, v_ajena);
    raise exception 'Se permitió buscar un cotejo desde un destino ajeno.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fn_importar_screening_pld(v_propia, v_compareciente, v_ajena);
    raise exception 'Se permitió reutilizar un origen ajeno.';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.pld_consultas (escritura_id, compareciente_id, lista_id, resultado, evidencia_storage_path)
    select v_propia, v_compareciente, l.id, 'limpio', concat('pld-evidencias/', v_ajena, '/017-ajeno.png')
    from public.pld_listas_catalogo l where l.codigo = 'ofac_sdn';
    raise exception 'Se permitió relacionar una evidencia ajena directamente.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000004';
do $$
begin
  if exists (select 1 from public.pld_listas_catalogo)
    or exists (select 1 from public.pld_consultas) then
    raise exception 'Una cuenta sin permisos debe quedar fuera de PLD.';
  end if;
end;
$$;
rollback;
