\set ON_ERROR_STOP on
begin;
\ir fixtures/modulos_cumplimiento.sql

insert into public.expediente_documentos (
  id, entidad_tipo, entidad_id, categoria, archivo_nombre, archivo_path, mime_type,
  cotejado_contra_original, fecha_cotejo
)
values
  ('00600000-0000-0000-0000-000000000001', 'escritura', '01700000-0000-0000-0000-000000000011',
   'otro', 'adjunto.pdf', 'escrituras/prueba/adjunto.pdf', 'application/pdf', false, null),
  ('00600000-0000-0000-0000-000000000002', 'escritura', '01700000-0000-0000-0000-000000000011',
   'otro', 'cotejado.pdf', 'escrituras/prueba/cotejado.pdf', 'application/pdf', true, now()),
  ('00600000-0000-0000-0000-000000000003', 'compareciente', '01700000-0000-0000-0000-000000000011',
   'otro', 'vinculado.pdf', 'comparecientes/prueba/vinculado.pdf', 'application/pdf', false, null);

set local role authenticated;
set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000004';
do $$
begin
  begin
    perform public.fn_retirar_documento_expediente(
      '01700000-0000-0000-0000-000000000011', '00600000-0000-0000-0000-000000000001'
    );
    raise exception 'Una sesión sin permisos pudo eliminar un adjunto.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '01700000-0000-0000-0000-000000000001';
do $$
declare
  escritura constant uuid := '01700000-0000-0000-0000-000000000011';
  adjunto constant uuid := '00600000-0000-0000-0000-000000000001';
  protegido uuid;
begin
  if not exists (
    select 1 from public.v_expediente_escritura
    where escritura_id = escritura and documento_id = adjunto and puede_eliminar
  ) then
    raise exception 'El adjunto debe aparecer como eliminable para administración.';
  end if;

  foreach protegido in array array[
    '00600000-0000-0000-0000-000000000002'::uuid,
    '00600000-0000-0000-0000-000000000003'::uuid
  ] loop
    begin
      perform public.fn_retirar_documento_expediente(escritura, protegido);
      raise exception 'Se permitió eliminar un archivo protegido.';
    exception when raise_exception then
      if sqlerrm <> 'Este archivo no se puede eliminar del expediente.' then raise; end if;
    end;
  end loop;

  perform public.fn_retirar_documento_expediente(escritura, adjunto);
  perform public.fn_retirar_documento_expediente(escritura, adjunto);

  if exists (select 1 from public.v_expediente_escritura where documento_id = adjunto)
    or not exists (select 1 from public.expediente_documentos where id = adjunto) then
    raise exception 'El adjunto debe salir del listado y conservar su registro.';
  end if;
end;
$$;

reset role;
do $$
begin
  if not exists (
    select 1 from public.expediente_documentos_retirados
    where documento_id = '00600000-0000-0000-0000-000000000001'
      and retirado_por = '01700000-0000-0000-0000-000000000001'
  ) then
    raise exception 'La eliminación debe conservar el registro de auditoría.';
  end if;
end;
$$;
rollback;
