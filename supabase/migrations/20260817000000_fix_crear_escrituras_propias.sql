-- Para un alta, el responsable se toma de la fila nueva, que aún no existe
-- en escrituras. Los permisos sobre filas existentes conservan su firma.
create or replace function public.fn_has_permiso (
  p_modulo text,
  p_accion text,
  p_escritura_id uuid,
  p_responsable_nuevo uuid
) returns boolean language plpgsql security definer
set search_path = public, pg_temp as $$
declare
  v_alcance text;
  v_requiere_alcance boolean;
begin
  select rp.alcance, p.requiere_alcance
    into v_alcance, v_requiere_alcance
  from public.profiles pr
  join public.rol_permisos rp on rp.rol_id = pr.rol_id
  join public.permisos p on p.id = rp.permiso_id
  where pr.id = auth.uid()
    and p.modulo = p_modulo
    and p.accion = p_accion
    and pr.activo = true
  limit 1;

  if not found then
    return false;
  end if;

  if not v_requiere_alcance or v_alcance = 'todas' then
    return true;
  end if;

  if p_escritura_id is null then
    return coalesce(v_alcance = 'propias', false)
      and p_modulo = 'escrituras' and p_accion = 'crear'
      and coalesce(p_responsable_nuevo = auth.uid(), false);
  end if;

  if to_regclass('public.escrituras') is null then
    return false;
  end if;

  return exists (
    select 1 from public.escrituras e
    where e.id = p_escritura_id
      and e.responsable_id = auth.uid()
  );
end;
$$;

create or replace function public.fn_has_permiso (
  p_modulo text,
  p_accion text,
  p_escritura_id uuid default null
) returns boolean language sql security definer
set search_path = public, pg_temp as $$
  select public.fn_has_permiso(p_modulo, p_accion, p_escritura_id, null::uuid);
$$;

alter policy "escrituras_insert" on public.escrituras
with check (
  public.fn_has_permiso(
    'escrituras', 'crear', null::uuid,
    case when created_by = (select auth.uid()) then responsable_id end
  )
);
