-- CLEANOL ECO SERVICE: role Super Administrateur et privilèges globaux
alter type public.app_role add value if not exists 'super_admin';

create or replace function public.is_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    public.current_app_role() = 'super_admin'::public.app_role
    or public.current_app_role() = any(roles),
    false
  )
$$;

create or replace function public.guard_super_admin_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  remaining integer;
begin
  if auth.uid() is not null then
    if (old.role = 'super_admin' or new.role = 'super_admin')
       and public.current_app_role() <> 'super_admin'::public.app_role then
      raise exception 'Seul le Super Administrateur peut modifier ce niveau';
    end if;
    if old.role = 'super_admin' and old.is_active
       and (new.role <> 'super_admin' or not new.is_active) then
      select count(*) into remaining from public.profiles
      where role = 'super_admin' and is_active and id <> old.id;
      if remaining = 0 then
        raise exception 'Impossible de désactiver le dernier Super Administrateur';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_super_admin_guard on public.profiles;
create trigger trg_super_admin_guard
before update on public.profiles
for each row execute function public.guard_super_admin_update();

-- Le compte propriétaire de l'installation reçoit le rôle supérieur.
update public.profiles
set role = 'super_admin'::public.app_role, is_active = true
where id = 'd7446dc1-7e70-45a1-96b0-9628bb70b98c';
