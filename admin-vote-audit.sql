begin;
create or replace function public.get_admin_vote_audit()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin' and status='approved') then
  raise exception 'Admin access required' using errcode='42501';
 end if;
 return jsonb_build_object(
  'candidates',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by position),'[]'::jsonb) from public.couple_qualification_candidates),
  'qualification',(select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'choices',choices)),'[]'::jsonb) from public.couple_qualification_ballots),
  'playoff',(select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'round',round,'choices',choices)),'[]'::jsonb) from public.couple_playoff_ballots)
 );
end;$$;
revoke all on function public.get_admin_vote_audit() from public,anon;
grant execute on function public.get_admin_vote_audit() to authenticated;
commit;

