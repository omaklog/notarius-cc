-- Cargar dentro de una transacción de prueba, sobre el esquema y catálogos de la aplicación.
insert into auth.users (id, email, aud, role)
values
  ('01700000-0000-0000-0000-000000000001', 'administracion-017@example.test', 'authenticated', 'authenticated'),
  ('01700000-0000-0000-0000-000000000002', 'operacion-017@example.test', 'authenticated', 'authenticated'),
  ('01700000-0000-0000-0000-000000000003', 'auxiliar-017@example.test', 'authenticated', 'authenticated'),
  ('01700000-0000-0000-0000-000000000004', 'sin-perfil-017@example.test', 'authenticated', 'authenticated');

insert into public.profiles (id, nombre_completo, rol_id, activo)
select datos.id::uuid, datos.nombre, r.id, true
from (values
  ('01700000-0000-0000-0000-000000000001', 'Administración 017', 'Administrador'),
  ('01700000-0000-0000-0000-000000000002', 'Operación 017', 'Gestor'),
  ('01700000-0000-0000-0000-000000000003', 'Auxiliar 017', 'Auxiliar')
) datos(id, nombre, rol)
join public.roles r on r.nombre = datos.rol
on conflict (id) do update set
  nombre_completo = excluded.nombre_completo, rol_id = excluded.rol_id, activo = excluded.activo;

update public.profiles set activo = false
where id = '01700000-0000-0000-0000-000000000004';

insert into public.escrituras (id, instrumento, volumen, acto_juridico_id, objeto, responsable_id, created_by)
select datos.id::uuid, existente.maximo + datos.indice, 1,
       (select id from public.actos_juridicos order by id limit 1),
       'Validación de módulos', datos.responsable::uuid, datos.responsable::uuid
from (values
  ('01700000-0000-0000-0000-000000000011', 1, '01700000-0000-0000-0000-000000000003'),
  ('01700000-0000-0000-0000-000000000012', 2, '01700000-0000-0000-0000-000000000002')
) datos(id, indice, responsable)
cross join (select coalesce(max(instrumento), 0) as maximo from public.escrituras) existente;
