begin;
update public.admin_users a set display_name = names.name
from auth.users u join (values
  ('seuug123@gmail.com', '곽성민'),
  ('9066ooi@gmail.com', '장원두')
) as names(email, name) on lower(u.email) = names.email
where a.user_id = u.id;

update public.admin_login_events e set display_name = a.display_name
from public.admin_users a join auth.users u on u.id = a.user_id
where e.user_id = a.user_id
  and lower(u.email) in ('seuug123@gmail.com', '9066ooi@gmail.com');

update public.admin_change_events e set actor_name = a.display_name
from public.admin_users a join auth.users u on u.id = a.user_id
where e.actor_user_id = a.user_id
  and lower(u.email) in ('seuug123@gmail.com', '9066ooi@gmail.com');
commit;
