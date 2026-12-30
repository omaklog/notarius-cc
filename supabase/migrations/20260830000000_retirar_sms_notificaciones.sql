-- Conservar las plantillas anteriores y sus referencias en la bitácora.
update public.plantillas_notificaciones
set activo = false, updated_at = now()
where canal = 'sms' and activo;

alter table public.plantillas_notificaciones
  add constraint plantillas_notificaciones_canal_activo_check
  check (not activo or canal in ('correo', 'whatsapp'));

-- Conservar los SMS registrados y evitar nuevas entradas o cambios a ese canal.
create function public.validar_canal_bitacora_notificaciones()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.canal = new.canal then
      return new;
    end if;

    if old.canal = 'sms' then
      raise exception using errcode = '23514',
        message = 'El canal de un SMS histórico no puede cambiar.';
    end if;
  end if;

  if new.canal = 'sms' then
    raise exception using errcode = '23514',
      message = 'SMS es un canal histórico de notificaciones.';
  end if;

  return new;
end;
$$;

create trigger validar_canal_bitacora_notificaciones
before insert or update of canal on public.notificaciones_bitacora
for each row execute function public.validar_canal_bitacora_notificaciones();
