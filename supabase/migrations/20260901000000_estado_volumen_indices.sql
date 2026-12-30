-- El índice agrupa el tomo por escrituras.volumen en esta base de una notaría.
-- Un tomo puede contener escrituras de varios años.
create index if not exists idx_escrituras_volumen on public.escrituras (volumen);

create table public.estados_volumen_indices (
  volumen integer primary key,
  cerrado boolean not null,
  version integer not null check (version > 0)
);

alter table public.estados_volumen_indices enable row level security;
revoke all on public.estados_volumen_indices from public, anon, authenticated;
grant select on public.estados_volumen_indices to authenticated;

create policy estados_volumen_indices_lectura on public.estados_volumen_indices
  for select to authenticated
  using (exists (select 1 from public.escrituras e where e.volumen = estados_volumen_indices.volumen));

create view public.v_volumenes_indices
with (security_invoker = true) as
select
  e.volumen,
  array_agg(distinct e.anio order by e.anio desc) as anios,
  count(*)::integer as total_escrituras,
  min(e.instrumento) as instrumento_desde,
  max(e.instrumento) as instrumento_hasta,
  (count(*) filter (where e.pagina_inicial is not null and e.pagina_final is not null))::integer as escrituras_foliadas,
  coalesce(s.cerrado, false) as cerrado,
  coalesce(s.version, 0) as version
from public.escrituras e
left join public.estados_volumen_indices s on s.volumen = e.volumen
group by e.volumen, s.cerrado, s.version;

revoke all on public.v_volumenes_indices from public, anon, authenticated;
grant select on public.v_volumenes_indices to authenticated;

create function public.fn_puede_gestionar_estado_volumen() returns boolean
language sql stable set search_path = ''
as $$
  select public.fn_has_permiso('reportes', 'ver_operativos')
     and public.fn_has_permiso('escrituras', 'ver')
     and public.fn_has_permiso('escrituras', 'editar')
$$;

create function public.fn_cambiar_estado_volumen(
  p_volumen integer, p_cerrado boolean, p_version integer
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  estado public.estados_volumen_indices%rowtype;
begin
  if not public.fn_puede_gestionar_estado_volumen() then
    raise exception 'No tienes permiso para cambiar el estado de un volumen.' using errcode = '42501';
  end if;

  if p_cerrado is null or p_version is null or p_version < 0
    or not exists (select 1 from public.escrituras where volumen = p_volumen) then
    raise exception 'El volumen o el estado solicitado no es válido.' using errcode = '22023';
  end if;

  if p_version = 0 and p_cerrado then
    insert into public.estados_volumen_indices (volumen, cerrado, version)
      values (p_volumen, true, 1)
      on conflict (volumen) do nothing
      returning * into estado;
    if found then return estado.version; end if;
  end if;

  select * into estado
    from public.estados_volumen_indices
    where volumen = p_volumen
    for update;

  if not found and p_version = 0 and not p_cerrado then return 0; end if;

  if estado.cerrado = p_cerrado and p_version in (estado.version, estado.version - 1) then
    return estado.version;
  end if;

  if estado.version is distinct from p_version then
    raise exception 'El estado cambió. Revisa el volumen antes de intentarlo de nuevo.' using errcode = 'PT409';
  end if;

  update public.estados_volumen_indices
    set cerrado = p_cerrado, version = version + 1
    where volumen = p_volumen
    returning version into estado.version;
  return estado.version;
end
$$;

revoke all on function public.fn_puede_gestionar_estado_volumen() from public, anon, authenticated;
revoke all on function public.fn_cambiar_estado_volumen(integer, boolean, integer) from public, anon, authenticated;
grant execute on function public.fn_puede_gestionar_estado_volumen() to authenticated;
grant execute on function public.fn_cambiar_estado_volumen(integer, boolean, integer) to authenticated;
