-- Jerarquía de roles del panel: coordinador (3) > staff (2) > voluntario (1)
-- · Coordinador: edita todo y gestiona a todo el equipo (invitar, cambiar roles, quitar acceso).
-- · Staff: edita los datos (es_admin) pero solo puede invitar o quitar voluntarios.
-- · Voluntario: consulta y registra batas. Nadie puede cambiar su propio rol.
-- Aplicada en Supabase el 2026-12-08 (migración "jerarquia_roles").

create or replace function public.nivel_rol(p_rol text)
returns int language sql immutable set search_path = ''
as $$ select case p_rol when 'coordinador' then 3 when 'staff' then 2 when 'voluntario' then 1 else 0 end $$;

create or replace function public.puede_gestionar(p_user uuid, p_rol text default null)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  v_mio int;
  v_destino int;
begin
  select public.nivel_rol(rol) into v_mio from public.equipo where user_id = (select auth.uid());
  v_mio := coalesce(v_mio, 0);
  if v_mio < 2 then return false; end if;
  if p_user is not null and p_user = (select auth.uid()) then return false; end if;
  if p_rol is not null and public.nivel_rol(p_rol) = 0 then return false; end if;
  select public.nivel_rol(rol) into v_destino from public.equipo where user_id = p_user;
  v_destino := coalesce(v_destino, 0);
  if v_mio = 3 then return true; end if;
  return v_destino < v_mio and (p_rol is null or public.nivel_rol(p_rol) < v_mio);
end;
$$;

-- cambiar_rol, quitar_miembro y agregar_miembro llaman a puede_gestionar() antes de tocar la tabla.
-- (ver definición completa en Supabase: Database → Functions)

revoke insert, update, delete on public.equipo from anon, authenticated;
revoke execute on function public.puede_gestionar(uuid, text) from public, anon;
grant execute on function public.puede_gestionar(uuid, text) to authenticated, service_role;
