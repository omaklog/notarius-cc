-- Avisos SAT/UIF respeta el estado institucional y los permisos por acción.
create function public.fn_puede_operar_aviso_sat(p_accion text, p_escritura_id uuid)
returns boolean
language sql stable
set search_path = public, pg_temp
as $$
  select public.fn_modulo_cumplimiento_activo('avisos_sat')
    and public.fn_has_permiso('avisos_sat', p_accion, p_escritura_id)
    and (p_accion not in ('generar_xml', 'registrar_acuse') or public.fn_has_permiso('avisos_sat', 'ver', p_escritura_id))
    and (p_escritura_id is null or public.fn_has_permiso('escrituras', 'ver', p_escritura_id));
$$;

create function public.fn_autorizar_aviso_sat(p_accion text, p_escritura_id uuid default null)
returns void
language plpgsql stable
set search_path = public, pg_temp
as $$
begin
  if public.fn_modulo_cumplimiento_activo('avisos_sat') is null then
    raise exception 'La configuración de módulos de cumplimiento está pendiente.' using errcode = '55000';
  elsif not public.fn_modulo_cumplimiento_activo('avisos_sat') then
    raise exception 'El módulo está desactivado para esta notaría' using errcode = '42501';
  end if;

  -- El acceso al tablero puede tener alcance propio. Las filas individuales
  -- se filtran luego mediante RLS o por el permiso específico de exportación.
  if p_escritura_id is null and p_accion in ('ver', 'generar_xml') then
    if exists (
      select 1 from public.fn_mis_permisos() p
      where p.modulo = 'avisos_sat' and p.accion = p_accion
    ) then
      return;
    end if;
  elsif public.fn_puede_operar_aviso_sat(p_accion, p_escritura_id) then
    return;
  end if;

  raise exception 'No tienes permiso para realizar esta acción en Avisos SAT/UIF' using errcode = '42501';
end;
$$;

drop policy avisos_sat_all on public.avisos_sat;
drop policy avisos_sat_anon_select on public.avisos_sat;
drop policy avisos_sat_bitacora_all on public.avisos_sat_bitacora;
drop policy avisos_sat_bitacora_anon_select on public.avisos_sat_bitacora;

revoke all on public.avisos_sat, public.avisos_sat_bitacora,
  public.v_avisos_sat_mensual, public.v_avisos_sat_detalle from public, anon, authenticated;
grant select on public.avisos_sat, public.avisos_sat_bitacora,
  public.v_avisos_sat_mensual, public.v_avisos_sat_detalle to authenticated;

create policy avisos_sat_consulta on public.avisos_sat
for select to authenticated
using (public.fn_puede_operar_aviso_sat('ver', escritura_id));

create policy avisos_sat_bitacora_consulta on public.avisos_sat_bitacora
for select to authenticated
using (exists (select 1 from public.avisos_sat a where a.id = aviso_id));

alter view public.v_avisos_sat_mensual set (security_invoker = true);
alter view public.v_avisos_sat_detalle set (security_invoker = true);

-- Lo compartido con Expedientes conserva sus reglas fuera del prefijo de Avisos.
alter policy expedientes_all_authenticated on storage.objects
using (bucket_id = 'expedientes' and split_part(name, '/', 1) <> 'avisos_sat')
with check (bucket_id = 'expedientes' and split_part(name, '/', 1) <> 'avisos_sat');

create function public.fn_puede_guardar_acuse_aviso_sat(p_nombre text)
returns boolean
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_aviso_id text := split_part(p_nombre, '/', 3);
begin
  if split_part(p_nombre, '/', 1) <> 'avisos_sat' then
    return false;
  end if;

  if p_nombre ~ '^avisos_sat/acuse/[a-f0-9-]{36}/[^/]+\.pdf$' then
    return exists (
      select 1 from public.avisos_sat a
      where a.id::text = v_aviso_id
        and a.tipo_aviso <> 'ceros'
        and public.fn_puede_operar_aviso_sat('registrar_acuse', a.escritura_id)
    );
  end if;

  return p_nombre ~ '^avisos_sat/ceros/[0-9]{4}/(0[1-9]|1[0-2])/[^/]+\.pdf$'
    and public.fn_puede_operar_aviso_sat('ceros', null);
end;
$$;

