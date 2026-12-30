alter table public.tramite_pasos_escritura
  add column tramite_id uuid references public.tramites_escritura(id) on delete set null;

create index idx_tramite_pasos_tramite
  on public.tramite_pasos_escritura (tramite_id);

-- Solo se vinculan historiales cuando hay una única ficha candidata.
alter table public.tramite_pasos_escritura disable trigger trg_sync_paso_a_tramite_escritura;
with unicos as (
  select escritura_id, dependencia_id, (array_agg(id))[1] as id
  from public.tramites_escritura
  group by escritura_id, dependencia_id
  having count(*) = 1
)
update public.tramite_pasos_escritura paso
set tramite_id = unicos.id
from unicos
where paso.escritura_id = unicos.escritura_id and paso.dependencia_id = unicos.dependencia_id;
alter table public.tramite_pasos_escritura enable trigger trg_sync_paso_a_tramite_escritura;

create or replace function public.fn_trg_sync_paso_a_tramite_escritura()
returns trigger language plpgsql security definer as $$
declare
  v_tipo_id uuid;
  v_fase text := 'previo';
  v_dias int := 10;
  v_nuevo_estado text := 'en_proceso';
  v_es_conclusion boolean := false;
  v_paso_nombre text;
  v_fecha_base date;
  v_fecha_limite date;
  v_tramite_id uuid;
begin
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Solo actuar si tenemos escritura_id y dependencia_id
  if new.escritura_id is null or new.dependencia_id is null then
    if new.tramite_id is not null then
      raise exception 'Un movimiento vinculado requiere escritura y dependencia.' using errcode = '23514';
    end if;
    return new;
  end if;

  -- Obtener nombre del paso
  select upper(nombre) into v_paso_nombre
  from public.cat_pasos_tramite
  where id = new.paso_id;

  v_paso_nombre := coalesce(v_paso_nombre, '');

  -- Determinar estado procesal deducido según la naturaleza del paso
  if v_paso_nombre like '%RECHAZO%' or v_paso_nombre like '%OBSERVACION%' or v_paso_nombre like '%PREVENCION%' then
    v_nuevo_estado := 'prevenido_observado';
  elsif v_paso_nombre like '%CEDULA%' or v_paso_nombre like '%1ER TEST%' or v_paso_nombre like '%SALIDA%' or v_paso_nombre like '%CONCLUIDO%' then
    v_nuevo_estado := 'concluido_favorable';
    v_es_conclusion := true;
  elsif v_paso_nombre like '%ING.%' or v_paso_nombre like '%INGRESO%' or v_paso_nombre like '%REINGRESO%' then
    v_nuevo_estado := 'ingresado_dependencia';
  else
    v_nuevo_estado := 'en_proceso';
  end if;

  v_fecha_base := coalesce(new.fecha_registro::date, current_date);

  if new.tramite_id is not null then
    select id into v_tramite_id
    from public.tramites_escritura
    where id = new.tramite_id and escritura_id = new.escritura_id
      and dependencia_id = new.dependencia_id
    for update;
    if not found then
      raise exception 'El trámite no pertenece a la escritura y dependencia del paso.' using errcode = '23514';
    end if;
  else
    -- Una referencia histórica ambigua nunca modifica un trámite individual.
    if tg_op = 'UPDATE' then
      return new;
    end if;

    select (array_agg(id))[1] into v_tramite_id
    from public.tramites_escritura
    where escritura_id = new.escritura_id and dependencia_id = new.dependencia_id
    having count(*) = 1;

    if v_tramite_id is null and exists (
      select 1 from public.tramites_escritura
      where escritura_id = new.escritura_id and dependencia_id = new.dependencia_id
    ) then
      return new;
    end if;
  end if;

  if v_tramite_id is not null then
    -- Actualizar trámite existente con el estado del paso, el vínculo de pago y la fecha de conclusión
    update public.tramites_escritura
    set
      estado = v_nuevo_estado,
      orden_pago_id = coalesce(new.orden_pago_id, orden_pago_id),
      fecha_conclusion = case when v_es_conclusion then v_fecha_base else fecha_conclusion end,
      updated_at = now()
    where id = v_tramite_id;
  else
    -- Buscar tipo de trámite predeterminado para esta dependencia
    select id, coalesce(fase_default, 'previo'), coalesce(dias_habiles_compromiso, 10)
    into v_tipo_id, v_fase, v_dias
    from public.cat_tipos_tramite_notarial
    where dependencia_id = new.dependencia_id
      and activo = true
    order by created_at asc, id asc
    limit 1;

    -- Si no se encuentra activo, buscar cualquiera de esa dependencia
    if v_tipo_id is null then
      select id, coalesce(fase_default, 'previo'), coalesce(dias_habiles_compromiso, 10)
      into v_tipo_id, v_fase, v_dias
      from public.cat_tipos_tramite_notarial
      where dependencia_id = new.dependencia_id
      limit 1;
    end if;

    -- Fallback: tomar cualquier tipo activo si la dependencia no tiene tipo explícito
    if v_tipo_id is null then
      select id, coalesce(fase_default, 'previo'), coalesce(dias_habiles_compromiso, 10)
      into v_tipo_id, v_fase, v_dias
      from public.cat_tipos_tramite_notarial
      limit 1;
    end if;

    if v_tipo_id is not null then
      v_fecha_limite := v_fecha_base + (v_dias * interval '1 day');

      insert into public.tramites_escritura (
        escritura_id,
        tipo_tramite_id,
        dependencia_id,
        fase,
        estado,
        fecha_ingreso,
        fecha_limite_estimada,
        fecha_conclusion,
        responsable_id,
        observaciones,
        orden_pago_id
      ) values (
        new.escritura_id,
        v_tipo_id,
        new.dependencia_id,
        v_fase,
        v_nuevo_estado,
        v_fecha_base,
        v_fecha_limite,
        case when v_es_conclusion then v_fecha_base else null end,
        new.completado_por,
        new.notas,
        new.orden_pago_id
      ) returning id into v_tramite_id;
    end if;
  end if;

  if new.tramite_id is null and v_tramite_id is not null then
    update public.tramite_pasos_escritura set tramite_id = v_tramite_id
    where id = new.id;
  end if;
  return new;
