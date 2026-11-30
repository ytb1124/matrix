create table public.rider_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document jsonb not null check (
    jsonb_typeof(document) = 'object'
    and document ? 'title'
    and jsonb_typeof(document->'title') = 'string'
    and char_length(document->>'title') <= 120
    and octet_length(document::text) <= 131072
  ),
  revision integer not null default 1,
  plot_revision integer not null default 0,
  has_plot boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.rider_document_members (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.rider_documents(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (char_length(email) <= 254),
  role text not null check (role in ('editor', 'viewer')),
  unique (document_id, email)
);

create table public.rider_document_plots (
  document_id uuid primary key references public.rider_documents(id) on delete cascade,
  pdf bytea not null check (octet_length(pdf) <= 5242880)
);

alter table public.rider_document_plots enable row level security;
revoke all on public.rider_document_plots from public, anon, authenticated;

create index on public.rider_document_members (user_id);
create index on public.rider_documents (owner_id);

alter table public.rider_documents enable row level security;
alter table public.rider_document_members enable row level security;
revoke all on public.rider_documents, public.rider_document_members from public, anon, authenticated;

create function public.matrix_rider_documents(
  p_action text, p_id uuid default null, p_document jsonb default null,
  p_revision integer default null, p_email text default null,
  p_role text default null, p_member_id uuid default null, p_plot text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_email text;
  recipient uuid;
  access_role text;
  pdf_bytes bytea;
  item public.rider_documents%rowtype;
begin
  if actor is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select lower(u.email) into actor_email
    from auth.users u where u.id = actor and u.email_confirmed_at is not null;

  if p_action = 'list' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', visible.id, 'title', visible.document->>'title', 'role', visible.role,
        'revision', visible.revision, 'updatedAt', visible.updated_at,
        'show', case when jsonb_typeof(visible.document->'preproduction') = 'object' then jsonb_build_object(
          'productionName', left(visible.document#>>'{preproduction,productionName}', 120),
          'date', left(visible.document->>'date', 10),
          'order', left(visible.document#>>'{preproduction,order}', 8),
          'artist', left(visible.document#>>'{preproduction,artist}', 120),
          'song', left(visible.document#>>'{preproduction,song}', 120),
          'showStart', left(visible.document#>>'{preproduction,showStart}', 5),
          'showEnd', left(visible.document#>>'{preproduction,showEnd}', 5),
          'rehearsals', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', slot->>'id', 'label', left(slot->>'label', 120), 'date', left(slot->>'date', 10),
            'start', left(slot->>'start', 5), 'end', left(slot->>'end', 5)
          )), '[]'::jsonb) from (select value as slot from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,rehearsals}') = 'array'
              then visible.document#>'{preproduction,rehearsals}' else '[]'::jsonb end
          ) limit 20) slots),
          'contacts', (select coalesce(jsonb_agg(jsonb_build_object(
            'role', left(crew->>'role', 40), 'name', left(crew->>'name', 120)
          )), '[]'::jsonb) from (select value as crew from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,contacts}') = 'array'
              then visible.document#>'{preproduction,contacts}' else '[]'::jsonb end
          ) limit 20) crew_rows),
          'performers', (select coalesce(jsonb_agg(jsonb_build_object(
            'part', left(player->>'part', 120), 'name', left(player->>'name', 120),
            'mic', left(player->>'mic', 240),
            'iem', left(player->>'iem', 120), 'wedge', left(player->>'wedge', 120), 'p16', left(player->>'p16', 120),
            'backline', left(player->>'backline', 240), 'accessories', left(player->>'accessories', 240),
            'power', left(player->>'power', 240), 'mtr', left(player->>'mtr', 240),
            'monitor', left(player->>'monitor', 240), 'request', left(player->>'request', 240), 'note', left(player->>'note', 240)
          )), '[]'::jsonb) from (select value as player from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,performers}') = 'array'
              then visible.document#>'{preproduction,performers}' else '[]'::jsonb end
          ) limit 32) player_rows)
        ) end
      ) order by visible.updated_at desc)
      from (
        select d.*, case when d.owner_id = actor then 'owner' else m.role end as role
        from public.rider_documents d left join lateral (
          select member.role from public.rider_document_members member
          where member.document_id = d.id and member.user_id = actor
            and (member.email = actor_email or member.email = 'MX-' || actor::text)
          order by member.role
          limit 1
        ) m on true
        where d.owner_id = actor or m.role is not null
      ) visible
    ), '[]'::jsonb);
  end if;

  if p_action = 'create' then
    insert into public.rider_documents (owner_id, document) values (actor, p_document)
      returning * into item;
    access_role := 'owner';
  else
    if p_action in ('get', 'members', 'plot_get') then
      -- Hold access stable through the read, including the out-of-row PDF.
      select d.* into item from public.rider_documents d where d.id = p_id for share;
    else
      -- Serialize writes and permission changes so revocation also covers concurrent edits.
      select d.* into item from public.rider_documents d where d.id = p_id for update;
    end if;
    if not found then return null; end if;
    if item.owner_id = actor then
      access_role := 'owner';
    else
      select m.role into access_role from public.rider_document_members m
        where m.document_id = item.id and m.user_id = actor
          and (m.email = actor_email or m.email = 'MX-' || actor::text)
        order by m.role
        limit 1;
    end if;
    if access_role is null then return null; end if;

    case p_action
      when 'get' then null;
      when 'plot_get' then
        return (
          select jsonb_build_object('plotRevision', d.plot_revision, 'pdf', encode(p.pdf, 'base64'))
          from public.rider_document_plots p join public.rider_documents d on d.id = p.document_id
          where p.document_id = item.id
        );
      when 'plot_put', 'plot_remove' then
        if access_role not in ('owner', 'editor') then return null; end if;
        if item.plot_revision is distinct from p_revision then
          return jsonb_build_object('conflict', true);
        end if;
        if p_action = 'plot_put' then
          if p_plot is null or octet_length(p_plot) > 6990508 then
            raise exception 'Invalid plot PDF' using errcode = '22023';
          end if;
          pdf_bytes := decode(p_plot, 'base64');
          if octet_length(pdf_bytes) > 5242880
             or substring(pdf_bytes from 1 for 5) <> convert_to('%PDF-', 'UTF8')
             or position(convert_to('%%EOF', 'UTF8') in substring(pdf_bytes from greatest(1, octet_length(pdf_bytes) - 1023))) = 0 then
            raise exception 'Invalid plot PDF' using errcode = '22023';
          end if;
          insert into public.rider_document_plots (document_id, pdf) values (item.id, pdf_bytes)
            on conflict (document_id) do update set pdf = excluded.pdf;
        elsif item.has_plot then
          delete from public.rider_document_plots p where p.document_id = item.id;
        end if;
        update public.rider_documents d
          set plot_revision = item.plot_revision + 1, has_plot = (p_action = 'plot_put'), updated_at = now()
          where d.id = item.id returning d.* into item;
        return jsonb_build_object('plotRevision', item.plot_revision, 'hasPlot', item.has_plot);
      when 'update' then
        if access_role not in ('owner', 'editor') then return null; end if;
        if item.revision is distinct from p_revision then
          return jsonb_build_object('conflict', true);
        end if;
        update public.rider_documents d
          set document = p_document, revision = item.revision + 1, updated_at = now()
          where d.id = item.id returning d.* into item;
      when 'delete' then
        if access_role <> 'owner' then return null; end if;
        delete from public.rider_documents d where d.id = item.id;
        return 'true'::jsonb;
      when 'members' then
        if access_role <> 'owner' then return null; end if;
        return coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'email', m.email, 'role', m.role
        ) order by m.email) from public.rider_document_members m where m.document_id = item.id), '[]'::jsonb);
      when 'invite' then
        if access_role <> 'owner' then return null; end if;
        p_email := lower(btrim(p_email));
        if p_email is null or char_length(p_email) > 254
          or p_role is null or p_role not in ('editor', 'viewer') then
          raise exception 'Invalid invitation' using errcode = '22023';
        end if;
        -- Keep the roster indistinguishable for registered and unknown addresses.
        -- Only the current verified account receives access.
        if p_email ~ '^mx-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
          select u.id into recipient from auth.users u where u.id = substr(p_email, 4)::uuid;
          p_email := 'MX-' || substr(p_email, 4);
        elsif p_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
          select u.id into recipient from auth.users u
            where lower(u.email) = p_email and u.email_confirmed_at is not null
              and (to_jsonb(u)->>'is_sso_user') is distinct from 'true';
        else
          raise exception 'Invalid invitation' using errcode = '22023';
        end if;

        if recipient is distinct from actor then
          insert into public.rider_document_members (document_id, email, role, user_id)
            values (item.id, p_email, p_role, recipient)
            on conflict (document_id, email) do update
              set role = excluded.role, user_id = excluded.user_id;
        end if;
        return 'true'::jsonb;
      when 'revoke' then
        if access_role <> 'owner' then return null; end if;
        delete from public.rider_document_members m where m.document_id = item.id and m.id = p_member_id;
        return 'true'::jsonb;
      else raise exception 'Invalid action' using errcode = '22023';
    end case;
  end if;

  return jsonb_build_object(
    'id', item.id, 'document', item.document, 'revision', item.revision,
    'updatedAt', item.updated_at, 'role', access_role,
    'plotRevision', item.plot_revision, 'hasPlot', item.has_plot
  );
end;
$$;

revoke all on function public.matrix_rider_documents(text, uuid, jsonb, integer, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.matrix_rider_documents(text, uuid, jsonb, integer, text, text, uuid, text)
  to authenticated;