create policy avisos_sat_descargar_acuse on storage.objects
for select to authenticated
using (
  bucket_id = 'expedientes'
  and split_part(name, '/', 1) = 'avisos_sat'
  and exists (
    select 1 from public.avisos_sat a where a.archivo_acuse_pdf_url = name
  )
);

create policy avisos_sat_cargar_acuse on storage.objects
for insert to authenticated
with check (bucket_id = 'expedientes' and public.fn_puede_guardar_acuse_aviso_sat(name));

-- Revincula el archivo a un aviso autorizado antes de permitir su descarga.
create function public.fn_registrar_acuse_aviso_sat(
  p_aviso_id uuid, p_folio text, p_fecha date, p_archivo text default null
)
returns public.avisos_sat
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_aviso public.avisos_sat;
begin
  select * into v_aviso from public.avisos_sat where id = p_aviso_id for update;
  if not found or v_aviso.tipo_aviso = 'ceros' then
    raise exception 'El aviso no está disponible' using errcode = '42501';
  end if;

  perform public.fn_autorizar_aviso_sat('registrar_acuse', v_aviso.escritura_id);
  if nullif(btrim(p_folio), '') is null or p_fecha is null then
    raise exception 'Indica el folio y la fecha de presentación' using errcode = '22023';
  end if;
  if p_archivo is not null and (
    split_part(p_archivo, '/', 2) <> 'acuse'
    or split_part(p_archivo, '/', 3) <> v_aviso.id::text
    or not public.fn_puede_guardar_acuse_aviso_sat(p_archivo)
    or not exists (select 1 from storage.objects where bucket_id = 'expedientes' and name = p_archivo)
  ) then
    raise exception 'El PDF de acuse no corresponde al aviso' using errcode = '22023';
  end if;

  update public.avisos_sat
  set folio_acuse_sat = btrim(p_folio),
      fecha_presentacion_sat = p_fecha,
      archivo_acuse_pdf_url = coalesce(p_archivo, archivo_acuse_pdf_url),
      estatus = 'presentado',
      updated_by = auth.uid()
  where id = p_aviso_id
  returning * into v_aviso;
  return v_aviso;
end;
$$;

create function public.fn_declarar_ceros_sat(
  p_anio integer, p_mes integer, p_folio text, p_fecha date, p_archivo text default null
)
returns public.avisos_sat
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_aviso public.avisos_sat;
begin
  perform public.fn_autorizar_aviso_sat('ceros', null);
  if nullif(btrim(p_folio), '') is null or p_fecha is null then
    raise exception 'Indica el folio y la fecha de presentación' using errcode = '22023';
  end if;
  if p_archivo is not null and (
    split_part(p_archivo, '/', 2) <> 'ceros'
    or split_part(p_archivo, '/', 3) <> p_anio::text
    or split_part(p_archivo, '/', 4) <> lpad(p_mes::text, 2, '0')
    or not public.fn_puede_guardar_acuse_aviso_sat(p_archivo)
    or not exists (select 1 from storage.objects where bucket_id = 'expedientes' and name = p_archivo)
  ) then
    raise exception 'El PDF de acuse no corresponde al periodo' using errcode = '22023';
  end if;

  insert into public.avisos_sat (
    periodo_anio, periodo_mes, tipo_aviso, estatus, folio_acuse_sat,
    fecha_presentacion_sat, archivo_acuse_pdf_url, created_by, updated_by
  ) values (
    p_anio, p_mes, 'ceros', 'presentado', btrim(p_folio), p_fecha, p_archivo, auth.uid(), auth.uid()
  ) returning * into v_aviso;
  return v_aviso;
end;
$$;

create function public.fn_guardar_xml_aviso_sat(
  p_escritura_id uuid, p_archivo text, p_monto_uma numeric, p_tipo_aviso text
)
returns public.avisos_sat
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_escritura public.escrituras;
  v_aviso public.avisos_sat;
  v_fecha date;
