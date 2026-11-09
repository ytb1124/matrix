begin;
-- Only use confirmed historical timestamps; never replace a newer live access.
insert into public.admin_activity(user_id,last_seen_at)
select a.user_id, max(history.occurred_at)
from public.admin_users a
join (
  select user_id, signed_in_at as occurred_at from public.admin_login_events
  union all
  select actor_user_id as user_id, changed_at as occurred_at from public.admin_change_events
  union all
  select id as user_id, last_sign_in_at as occurred_at from auth.users
) history on history.user_id = a.user_id
where history.occurred_at is not null
group by a.user_id
on conflict(user_id) do update set last_seen_at = excluded.last_seen_at
where admin_activity.last_seen_at < excluded.last_seen_at;
commit;
