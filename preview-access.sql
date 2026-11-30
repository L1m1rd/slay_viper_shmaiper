begin;
create or replace function public.require_award_admin_during_preview()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not exists(
  select 1 from public.profiles where id=auth.uid() and role='admin' and status='approved'
 ) then
  raise exception 'Голосование пока закрыто. 1 декабря.' using errcode='42501';
 end if;
 if TG_OP='DELETE' then return OLD;end if;
 return NEW;
end;$$;
revoke all on function public.require_award_admin_during_preview() from public;
do $$
declare target text;
begin
 foreach target in array array['votes','couple_playoff_ballots','couple_qualification_ballots'] loop
  if not exists(select 1 from pg_trigger where tgrelid=('public.'||target)::regclass and tgname='award_preview_admin_only') then
   execute format('create trigger award_preview_admin_only before insert or update or delete on public.%I for each row execute function public.require_award_admin_during_preview()',target);
  end if;
 end loop;
end;$$;
commit;