begin
  perform public.fn_autorizar_aviso_sat('generar_xml', p_escritura_id);
  if p_escritura_id is null or p_tipo_aviso is null
    or p_tipo_aviso not in ('ordinario', '24_horas')
    or nullif(btrim(p_archivo), '') is null then
    raise exception 'Datos de exportación incompletos' using errcode = '22023';
  end if;

  -- Serializa la preparación de avisos de la misma escritura y conserva el historial.
  select * into v_escritura from public.escrituras where id = p_escritura_id for no key update;
  if not found then
    raise exception 'La escritura no está disponible' using errcode = '42501';
  end if;
  select * into v_aviso
  from public.avisos_sat
  where escritura_id = p_escritura_id and tipo_aviso = p_tipo_aviso
  order by created_at desc, id desc
  limit 1
  for update;

  if found then
    update public.avisos_sat
    set archivo_xml_nombre = p_archivo,
        estatus = case when estatus = 'pendiente' then 'xml_generado' else estatus end,
        updated_by = auth.uid()
    where id = v_aviso.id
    returning * into v_aviso;
  else
    perform public.fn_autorizar_aviso_sat('crear', p_escritura_id);
    v_fecha := coalesce(v_escritura.fecha_celebracion, current_date);

    insert into public.avisos_sat (
      escritura_id, periodo_anio, periodo_mes, tipo_aviso, estatus, archivo_xml_nombre,
      monto_operacion_mxn, monto_operacion_uma, created_by, updated_by
    ) values (
      p_escritura_id, extract(year from v_fecha), extract(month from v_fecha),
      p_tipo_aviso, 'xml_generado', p_archivo,
      coalesce(v_escritura.monto_operacion, 0), coalesce(p_monto_uma, 0), auth.uid(), auth.uid()
    ) returning * into v_aviso;
  end if;
  return v_aviso;
end;
$$;

create function public.fn_avisos_sat_para_xml_mensual(p_anio integer, p_mes integer)
returns setof public.v_avisos_sat_detalle
language plpgsql stable
set search_path = public, pg_temp
as $$
begin
  perform public.fn_autorizar_aviso_sat('generar_xml', null);
  return query
  select a.*
  from public.v_avisos_sat_detalle a
  where a.periodo_anio = p_anio and a.periodo_mes = p_mes
    and a.tipo_aviso = 'ordinario' and a.escritura_id is not null
    and public.fn_puede_operar_aviso_sat('generar_xml', a.escritura_id)
  order by a.created_at, a.id;
end;
$$;

-- El exportador solo usa los datos necesarios de los comparecientes de una
-- escritura autorizada, aun cuando su rol no pueda listar el padrón general.
create function public.fn_comparecientes_aviso_sat_para_xml(p_escritura_id uuid)
returns table (rol text, tipo_persona text, nombre text, primer_apellido text, segundo_apellido text, rfc text, curp text)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
begin
  if p_escritura_id is null then
    raise exception 'Indica una escritura' using errcode = '22023';
  end if;
  perform public.fn_autorizar_aviso_sat('generar_xml', p_escritura_id);
  return query
  select r.codigo, c.tipo_persona::text, coalesce(pm.razon_social, c.nombre), pf.primer_apellido, pf.segundo_apellido, c.rfc, pf.curp
  from public.escritura_comparecientes ec
  join public.comparecientes c on c.id = ec.compareciente_id
  left join public.roles_compareciente r on r.id = ec.rol_id
  left join public.compareciente_personas_fisicas pf on pf.compareciente_id = c.id
  left join public.compareciente_personas_morales pm on pm.compareciente_id = c.id
  where ec.escritura_id = p_escritura_id
  order by ec.created_at, ec.id;
end;
$$;

revoke execute on function public.fn_puede_operar_aviso_sat(text, uuid),
  public.fn_autorizar_aviso_sat(text, uuid), public.fn_puede_guardar_acuse_aviso_sat(text),
  public.fn_registrar_acuse_aviso_sat(uuid, text, date, text),
  public.fn_declarar_ceros_sat(integer, integer, text, date, text),
  public.fn_guardar_xml_aviso_sat(uuid, text, numeric, text),
  public.fn_avisos_sat_para_xml_mensual(integer, integer),
  public.fn_comparecientes_aviso_sat_para_xml(uuid) from public, anon;
grant execute on function public.fn_puede_operar_aviso_sat(text, uuid),
  public.fn_autorizar_aviso_sat(text, uuid), public.fn_puede_guardar_acuse_aviso_sat(text),
  public.fn_registrar_acuse_aviso_sat(uuid, text, date, text),
  public.fn_declarar_ceros_sat(integer, integer, text, date, text),
  public.fn_guardar_xml_aviso_sat(uuid, text, numeric, text),
  public.fn_avisos_sat_para_xml_mensual(integer, integer),
  public.fn_comparecientes_aviso_sat_para_xml(uuid) to authenticated;
