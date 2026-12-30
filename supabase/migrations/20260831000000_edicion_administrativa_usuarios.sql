-- Mantiene nombre_completo NOT NULL y representa un nombre omitido con texto vacío.
create or replace function public.fn_handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nombre_completo, rol_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    (select id from public.roles where es_predeterminado_invitacion limit 1)
  );

  return new;
end;
$$;

-- La edición llega por los metadatos reservados a Auth Admin. El nombre y el
-- correo cambian en la misma transacción, incluso si el nuevo correo está ocupado.
create function public.fn_aplicar_edicion_administrativa_usuario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles
    set nombre_completo = new.raw_app_meta_data #>> '{notarius_profile_edit,name}'
    where id = new.id
      and nombre_completo is distinct from (new.raw_app_meta_data #>> '{notarius_profile_edit,name}');

  if not exists (select 1 from public.profiles where id = new.id) then
    raise exception 'El usuario no tiene perfil';
  end if;

  return new;
end;
$$;

revoke all on function public.fn_aplicar_edicion_administrativa_usuario() from public, anon, authenticated;

create trigger on_auth_user_admin_profile_edit
after update of raw_app_meta_data on auth.users
for each row
when (
  (old.raw_app_meta_data -> 'notarius_profile_edit') is distinct from
  (new.raw_app_meta_data -> 'notarius_profile_edit')
  and jsonb_typeof(new.raw_app_meta_data #> '{notarius_profile_edit,name}') = 'string'
)
execute function public.fn_aplicar_edicion_administrativa_usuario();

create function public.fn_admin_listar_usuarios()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.fn_has_permiso('administracion', 'acceso') then
    raise exception 'Acceso restringido' using errcode = '42501';
  end if;

  return (
    select coalesce(jsonb_agg(to_jsonb(usuarios) order by usuarios.nombre_completo, usuarios.email), '[]'::jsonb)
    from (
      select p.id, p.activo, p.rol_id, u.email,
        case
          -- Las altas antiguas sin nombre copiaban el correo al campo de perfil.
          when p.nombre_completo = u.email
            and (u.raw_user_meta_data ->> 'full_name') is null
            and (u.raw_app_meta_data -> 'notarius_profile_edit') is null
          then '' else p.nombre_completo
        end as nombre_completo
      from public.profiles p
      join auth.users u on u.id = p.id
    ) usuarios
  );
end;
$$;

revoke all on function public.fn_admin_listar_usuarios() from public, anon;
grant execute on function public.fn_admin_listar_usuarios() to authenticated;
