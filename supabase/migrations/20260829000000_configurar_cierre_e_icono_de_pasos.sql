alter table public.cat_pasos_tramite
  add column concluye_tramite boolean not null default false,
  add column icono text not null default 'mdi-file-document-outline'
    check (icono in (
      'mdi-file-document-outline', 'mdi-flag-outline', 'mdi-tray-arrow-down',
      'mdi-alert-circle-outline', 'mdi-pencil-outline', 'mdi-receipt-text-outline',
      'mdi-check-circle-outline', 'mdi-file-certificate-outline', 'mdi-tray-arrow-up', 'mdi-draw-pen'
    ));

-- Mantener la referencia oficial coherente con la dependencia configurada en el catálogo.
with dependencias_por_clave as (
  select clave_numerica, (array_agg(id))[1] as id
  from public.cat_dependencias_oficiales
  where clave_numerica is not null
  group by clave_numerica
  having count(*) = 1
)
update public.cat_pasos_tramite paso
set dependencia_id = dependencia.id
from dependencias_por_clave dependencia
where dependencia.clave_numerica = paso.dependencia_clave
  and paso.dependencia_id is distinct from dependencia.id;

-- Inicializa el catálogo vigente una sola vez. Cambiar un nombre después conserva su configuración.
with catalogo as (
  select id, dependencia_clave, genera_orden_pago,
    regexp_replace(translate(upper(nombre), 'ÁÉÍÓÚ', 'AEIOU'), '[^A-Z0-9]+', '', 'g') as clave
  from public.cat_pasos_tramite
)
update public.cat_pasos_tramite paso
set concluye_tramite = (catalogo.dependencia_clave, catalogo.clave) in (
      (1, 'CEDULACATEST'), (2, 'CEDULACATASTRALMUNICIPAL'),
      (3, 'INSCRIPCIONENRPP'), (4, '1ERTESTALCLIENTE'), (4, 'SALIDADERPP')
    ),
    icono = case
      when catalogo.clave ~ 'RECHAZO|PREVENCION|OBSERVACION' then 'mdi-alert-circle-outline'
      when catalogo.clave ~ 'CORREGIR|SUBSAN' then 'mdi-pencil-outline'
      when catalogo.genera_orden_pago or catalogo.clave like 'PAGO%' then 'mdi-receipt-text-outline'
      when catalogo.clave ~ 'CEDULA|INSCRIPCION' then 'mdi-file-certificate-outline'
      when catalogo.clave like '1ERTEST%' then 'mdi-check-circle-outline'
      when catalogo.clave like 'SALIDA%' then 'mdi-tray-arrow-up'
      when catalogo.clave like '%FIRMADO%' then 'mdi-draw-pen'
      when catalogo.clave ~ '^(ING|REINGRESO)' then 'mdi-tray-arrow-down'
      when catalogo.clave like 'CAPTURA%' then 'mdi-flag-outline'
      else 'mdi-file-document-outline'
    end
from catalogo
where paso.id = catalogo.id;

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
  select upper(nombre), concluye_tramite into v_paso_nombre, v_es_conclusion
  from public.cat_pasos_tramite
  where id = new.paso_id;

  v_paso_nombre := coalesce(v_paso_nombre, '');

  -- Determinar estado procesal deducido según la naturaleza del paso
  if v_es_conclusion then
    v_nuevo_estado := 'concluido_favorable';
  elsif v_paso_nombre like '%RECHAZO%' or v_paso_nombre like '%OBSERVACION%' or v_paso_nombre like '%PREVENCION%' then
    v_nuevo_estado := 'prevenido_observado';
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
    -- Solo un nuevo movimiento puede cambiar un estado abierto.
    update public.tramites_escritura
    set
      estado = case
        when tg_op = 'INSERT' and estado not in ('concluido_favorable', 'rechazado_cancelado')
          then v_nuevo_estado
        else estado
      end,
      orden_pago_id = coalesce(new.orden_pago_id, orden_pago_id),
      fecha_conclusion = case
        when tg_op = 'INSERT' and v_es_conclusion and estado not in ('concluido_favorable', 'rechazado_cancelado')
          then v_fecha_base
        else fecha_conclusion
      end,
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
  tpe.tramite_id,
  cpt.icono as paso_icono
from public.tramite_pasos_escritura tpe
join public.cat_pasos_tramite cpt on cpt.id = tpe.paso_id
left join public.cat_dependencias_oficiales cdo on (cdo.id = tpe.dependencia_id or cdo.clave_numerica = tpe.dependencia_clave)
left join public.profiles u on u.id = tpe.completado_por
left join public.ordenes_pago op on op.id = tpe.orden_pago_id
order by tpe.fecha_registro desc, tpe.created_at desc;

-- 7. Vista agregada por dependencia para cada escritura: v_tramite_dependencias_resumen
notify pgrst, 'reload schema';
