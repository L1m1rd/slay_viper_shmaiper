begin;
drop trigger if exists award_preview_admin_only on public.votes;
drop trigger if exists award_preview_admin_only on public.couple_playoff_ballots;
drop trigger if exists award_preview_admin_only on public.couple_qualification_ballots;
drop function if exists public.require_award_admin_during_preview();
commit;
