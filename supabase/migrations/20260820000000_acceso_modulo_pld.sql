-- Disponibilidad, permisos por acción y alcance de la escritura en PLD.
create function public.fn_pld_permitido(p_accion text, p_escritura_id uuid)
returns boolean language sql stable
set search_path = public, pg_temp as $$
  select p_escritura_id is not null
    and coalesce(public.fn_modulo_cumplimiento_activo('pld'), false)
    and public.fn_has_permiso('escrituras', 'ver', p_escritura_id)
    and public.fn_has_permiso('pld', p_accion, p_escritura_id);
$$;

revoke execute on function public.fn_pld_permitido(text, uuid) from public, anon;
grant execute on function public.fn_pld_permitido(text, uuid) to authenticated, service_role;

drop policy pld_listas_select_all on public.pld_listas_catalogo;
drop policy pld_listas_admin_all on public.pld_listas_catalogo;
revoke select on public.pld_listas_catalogo from anon;
create policy pld_listas_select on public.pld_listas_catalogo
  for select to authenticated using (
    public.fn_modulo_cumplimiento_activo('pld')
    and exists (
      select 1 from public.fn_mis_permisos() p
      where p.modulo = 'pld' and p.accion = 'ver'
    )
  );
create policy pld_listas_admin on public.pld_listas_catalogo
  for all to authenticated
  using (public.fn_modulo_cumplimiento_activo('pld') and public.fn_has_permiso('administracion', 'acceso'))
  with check (public.fn_modulo_cumplimiento_activo('pld') and public.fn_has_permiso('administracion', 'acceso'));

