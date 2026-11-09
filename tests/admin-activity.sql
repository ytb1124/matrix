-- Run against production in a transaction: all verification writes roll back.
begin;
do $$ begin
 if has_table_privilege('authenticated','public.admin_activity','insert') or has_table_privilege('authenticated','public.admin_activity','update') then raise exception 'Clients can forge activity timestamps'; end if;
 if has_function_privilege('anon','public.record_admin_activity()','execute') or has_function_privilege('anon','public.list_admin_activity()','execute') then raise exception 'Anonymous RPC access'; end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.admin_users order by user_id limit 1),true);
set local role authenticated;
select public.record_admin_activity();
do $$ declare before_time timestamptz; after_time timestamptz; begin
 select last_seen_at into before_time from public.admin_activity where user_id=auth.uid();
 if before_time is null or abs(extract(epoch from clock_timestamp()-before_time)) > 31 then raise exception 'Real access was not captured'; end if;
 perform public.record_admin_activity();
 select last_seen_at into after_time from public.admin_activity where user_id=auth.uid();
 if before_time <> after_time then raise exception 'Activity writes were not throttled'; end if;
 if (select count(*) from public.list_admin_activity()) <> (select count(distinct user_id) from public.list_admin_activity()) then raise exception 'Repeated accounts'; end if;
 if (select user_id from public.list_admin_activity() limit 1) <> auth.uid() then raise exception 'Most recent account was not first'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000000',true);
do $$ begin
 begin perform public.record_admin_activity(); raise exception 'Non-admin write permitted'; exception when insufficient_privilege then null; end;
 begin perform public.list_admin_activity(); raise exception 'Non-admin read permitted'; exception when insufficient_privilege then null; end;
 if exists(select 1 from public.admin_activity) then raise exception 'Non-admin can read activity table'; end if;
end $$;
reset role;
rollback;
select 'PASS: capture, throttle, unique accounts, recent-first ordering, restricted access; verification writes rolled back' as verification;
