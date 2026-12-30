-- Retirar un archivo del expediente conserva el original y las referencias de otros módulos.
create table public.expediente_documentos_retirados (
  documento_id uuid primary key references public.expediente_documentos(id) on delete cascade,
  retirado_por uuid not null references public.profiles(id),
  retirado_at timestamptz not null default now()
);

alter table public.expediente_documentos_retirados enable row level security;
revoke all on public.expediente_documentos_retirados from anon, authenticated;

create function public.fn_retirar_documento_expediente(p_escritura_id uuid, p_documento_id uuid)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if p_escritura_id is null
    or not public.fn_has_permiso('escrituras', 'ver', p_escritura_id)
    or not public.fn_has_permiso('escrituras', 'editar', p_escritura_id)
  then
    raise exception 'No tienes permiso para editar este expediente.' using errcode = '42501';
  end if;

  perform 1
  from public.expediente_documentos d
  where d.id = p_documento_id
    and d.entidad_tipo = 'escritura'
    and d.entidad_id = p_escritura_id
    and not d.cotejado_contra_original
    and d.fecha_cotejo is null
  for update;

  if not found then
    raise exception 'Este archivo no se puede eliminar del expediente.';
  end if;

  insert into public.expediente_documentos_retirados (documento_id, retirado_por)
  values (p_documento_id, auth.uid())
  on conflict (documento_id) do nothing;
end;
$$;

revoke execute on function public.fn_retirar_documento_expediente(uuid, uuid) from public, anon;
grant execute on function public.fn_retirar_documento_expediente(uuid, uuid) to authenticated;

create or replace view public.v_expediente_escritura as
select
  d.id as documento_id,
  d.entidad_tipo,
  d.entidad_id,
  d.tipo_documento_id,
  td.codigo as tipo_documento_codigo,
  td.nombre as tipo_documento_nombre,
  d.categoria,
  d.lado,
  d.archivo_nombre,
  d.archivo_path,
  d.mime_type,
  d.size_bytes,
  d.cotejado_contra_original,
  d.tipo_documento_exhibido,
  d.cotejado_por,
  p_cot.nombre_completo as cotejador_nombre,
  d.fecha_cotejo,
  d.notas_cotejo,
  d.metadata,
  d.created_at,
  e.id as escritura_id,
  'escritura' as origen_documento,
  null::uuid as compareciente_id,
  null::text as compareciente_nombre,
  (
    not d.cotejado_contra_original
    and d.fecha_cotejo is null
    and public.fn_has_permiso('escrituras', 'ver', e.id)
    and public.fn_has_permiso('escrituras', 'editar', e.id)
  ) as puede_eliminar
from public.expediente_documentos d
join public.escrituras e on d.entidad_id = e.id and d.entidad_tipo = 'escritura'
left join public.cat_tipos_documento_notarial td on d.tipo_documento_id = td.id
left join public.profiles p_cot on d.cotejado_por = p_cot.id
where not exists (
  select 1
  from public.expediente_documentos_retirados r
  where r.documento_id = d.id
)

union all

select
  d.id as documento_id,
  d.entidad_tipo,
  d.entidad_id,
  d.tipo_documento_id,
  td.codigo as tipo_documento_codigo,
  td.nombre as tipo_documento_nombre,
  d.categoria,
  d.lado,
  d.archivo_nombre,
  d.archivo_path,
  d.mime_type,
  d.size_bytes,
  d.cotejado_contra_original,
  d.tipo_documento_exhibido,
  d.cotejado_por,
  p_cot.nombre_completo as cotejador_nombre,
  d.fecha_cotejo,
  d.notas_cotejo,
  d.metadata,
  d.created_at,
  ec.escritura_id,
  'compareciente' as origen_documento,
  c.id as compareciente_id,
  coalesce(trim(pf.nombres || ' ' || pf.primer_apellido || ' ' || coalesce(pf.segundo_apellido, '')), pm.razon_social) as compareciente_nombre,
  false as puede_eliminar
from public.expediente_documentos d
join public.comparecientes c on d.entidad_id = c.id and d.entidad_tipo = 'compareciente'
join public.escritura_comparecientes ec on ec.compareciente_id = c.id
left join public.cat_tipos_documento_notarial td on d.tipo_documento_id = td.id
left join public.profiles p_cot on d.cotejado_por = p_cot.id
left join public.compareciente_personas_fisicas pf on pf.compareciente_id = c.id
left join public.compareciente_personas_morales pm on pm.compareciente_id = c.id;