drop policy pld_consultas_select on public.pld_consultas;
drop policy pld_consultas_write on public.pld_consultas;
drop policy pld_evaluaciones_select on public.pld_evaluaciones_escritura;
drop policy pld_evaluaciones_write on public.pld_evaluaciones_escritura;
drop policy pld_pep_select on public.pld_pep_diligencias;
drop policy pld_pep_write on public.pld_pep_diligencias;

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['pld_consultas', 'pld_evaluaciones_escritura', 'pld_pep_diligencias'] loop
    execute format('create policy pld_ver on public.%I for select to authenticated
      using (public.fn_pld_permitido(''ver'', escritura_id))', v_tabla);
    execute format('create policy pld_crear on public.%I for insert to authenticated
      with check (public.fn_pld_permitido(''crear'', escritura_id))', v_tabla);
    execute format('create policy pld_editar on public.%I for update to authenticated
      using (public.fn_pld_permitido(''editar'', escritura_id))
      with check (public.fn_pld_permitido(''editar'', escritura_id))', v_tabla);
    execute format('create policy pld_eliminar on public.%I for delete to authenticated
      using (public.fn_pld_permitido(''eliminar'', escritura_id))', v_tabla);
  end loop;
end;
$$;

alter policy pld_eliminar on public.pld_consultas using (
  public.fn_pld_permitido('eliminar', escritura_id)
  and (resultado <> 'coincidencia_bloqueante' or public.fn_pld_permitido('levantar_bloqueo', escritura_id))
);

-- Los dictámenes reutilizados provienen de la función autorizada. Los cotejos
-- directos solo pueden referir archivos ubicados dentro de su escritura.
create function public.fn_pld_escritura_de_objeto(p_nombre text)
returns uuid language sql immutable strict
set search_path = public, pg_temp as $$
  select case
    when split_part(p_nombre, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_nombre, '/', 1)::uuid
  end;
$$;

create function public.fn_pld_ruta_de_escritura(p_ruta text, p_escritura_id uuid)
returns boolean language sql immutable
set search_path = public, pg_temp as $$
  select p_ruta is null or coalesce(
    split_part(p_ruta, '/', 1) in ('pld-evidencias', 'evidencias-pld')
    and public.fn_pld_escritura_de_objeto(substr(p_ruta, strpos(p_ruta, '/') + 1)) = p_escritura_id,
    false
  );
$$;

create function public.fn_pld_validar_cotejo_directo()
returns trigger language plpgsql
set search_path = public, pg_temp as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.escritura_origen_id is not null or new.metodo = 'reutilizado_asistido' then
      raise exception 'La reutilización de un cotejo requiere una operación autorizada.' using errcode = '42501';
    end if;
    if not public.fn_pld_ruta_de_escritura(new.evidencia_storage_path, new.escritura_id)
      or not public.fn_pld_ruta_de_escritura(new.documento_contraste_path, new.escritura_id) then
      raise exception 'La evidencia debe pertenecer a la escritura del cotejo.' using errcode = '42501';
    end if;
  else
    if new.escritura_id is distinct from old.escritura_id
      or new.compareciente_id is distinct from old.compareciente_id
      or new.lista_id is distinct from old.lista_id
      or new.escritura_origen_id is distinct from old.escritura_origen_id
      or (new.metodo = 'reutilizado_asistido' and new.metodo is distinct from old.metodo) then
      raise exception 'No se puede reasignar un cotejo directamente.' using errcode = '42501';
    end if;
    if (new.evidencia_storage_path is distinct from old.evidencia_storage_path
        and not public.fn_pld_ruta_de_escritura(new.evidencia_storage_path, new.escritura_id))
      or (new.documento_contraste_path is distinct from old.documento_contraste_path
        and not public.fn_pld_ruta_de_escritura(new.documento_contraste_path, new.escritura_id)) then
      raise exception 'La evidencia debe pertenecer a la escritura del cotejo.' using errcode = '42501';
    end if;
    if old.resultado = 'coincidencia_bloqueante' and new.resultado is distinct from old.resultado
      and not public.fn_pld_permitido('levantar_bloqueo', old.escritura_id) then
      raise exception 'No tienes permiso para levantar un bloqueo PLD.' using errcode = '42501';
    end if;
  end if;

  if not exists (
    select 1 from public.escritura_comparecientes ec
    where ec.escritura_id = new.escritura_id and ec.compareciente_id = new.compareciente_id
  ) then
    raise exception 'El compareciente debe estar vinculado a la escritura.' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger pld_validar_cotejo_directo before insert or update on public.pld_consultas
  for each row execute function public.fn_pld_validar_cotejo_directo();

create function public.fn_pld_validar_diligencia_directa()
returns trigger language plpgsql
set search_path = public, pg_temp as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if not public.fn_pld_ruta_de_escritura(new.documento_soporte_path, new.escritura_id) then
    raise exception 'La evidencia debe pertenecer a la escritura de la diligencia.' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if new.aprobado or new.aprobado_por is not null
      or new.fecha_aprobacion is not null or new.notas_aprobacion is not null then
      raise exception 'La aprobación de la diligencia requiere una operación autorizada.' using errcode = '42501';
    end if;
  elsif new.escritura_id is distinct from old.escritura_id
    or new.compareciente_id is distinct from old.compareciente_id
    or row(new.aprobado, new.aprobado_por, new.fecha_aprobacion, new.notas_aprobacion)
      is distinct from row(old.aprobado, old.aprobado_por, old.fecha_aprobacion, old.notas_aprobacion) then
    raise exception 'La aprobación de la diligencia requiere una operación autorizada.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.escritura_comparecientes ec
    where ec.escritura_id = new.escritura_id and ec.compareciente_id = new.compareciente_id
  ) then
    raise exception 'El compareciente debe estar vinculado a la escritura.' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger pld_validar_diligencia_directa before insert or update on public.pld_pep_diligencias
  for each row execute function public.fn_pld_validar_diligencia_directa();

drop policy if exists evidencias_pld_all_authenticated on storage.objects;
drop policy if exists pld_evidencias_all_authenticated on storage.objects;

create policy pld_evidencias_ver on storage.objects
  for select to authenticated using (
    bucket_id in ('pld-evidencias', 'evidencias-pld')
    and public.fn_modulo_cumplimiento_activo('pld')
    and (
      public.fn_pld_permitido('ver', public.fn_pld_escritura_de_objeto(name))
      or exists (
        select 1 from public.pld_consultas c
        where c.escritura_origen_id is not null
          and concat(storage.objects.bucket_id, '/', storage.objects.name)
            in (c.evidencia_storage_path, c.documento_contraste_path)
      )
    )
  );
create policy pld_evidencias_crear on storage.objects
  for insert to authenticated with check (
    bucket_id in ('pld-evidencias', 'evidencias-pld')
    and public.fn_pld_escritura_de_objeto(name) is not null
    and public.fn_pld_permitido('crear', public.fn_pld_escritura_de_objeto(name))
  );
create policy pld_evidencias_editar on storage.objects
  for update to authenticated using (
    bucket_id in ('pld-evidencias', 'evidencias-pld')
    and public.fn_pld_escritura_de_objeto(name) is not null
    and public.fn_pld_permitido('editar', public.fn_pld_escritura_de_objeto(name))
  ) with check (
    bucket_id in ('pld-evidencias', 'evidencias-pld')
    and public.fn_pld_escritura_de_objeto(name) is not null
    and public.fn_pld_permitido('editar', public.fn_pld_escritura_de_objeto(name))
  );
create policy pld_evidencias_eliminar on storage.objects
  for delete to authenticated using (
    bucket_id in ('pld-evidencias', 'evidencias-pld')
    and public.fn_pld_escritura_de_objeto(name) is not null
    and public.fn_pld_permitido('eliminar', public.fn_pld_escritura_de_objeto(name))
  );

-- La evaluación consolidada interna se mantiene disponible para el cálculo SQL.
-- Solo su nueva entrada autorizada forma parte de la API operativa.
alter function public.fn_evaluar_pld_escritura(uuid) rename to fn_evaluar_pld_escritura_interna;
revoke execute on function public.fn_evaluar_pld_escritura_interna(uuid) from public, anon, authenticated, service_role;

create function public.fn_evaluar_pld_escritura(p_escritura_id uuid)
returns public.pld_evaluaciones_escritura language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if public.fn_modulo_cumplimiento_activo('pld') is not true then
    raise exception 'El módulo está desactivado para esta notaría.' using errcode = '42501';
  end if;
  if p_escritura_id is null or not (
    public.fn_pld_permitido('crear', p_escritura_id)
    or public.fn_pld_permitido('editar', p_escritura_id)
  ) then
    raise exception 'No tienes permiso para operar Cumplimiento PLD en esta escritura.' using errcode = '42501';
  end if;
  return public.fn_evaluar_pld_escritura_interna(p_escritura_id);
end;
$$;

-- Solo se puede reutilizar un origen visible con cotejos vigentes completos.
create function public.fn_pld_origen_reutilizable(p_compareciente_id uuid, p_escritura_origen_id uuid)
returns boolean language sql stable
set search_path = public, pg_temp as $$
  select public.fn_pld_permitido('ver', p_escritura_origen_id)
    and exists (select 1 from public.pld_listas_catalogo l where l.activo)
    and not exists (
      select 1 from public.pld_consultas c
      where c.escritura_id = p_escritura_origen_id and c.compareciente_id = p_compareciente_id
        and c.resultado = 'coincidencia_bloqueante'
    )
    and not exists (
      select 1 from public.pld_listas_catalogo l
      where l.activo and not exists (
        select 1 from public.pld_consultas c
        where c.escritura_id = p_escritura_origen_id and c.compareciente_id = p_compareciente_id
          and c.lista_id = l.id and c.resultado in ('limpio', 'falso_positivo')
          and c.consulta_original_fecha >= now() - interval '90 days'
      )
    );
$$;

revoke execute on function public.fn_pld_origen_reutilizable(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function public.fn_obtener_screening_vigente(
  p_compareciente_id uuid, p_escritura_id_actual uuid
) returns jsonb language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_rec record;
begin
  if public.fn_modulo_cumplimiento_activo('pld') is not true then
    raise exception 'El módulo está desactivado para esta notaría.' using errcode = '42501';
  end if;
  if p_escritura_id_actual is null or not public.fn_pld_permitido('ver', p_escritura_id_actual)
    or not exists (
      select 1 from public.escritura_comparecientes ec
      where ec.escritura_id = p_escritura_id_actual and ec.compareciente_id = p_compareciente_id
    ) then
    raise exception 'No tienes permiso para operar Cumplimiento PLD en esta escritura.' using errcode = '42501';
  end if;

  select c.escritura_id, e.instrumento, max(c.consulta_original_fecha) as ultima_fecha
  into v_rec
  from public.pld_consultas c
  join public.escrituras e on e.id = c.escritura_id
  join public.pld_listas_catalogo l on l.id = c.lista_id and l.activo
  where c.compareciente_id = p_compareciente_id and c.escritura_id <> p_escritura_id_actual
    and public.fn_pld_origen_reutilizable(p_compareciente_id, c.escritura_id)
  group by c.escritura_id, e.instrumento
  order by max(c.consulta_original_fecha) desc
  limit 1;

  if not found then
    return jsonb_build_object('encontrado', false);
  end if;

  return jsonb_build_object(
    'encontrado', true, 'escritura_origen_id', v_rec.escritura_id, 'instrumento', v_rec.instrumento,
    'fecha', v_rec.ultima_fecha, 'dias_antiguedad', extract(day from now() - v_rec.ultima_fecha)::int,
    'dias_restantes', 90 - extract(day from now() - v_rec.ultima_fecha)::int
  );
end;
$$;

create or replace function public.fn_importar_screening_pld(
  p_escritura_destino_id uuid, p_compareciente_id uuid, p_escritura_origen_id uuid
) returns setof public.pld_consultas language plpgsql security definer
set search_path = public, pg_temp as $$
begin
  if public.fn_modulo_cumplimiento_activo('pld') is not true then
    raise exception 'El módulo está desactivado para esta notaría.' using errcode = '42501';
  end if;
  if p_escritura_destino_id is null or p_escritura_origen_id is null
    or p_escritura_destino_id = p_escritura_origen_id
    or not public.fn_pld_permitido('crear', p_escritura_destino_id)
    or not public.fn_pld_origen_reutilizable(p_compareciente_id, p_escritura_origen_id)
    or not exists (
      select 1 from public.escritura_comparecientes ec
      where ec.escritura_id = p_escritura_destino_id and ec.compareciente_id = p_compareciente_id
    ) then
    raise exception 'No se puede reutilizar el cotejo en esta escritura.' using errcode = '42501';
  end if;

  return query
  insert into public.pld_consultas (
    escritura_id, compareciente_id, lista_id, metodo, resultado,
    evidencia_storage_path, evidencia_nombre_original, evidencia_hash, evidencia_size,
    justificacion_descarte, documento_contraste_path, notas, consulta_original_fecha,
    escritura_origen_id, created_by
  )
  select p_escritura_destino_id, p_compareciente_id, c.lista_id, 'reutilizado_asistido', c.resultado,
    c.evidencia_storage_path, c.evidencia_nombre_original, c.evidencia_hash, c.evidencia_size,
    c.justificacion_descarte, c.documento_contraste_path,
    concat('Dictamen importado de instrumento previo (origen: ', p_escritura_origen_id, ')'),
    c.consulta_original_fecha, p_escritura_origen_id, auth.uid()
  from public.pld_consultas c
  join public.pld_listas_catalogo l on l.id = c.lista_id and l.activo
  where c.escritura_id = p_escritura_origen_id and c.compareciente_id = p_compareciente_id
  on conflict (escritura_id, compareciente_id, lista_id) do nothing
  returning *;
end;
$$;

create or replace function public.fn_aprobar_diligencia_pep(p_diligencia_id uuid, p_notas text)
returns public.pld_pep_diligencias language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_res public.pld_pep_diligencias;
begin
  if public.fn_modulo_cumplimiento_activo('pld') is not true then
    raise exception 'El módulo está desactivado para esta notaría.' using errcode = '42501';
  end if;

  update public.pld_pep_diligencias d
  set aprobado = true, aprobado_por = auth.uid(), fecha_aprobacion = now(), notas_aprobacion = p_notas
  where d.id = p_diligencia_id and public.fn_pld_permitido('levantar_bloqueo', d.escritura_id)
  returning d.* into v_res;

  if not found then
    raise exception 'No tienes permiso para aprobar esta diligencia PEP.' using errcode = '42501';
  end if;
  return v_res;
end;
$$;

revoke execute on function public.fn_evaluar_pld_escritura(uuid),
  public.fn_obtener_screening_vigente(uuid, uuid), public.fn_importar_screening_pld(uuid, uuid, uuid),
  public.fn_aprobar_diligencia_pep(uuid, text) from public, anon;
grant execute on function public.fn_evaluar_pld_escritura(uuid),
  public.fn_obtener_screening_vigente(uuid, uuid), public.fn_importar_screening_pld(uuid, uuid, uuid),
  public.fn_aprobar_diligencia_pep(uuid, text) to authenticated;