end;
$$;

create or replace view public.v_tramite_pasos_historial as
select
  tpe.id as registro_id,
  tpe.escritura_id,
  tpe.paso_id,
  cpt.nombre as paso_nombre,
  cpt.orden as paso_orden,
  cpt.genera_orden_pago,
  tpe.dependencia_clave,
  coalesce(tpe.dependencia_id, cdo.id) as dependencia_id,
  cdo.sigla as dependencia_sigla,
  cdo.nombre as dependencia_nombre,
  tpe.folio_volante,
  tpe.notas,
  tpe.fecha_registro,
  tpe.completado,
  tpe.completado_por,
  u.nombre_completo as completado_por_nombre,
  tpe.orden_pago_id,
  op.folio as orden_pago_folio,
  op.monto as orden_pago_monto,
  op.estado as orden_pago_estado,
  op.linea_captura as orden_pago_linea_captura,
  tpe.tramite_id
from public.tramite_pasos_escritura tpe
join public.cat_pasos_tramite cpt on cpt.id = tpe.paso_id
left join public.cat_dependencias_oficiales cdo on (cdo.id = tpe.dependencia_id or cdo.clave_numerica = tpe.dependencia_clave)
left join public.profiles u on u.id = tpe.completado_por
left join public.ordenes_pago op on op.id = tpe.orden_pago_id
order by tpe.fecha_registro desc, tpe.created_at desc;

-- 7. Vista agregada por dependencia para cada escritura: v_tramite_dependencias_resumen
create or replace view public.v_tramite_dependencias_resumen as
with ranked_pasos as (
  select
    tpe.id as registro_id,
    tpe.escritura_id,
    tpe.dependencia_clave,
    tpe.dependencia_id,
    tpe.paso_id,
    tpe.folio_volante,
    tpe.notas,
    tpe.fecha_registro,
    tpe.completado_por,
    tpe.orden_pago_id,
    cpt.nombre as paso_nombre,
    cpt.genera_orden_pago,
    cdo.sigla as dep_sigla,
    cdo.nombre as dep_nombre,
    cdo.dias_habiles_compromiso as dep_dias_habiles,
    u.nombre_completo as responsable_nombre,
    row_number() over (
      partition by tpe.escritura_id, tpe.dependencia_clave
      order by tpe.fecha_registro desc, tpe.created_at desc
    ) as rn
  from public.tramite_pasos_escritura tpe
  join public.cat_pasos_tramite cpt on cpt.id = tpe.paso_id
  left join public.cat_dependencias_oficiales cdo on (cdo.id = tpe.dependencia_id or cdo.clave_numerica = tpe.dependencia_clave)
  left join public.profiles u on u.id = tpe.completado_por
)
select
  escritura_id,
  dependencia_clave,
  dependencia_id,
  coalesce(dep_sigla, 'DEP_' || dependencia_clave) as dependencia_sigla,
  coalesce(dep_nombre, 'Dependencia ' || dependencia_clave) as dependencia_nombre,
  coalesce(dep_dias_habiles, 10) as dependencia_dias_habiles,
  paso_id as ultimo_paso_id,
  paso_nombre as ultimo_paso_nombre,
  folio_volante as ultimo_folio_volante,
  notas as ultimas_notas,
  fecha_registro as ultima_fecha_registro,
  completado_por as ultimo_responsable_id,
  responsable_nombre as ultimo_responsable_nombre,
  orden_pago_id as ultima_orden_pago_id,
  genera_orden_pago as ultimo_genera_orden_pago,
  (
    select count(*)::int from public.tramite_pasos_escritura sub
    where sub.escritura_id = ranked_pasos.escritura_id and sub.dependencia_clave = ranked_pasos.dependencia_clave
  ) as total_movimientos,
  (
    select count(*)::int from public.tramite_pasos_escritura sub
    where sub.escritura_id = ranked_pasos.escritura_id
      and sub.dependencia_clave = ranked_pasos.dependencia_clave and sub.tramite_id is null
  ) as movimientos_sin_tramite
from ranked_pasos
where rn = 1;


notify pgrst, 'reload schema';
