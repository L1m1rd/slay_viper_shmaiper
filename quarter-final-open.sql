-- Existing ballots are not changed. Verify the saved winners before opening 1/4.
begin;
create or replace function public.save_couple_playoff_ballot(selected jsonb,expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare state_row public.couple_playoff_state; match_row public.couple_playoff_matches; voter uuid:=auth.uid();
begin
 if voter is null or not exists(select 1 from public.profiles where id=voter and role='user' and status='approved') then
  raise exception 'Only approved participants may vote' using errcode='42501';
 end if;
 select * into state_row from public.couple_playoff_state where id for share;
 if state_row.active_round<>1 then raise exception 'Voting is available in the quarter-finals only';end if;
 if (select count(*) from public.couple_playoff_matches where round=1)<>4 or exists(select 1 from public.couple_playoff_matches q left join public.couple_playoff_matches a on a.round=0 and a.slot=q.slot*2 left join public.couple_playoff_matches b on b.round=0 and b.slot=q.slot*2+1 where q.round=1 and (a.winner is null or b.winner is null or q.entrants is distinct from array[a.winner,b.winner])) then raise exception 'Quarter-final bracket does not match round-of-16 winners';end if;
 if expected_version is null or state_row.status<>'open' or state_row.version<>expected_version then raise exception 'Round changed or closed'; end if;
 if selected is null or jsonb_typeof(selected)<>'object' then raise exception 'Invalid ballot';end if;
 if (select count(*) from jsonb_object_keys(selected))<>(8 >> state_row.active_round) then raise exception 'Select one couple in each match';end if;
 for match_row in select * from public.couple_playoff_matches where round=state_row.active_round loop
  if match_row.entrants is null or selected->>match_row.slot::text is null or not ((selected->>match_row.slot::text)=any(match_row.entrants)) then
   raise exception 'Unknown or missing match choice';
  end if;
 end loop;
 insert into public.couple_playoff_ballots(user_id,round,choices) values(voter,state_row.active_round,selected)
 on conflict(user_id,round) do update set choices=excluded.choices,updated_at=now();
end;$$;

create or replace function public.open_couple_playoff_round(expected_version integer)
returns void language plpgsql security definer set search_path='' as $$
declare state_row public.couple_playoff_state;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin' and status='approved') then raise exception 'Admin only' using errcode='42501';end if;
 select * into state_row from public.couple_playoff_state where id for update;
 if state_row.active_round<>1 then raise exception 'Voting is available in the quarter-finals only';end if;
 if (select count(*) from public.couple_playoff_matches where round=1)<>4 or exists(select 1 from public.couple_playoff_matches q left join public.couple_playoff_matches a on a.round=0 and a.slot=q.slot*2 left join public.couple_playoff_matches b on b.round=0 and b.slot=q.slot*2+1 where q.round=1 and (a.winner is null or b.winner is null or q.entrants is distinct from array[a.winner,b.winner])) then raise exception 'Quarter-final bracket does not match round-of-16 winners';end if;
 if expected_version is null or state_row.status<>'waiting' or state_row.version<>expected_version then raise exception 'Round changed';end if;
 if exists(select 1 from public.couple_playoff_matches where round=state_row.active_round and entrants is null) then raise exception 'Unresolved previous round';end if;
 update public.couple_playoff_state set status='open',version=version+1 where id;
end;$$;


do $$
begin
 if not exists(select 1 from public.couple_playoff_state where id and active_round=1 and status in ('waiting','open')) then raise exception 'Unexpected playoff stage';end if;
 if (select count(*) from public.couple_playoff_matches where round=1)<>4 or exists(select 1 from public.couple_playoff_matches q left join public.couple_playoff_matches a on a.round=0 and a.slot=q.slot*2 left join public.couple_playoff_matches b on b.round=0 and b.slot=q.slot*2+1 where q.round=1 and (a.winner is null or b.winner is null or q.entrants is distinct from array[a.winner,b.winner])) then raise exception 'Quarter-final bracket does not match round-of-16 winners';end if;
end $$;
update public.couple_playoff_state set status='open',version=version+1 where id and active_round=1 and status='waiting';
commit;
