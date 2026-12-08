-- Copia nombre y rol del equipo a los metadatos de la cuenta (auth.users) para que las
-- plantillas de correo de Supabase puedan usar {{ .Data.nombre }} y {{ .Data.rol }}.
-- Aplicada en Supabase el 2026-12-08 (migración "sincronizar_nombre_rol_en_cuenta").
create or replace function public.sincronizar_datos_cuenta()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update auth.users
     set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
       || jsonb_build_object(
            'nombre', new.nombre,
            'rol', case new.rol when 'coordinador' then 'Coordinador' when 'staff' then 'Staff' else 'Voluntario' end
          )
   where id = new.user_id;
  return new;
end;
$$;

revoke execute on function public.sincronizar_datos_cuenta() from public, anon, authenticated;

drop trigger if exists equipo_sincronizar_cuenta on public.equipo;
create trigger equipo_sincronizar_cuenta
  after insert or update of nombre, rol on public.equipo
  for each row execute function public.sincronizar_datos_cuenta();

update public.equipo set nombre = nombre;
