-- El guardado del índice puede actualizar solo las páginas de una escritura.
-- WHEN se evalúa como el ejecutor del UPDATE, antes de entrar al disparador
-- de transición (que puede ser SECURITY DEFINER).
drop trigger trg_validar_transicion_escritura on public.escrituras;

create trigger trg_validar_transicion_escritura
before update on public.escrituras
for each row
when (not (
  current_user = 'postgres'
  and old.estatus = 'protocolizada'
  and coalesce(current_setting('notarius.foliado_escritura', true), '') = old.id::text
  and (to_jsonb(new) - array['pagina_inicial', 'pagina_final', 'updated_at'])
      = (to_jsonb(old) - array['pagina_inicial', 'pagina_final', 'updated_at'])
))
execute function public.fn_validar_transicion_escritura();

create function public.fn_guardar_foliado_indice(
  p_escritura uuid, p_pagina_inicial integer, p_pagina_final integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_estatus text;
  v_contexto text;
begin
  if p_pagina_inicial < 1 or p_pagina_final < 1 then
    raise exception 'Las páginas deben ser números enteros mayores que cero.' using errcode = '22023';
  end if;
  if p_pagina_final < p_pagina_inicial then
    raise exception 'La página final no puede ser menor a la página inicial.' using errcode = '22023';
  end if;

  if not public.fn_has_permiso('escrituras', 'ver', p_escritura)
     or not public.fn_has_permiso('escrituras', 'editar', p_escritura) then
    raise exception 'No tienes permiso para guardar el foliado de esta escritura.' using errcode = '42501';
  end if;

  select estatus into v_estatus from public.escrituras where id = p_escritura for update;
  if not found then
    raise exception 'No se encontró la escritura.' using errcode = '22023';
  end if;
  -- Revalidar el alcance después de adquirir el bloqueo.
  if not public.fn_has_permiso('escrituras', 'ver', p_escritura)
     or not public.fn_has_permiso('escrituras', 'editar', p_escritura) then
    raise exception 'No tienes permiso para guardar el foliado de esta escritura.' using errcode = '42501';
  end if;
  if v_estatus = 'anulada' then
    raise exception 'Una escritura anulada no puede modificarse.';
  end if;

  v_contexto := current_setting('notarius.foliado_escritura', true);
  perform set_config('notarius.foliado_escritura', p_escritura::text, true);
  update public.escrituras
    set pagina_inicial = p_pagina_inicial, pagina_final = p_pagina_final
    where id = p_escritura;
  perform set_config('notarius.foliado_escritura', coalesce(v_contexto, ''), true);
end
$$;

alter function public.fn_guardar_foliado_indice(uuid, integer, integer) owner to postgres;
revoke all on function public.fn_guardar_foliado_indice(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.fn_guardar_foliado_indice(uuid, integer, integer) to authenticated;
