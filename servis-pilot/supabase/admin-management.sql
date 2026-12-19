-- SQL Editor'de çalıştırın. Önce username-login.sql kurulmuş olmalı.
begin;
grant usage on schema public to service_role;
grant select on public.profiles, public.trips to service_role;
grant update (full_name, username) on public.profiles to service_role;
grant select, insert, update on public.employees, public.stops, public.routes,
  public.route_stops, public.vehicles, public.shifts to service_role;

create or replace function public.pilot_provision_user(
  uid uuid, uname text, fname text, user_role text, pno text, dept text
) returns void language plpgsql security definer set search_path='' as $$
declare existing public.employees;
begin
  if user_role not in ('admin','driver','employee') or uname !~ '^[a-z0-9._-]{3,32}$'
     or length(trim(fname))=0 then raise exception 'Geçersiz hesap'; end if;
  insert into public.profiles(id,username,full_name,role) values(uid,uname,fname,user_role);
  if user_role='employee' then
    if pno is null or length(trim(pno))=0 then raise exception 'Sicil gerekli'; end if;
    select * into existing from public.employees where personnel_no=pno for update;
    if found then
      if existing.profile_id is not null then raise exception 'Sicil zaten bir hesaba bağlı'; end if;
      update public.employees set profile_id=uid where id=existing.id;
    else
      insert into public.employees(personnel_no,profile_id,full_name,department)
      values(pno,uid,fname,coalesce(nullif(dept,''),'Pilot'));
    end if;
  end if;
end $$;
revoke all on function public.pilot_provision_user(uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.pilot_provision_user(uuid,text,text,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
