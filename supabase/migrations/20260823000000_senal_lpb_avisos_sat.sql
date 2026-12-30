-- Señal de LPB para Avisos. El historial de PLD se consulta internamente
-- aunque PLD esté desactivado; el consumidor no recibe datos del cotejo.
create function public.fn_senal_lpb_aviso_sat(p_escritura_id uuid)
returns text
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_lista_id uuid;
begin
  if p_escritura_id is null then
    raise exception 'Indica una escritura' using errcode = '22023';
  end if;
  perform public.fn_autorizar_aviso_sat('ver', p_escritura_id);
  if not exists (select 1 from public.escrituras where id = p_escritura_id) then
    raise exception 'La escritura no está disponible' using errcode = '42501';
  end if;

  select id into v_lista_id from public.pld_listas_catalogo where codigo = 'lpb_uif';
  if exists (
    select 1 from public.pld_consultas
    where escritura_id = p_escritura_id and lista_id = v_lista_id
      and resultado = 'coincidencia_bloqueante'
  ) then
    return 'coincidencia_confirmada';
  end if;

  if not exists (select 1 from public.escritura_comparecientes where escritura_id = p_escritura_id)
    or exists (
      select 1 from public.escritura_comparecientes ec
      where ec.escritura_id = p_escritura_id
        and not exists (
          select 1 from public.pld_consultas c
          where c.escritura_id = ec.escritura_id
            and c.compareciente_id = ec.compareciente_id
            and c.lista_id = v_lista_id
            and c.resultado in ('limpio', 'falso_positivo')
            and c.consulta_original_fecha >= now() - interval '90 days'
        )
    ) then
    return 'pendiente_evaluacion';
  end if;
  return 'evaluada_sin_coincidencia';
end;
$$;

revoke execute on function public.fn_senal_lpb_aviso_sat(uuid) from public, anon;
grant execute on function public.fn_senal_lpb_aviso_sat(uuid) to authenticated;
