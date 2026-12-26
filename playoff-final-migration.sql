-- SLAY AWARD 2026: close the semifinal on the current approved ballots
-- and open a separate final ballot. Run in Supabase SQL Editor as project owner.
-- Atomic: if any semifinal match is tied or has zero votes, nothing changes.
-- This does not erase semifinal ballots or overwrite completed rounds.
begin;

create or replace function public.save_couple_playoff_ballot(selected jsonb, expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare
 state_row public.couple_playoff_state;
 match_row public.couple_playoff_matches;
 voter uuid:=auth.uid();
begin
 if voter is null or not exists(select 1 from public.profiles where id=voter and role='user' and status='approved') then
  raise exception 'Only approved participants may vote' using errcode='42501';
 end if;
 select * into state_row from public.couple_playoff_state where id for share;
 if state_row.active_round not in (2,3) then raise exception 'Voting is available in semifinal and final only'; end if;
 if exists(
   select 1 from public.couple_playoff_matches q
   left join public.couple_playoff_matches a on a.round=q.round-1 and a.slot=q.slot*2
   left join public.couple_playoff_matches b on b.round=q.round-1 and b.slot=q.slot*2+1
   where q.round=state_row.active_round and
     (a.winner is null or b.winner is null or q.entrants is distinct from array[a.winner,b.winner])
 ) then raise exception 'Bracket does not match previous-round winners'; end if;
 if expected_version is null or state_row.status<>'open' or state_row.version<>expected_version then
  raise exception 'Round changed or closed';
 end if;
 if selected is null or jsonb_typeof(selected)<>'object' then raise exception 'Invalid ballot'; end if;
 if (select count(*) from jsonb_object_keys(selected))<>(8 >> state_row.active_round) then
  raise exception 'Select one couple in each match';
 end if;
 for match_row in select * from public.couple_playoff_matches where round=state_row.active_round loop
  if match_row.entrants is null or selected->>match_row.slot::text is null or
     not ((selected->>match_row.slot::text)=any(match_row.entrants)) then
   raise exception 'Unknown or missing match choice';
  end if;
 end loop;
 insert into public.couple_playoff_ballots(user_id,round,choices)
 values(voter,state_row.active_round,selected)
 on conflict(user_id,round) do update set choices=excluded.choices,updated_at=now();
end;
$$;

create or replace function public.open_couple_playoff_round(expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare state_row public.couple_playoff_state;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin' and status='approved') then
  raise exception 'Admin only' using errcode='42501';
 end if;
 select * into state_row from public.couple_playoff_state where id for update;
 if state_row.active_round not in (2,3) then raise exception 'Only semifinal and final can be opened'; end if;
 if exists(
   select 1 from public.couple_playoff_matches q
   left join public.couple_playoff_matches a on a.round=q.round-1 and a.slot=q.slot*2
   left join public.couple_playoff_matches b on b.round=q.round-1 and b.slot=q.slot*2+1
   where q.round=state_row.active_round and
     (a.winner is null or b.winner is null or q.entrants is distinct from array[a.winner,b.winner])
 ) then raise exception 'Bracket does not match previous-round winners'; end if;
 if expected_version is null or state_row.status<>'waiting' or state_row.version<>expected_version then
  raise exception 'Round changed';
 end if;
 if exists(select 1 from public.couple_playoff_matches where round=state_row.active_round and entrants is null) then
  raise exception 'Previous round unresolved';
 end if;
 update public.couple_playoff_state set status='open',version=version+1 where id;
end;
$$;

revoke all on function public.save_couple_playoff_ballot(jsonb,integer),
 public.open_couple_playoff_round(integer) from public,anon;
grant execute on function public.save_couple_playoff_ballot(jsonb,integer),
 public.open_couple_playoff_round(integer) to authenticated;

-- One-time transition from open semifinal (round 2) to open final (round 3).
-- Uses the votes *currently committed* by approved, non-admin users.
do $$
declare
 st public.couple_playoff_state;
 m public.couple_playoff_matches;
 a bigint;
 b bigint;
 chosen text;
 finalists text[]:=array[]::text[];
begin
 select * into st from public.couple_playoff_state where id for update;
 if st.active_round=3 and st.status='open' then
  raise notice 'Final already open: no votes or state changed';
  return;
 end if;
 if st.active_round<>2 or st.status<>'open' then
  raise exception 'Expected open semifinal (round 2), found round %, status %',st.active_round,st.status;
 end if;
 if (select count(*) from public.couple_playoff_matches where round=2)<>2 then
  raise exception 'Expected exactly two semifinal matches';
 end if;
 for m in select * from public.couple_playoff_matches where round=2 order by slot loop
  if m.entrants is null or cardinality(m.entrants)<>2 then raise exception 'Incomplete semifinal match %',m.slot+1;end if;
  select count(*) filter(where x.choice=m.entrants[1]),
         count(*) filter(where x.choice=m.entrants[2])
    into a,b
  from (
   select ballots.choices->>m.slot::text choice
   from public.couple_playoff_ballots ballots
   join public.profiles p on p.id=ballots.user_id and p.role='user' and p.status='approved'
   where ballots.round=2
  ) x;
  if a+b=0 then raise exception 'No approved votes in semifinal match %',m.slot+1;end if;
  if a=b then raise exception 'TIE in semifinal match %: % vs %, each % vote(s). Resolve in admin panel first.',
      m.slot+1,m.entrants[1],m.entrants[2],a;
  end if;
  chosen:=case when a>b then m.entrants[1] else m.entrants[2] end;
  finalists:=array_append(finalists,chosen);
  update public.couple_playoff_matches
    set winner=chosen,result_counts=jsonb_build_object(m.entrants[1],a,m.entrants[2],b)
    where round=2 and slot=m.slot;
 end loop;
 if cardinality(finalists)<>2 then raise exception 'Finalist selection failed';end if;
 update public.couple_playoff_matches set entrants=finalists,winner=null,result_counts=null where round=3 and slot=0;
 update public.couple_playoff_state set active_round=3,status='open',champion=null,version=version+1 where id;
 raise notice 'Final is open. Finalists: % and %',finalists[1],finalists[2];
end;
$$;

notify pgrst,'reload schema';
commit;
