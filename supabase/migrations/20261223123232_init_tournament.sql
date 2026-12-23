-- SUP ISI FOOTBALL CUP — schema, security and tournament logic.
--
-- Security model
--   * Browsers hold only the publishable key and call the functions below.
--   * anon has no table access. Every admin function calls private.require_admin().
--   * An authenticated user is NOT an admin unless listed in public.admins.
-- Errors are raised as stable codes (e.g. DUPLICATE_PLAYER) translated by the UI.

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------- helpers

-- "  Élodie  EL-AMRANI " and "elodie el amrani" are the same player.
create function private.normalize_name(v text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    lower(regexp_replace(normalize(v, NFKD), '[\u0300-\u036f]', '', 'g')),
    '[\s''.-]+', ' ', 'g'));
$$;

-- ---------------------------------------------------------------- tables

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.tournament_settings (
  id boolean primary key default true check (id),
  registrations_open boolean not null default true,
  starts_at timestamptz,
  location text check (char_length(location) <= 120),
  announcement text check (char_length(announcement) <= 500),
  updated_at timestamptz not null default now()
);
insert into public.tournament_settings default values;

create table public.players (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 3 and 80),
  "group" text not null check ("group" in ('G1', 'G2', 'G3')),
  normalized_name text not null generated always as (private.normalize_name(full_name)) stored,
  created_at timestamptz not null default now(),
  constraint players_unique_name_group unique (normalized_name, "group")
);
create index players_created_at_idx on public.players (created_at desc);

create table public.draws (
  id uuid primary key default gen_random_uuid(),
  number integer unique,                       -- assigned on confirmation
  mode text not null check (mode in ('random', 'balanced')),
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'published')),
  total_players integer not null check (total_players >= 5),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  published_at timestamptz,
  check ((status = 'draft') = (number is null))
);
create unique index draws_single_draft on public.draws (status) where status = 'draft';
create unique index draws_single_published on public.draws (status) where status = 'published';
create index draws_created_by_idx on public.draws (created_by);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws (id) on delete cascade,
  team_number integer not null check (team_number > 0),
  team_name text not null,
  created_at timestamptz not null default now(),
  unique (draw_id, team_number),
  unique (id, draw_id)
);

-- full_name/group are snapshots: history survives the deletion of a player.
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  draw_id uuid not null,
  player_id uuid references public.players (id) on delete set null,
  position smallint not null check (position between 1 and 5),
  full_name text not null,
  "group" text not null check ("group" in ('G1', 'G2', 'G3')),
  foreign key (team_id, draw_id) references public.teams (id, draw_id) on delete cascade,
  unique (team_id, position),
  unique (draw_id, player_id)                  -- one team per player per draw
);
create index team_members_player_idx on public.team_members (player_id);

create table public.draw_unassigned (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws (id) on delete cascade,
  player_id uuid references public.players (id) on delete set null,
  full_name text not null,
  "group" text not null check ("group" in ('G1', 'G2', 'G3')),
  unique (draw_id, player_id)
);
create index draw_unassigned_player_idx on public.draw_unassigned (player_id);

-- Short-lived rate-limit log. Holds a hash of the IP, purged after 10 minutes.
create table private.registration_log (
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index registration_log_idx on private.registration_log (ip_hash, created_at);

-- ---------------------------------------------------------------- authorization

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'NOT_ADMIN' using errcode = '42501';
  end if;
end $$;

-- Run from the Supabase SQL editor only: select private.grant_admin('email');
create function private.grant_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(btrim(p_email));
  if v_id is null then
    raise exception 'Aucun utilisateur avec cet e-mail : créez-le d''abord dans Authentication > Users.';
  end if;
  insert into public.admins (user_id) values (v_id) on conflict do nothing;
  return 'Administrateur activé : ' || p_email;
end $$;

-- ---------------------------------------------------------------- player validation

create function private.clean_player() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.full_name := btrim(regexp_replace(
    translate(normalize(coalesce(new.full_name, ''), NFC), '’‘ʼ`', ''''''''''),
    '\s+', ' ', 'g'));
  if new.full_name = '' then raise exception 'NAME_REQUIRED'; end if;
  if char_length(new.full_name) > 80 then raise exception 'NAME_TOO_LONG'; end if;
  if new.full_name !~ '^[A-Za-zÀ-ÖØ-öø-ÿŒœŠšŽžŸ'' .-]+$' then raise exception 'NAME_INVALID'; end if;
  -- "Nom complet": at least a first and a last name.
  if new.full_name !~ '[^ ''.-]{2,}.* .*[^ ''.-]{2,}' then raise exception 'NAME_INCOMPLETE'; end if;
  if new."group" is null or new."group" not in ('G1', 'G2', 'G3') then
    raise exception 'GROUP_INVALID';
  end if;
  return new;
end $$;
create trigger players_clean before insert or update on public.players
  for each row execute function private.clean_player();

-- ---------------------------------------------------------------- public endpoints

create function public.get_tournament_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registrations_open', s.registrations_open,
    'starts_at', s.starts_at,
    'location', s.location,
    'announcement', s.announcement,
    'player_count', (select count(*) from public.players),
    'draw_published', exists (select 1 from public.draws where status = 'published'))
  from public.tournament_settings s;
$$;

create function public.register_player(p_full_name text, p_group text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text;
  v_hash text;
  v_name text;
begin
  -- FOR SHARE: a registration cannot slip in while an admin is closing them.
  perform 1 from public.tournament_settings where registrations_open for share;
  if not found then raise exception 'REGISTRATIONS_CLOSED'; end if;

  -- Generous limit: a whole class may share the campus Wi-Fi address.
  v_ip := coalesce(v_headers ->> 'cf-connecting-ip', btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)));
  if coalesce(v_ip, '') <> '' then
    v_hash := encode(sha256(convert_to(v_ip, 'UTF8')), 'hex');
    delete from private.registration_log where created_at < now() - interval '10 minutes';
    if (select count(*) from private.registration_log where ip_hash = v_hash) >= 100 then
      raise exception 'RATE_LIMITED';
    end if;
    insert into private.registration_log (ip_hash) values (v_hash);
  end if;

  insert into public.players (full_name, "group") values (p_full_name, p_group)
  returning full_name into v_name;
  return jsonb_build_object('full_name', v_name, 'group', p_group);
exception when unique_violation then
  raise exception 'DUPLICATE_PLAYER';
end $$;

create function private.draw_teams(p_draw uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'number', t.team_number,
    'name', t.team_name,
    'players', (select jsonb_agg(jsonb_build_object('full_name', m.full_name, 'group', m."group") order by m.position)
                from public.team_members m where m.team_id = t.id)
  ) order by t.team_number), '[]'::jsonb)
  from public.teams t where t.draw_id = p_draw;
$$;

create function public.get_published_teams() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('published_at', d.published_at, 'teams', private.draw_teams(d.id))
  from public.draws d where d.status = 'published';
$$;

-- ---------------------------------------------------------------- admin: players & settings

create function public.admin_list_players() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'full_name', full_name, 'group', "group", 'created_at', created_at)
    order by created_at desc, id), '[]'::jsonb) from public.players);
end $$;

create function public.admin_update_player(p_id uuid, p_full_name text, p_group text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.players;
begin
  perform private.require_admin();
  update public.players set full_name = p_full_name, "group" = p_group where id = p_id returning * into v;
  if v.id is null then raise exception 'PLAYER_NOT_FOUND'; end if;
  -- A correction also fixes the spelling shown in existing draws.
  update public.team_members set full_name = v.full_name, "group" = v."group" where player_id = p_id;
  update public.draw_unassigned set full_name = v.full_name, "group" = v."group" where player_id = p_id;
exception when unique_violation then
  raise exception 'DUPLICATE_PLAYER';
end $$;

create function public.admin_delete_player(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.players where id = p_id;
  if not found then raise exception 'PLAYER_NOT_FOUND'; end if;
end $$;

create function public.admin_set_registrations(p_open boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.tournament_settings set registrations_open = p_open, updated_at = now() where id;
end $$;

create function public.admin_update_info(p_starts_at timestamptz, p_location text, p_announcement text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.tournament_settings
  set starts_at = p_starts_at, location = nullif(btrim(p_location), ''),
      announcement = nullif(btrim(p_announcement), ''), updated_at = now()
  where id;
end $$;

create function public.admin_get_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_draw public.draws;
begin
  perform private.require_admin();
  -- Reference draw: the published one, otherwise the latest confirmed.
  select * into v_draw from public.draws where status <> 'draft'
  order by (status = 'published') desc, number desc limit 1;
  return jsonb_build_object(
    'total', (select count(*) from public.players),
    'g1', (select count(*) from public.players where "group" = 'G1'),
    'g2', (select count(*) from public.players where "group" = 'G2'),
    'g3', (select count(*) from public.players where "group" = 'G3'),
    'teams', (select count(*) from public.teams where draw_id = v_draw.id),
    'unassigned', (select count(*) from public.players p where not exists (
      select 1 from public.team_members m where m.player_id = p.id and m.draw_id = v_draw.id)),
    'draw_number', v_draw.number,
    'draw_status', v_draw.status,
    'registrations_open', (select registrations_open from public.tournament_settings),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date, 'count', (
        select count(*) from public.players
        where (created_at at time zone 'Africa/Casablanca')::date = d::date)) order by d)
      from generate_series((now() at time zone 'Africa/Casablanca')::date - 13,
                           (now() at time zone 'Africa/Casablanca')::date, interval '1 day') d));
end $$;

-- ---------------------------------------------------------------- admin: draws

create function private.draw_json(p_draw uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', d.id, 'number', d.number, 'mode', d.mode, 'status', d.status,
    'total_players', d.total_players, 'created_at', d.created_at,
    'confirmed_at', d.confirmed_at, 'published_at', d.published_at,
    'teams', private.draw_teams(d.id),
    'unassigned', (select coalesce(jsonb_agg(jsonb_build_object('full_name', u.full_name, 'group', u."group")
        order by u.full_name), '[]'::jsonb) from public.draw_unassigned u where u.draw_id = d.id))
  from public.draws d where d.id = p_draw;
$$;

-- Shuffles with gen_random_uuid() (Postgres' cryptographic random source) and
-- stores the result as a draft, so what is previewed is exactly what gets confirmed.
create function public.admin_generate_draw(p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_draw uuid;
  v_ids uuid[];
  v_total int;
  v_teams int;
  v_rest uuid[];
begin
  perform private.require_admin();
  if p_mode is null or p_mode not in ('random', 'balanced') then raise exception 'MODE_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtext('sup_isi_draw'));
  lock table public.players in share mode;     -- stable player list while drawing

  select array_agg(id order by gen_random_uuid()) into v_ids from public.players;
  v_total := coalesce(cardinality(v_ids), 0);
  v_teams := v_total / 5;
  if v_teams = 0 then raise exception 'NOT_ENOUGH_PLAYERS'; end if;
  v_rest := v_ids[v_teams * 5 + 1 : v_total];
  v_ids := v_ids[1 : v_teams * 5];

  if p_mode = 'balanced' then
    -- Line players up group by group (random group order, random inside each
    -- group), then deal them like cards: per group, team sizes differ by ≤ 1.
    with g as materialized (
      select grp, gen_random_uuid() as k from unnest(array['G1', 'G2', 'G3']) grp
    )
    select array_agg(p.id order by g.k, u.ord) into v_ids
    from unnest(v_ids) with ordinality u(id, ord)
    join public.players p on p.id = u.id
    join g on g.grp = p."group";
  end if;

  delete from public.draws where status = 'draft';
  insert into public.draws (mode, total_players, created_by)
  values (p_mode, v_total, (select auth.uid())) returning id into v_draw;

  insert into public.teams (draw_id, team_number, team_name)
  select v_draw, n, 'Équipe ' || n from generate_series(1, v_teams) n;

  insert into public.team_members (team_id, draw_id, player_id, position, full_name, "group")
  select t.id, v_draw, p.id, s.pos, p.full_name, p."group"
  from (
    select id,
      case when p_mode = 'balanced' then (ord - 1) % v_teams + 1 else (ord - 1) / 5 + 1 end as team_no,
      case when p_mode = 'balanced' then (ord - 1) / v_teams + 1 else (ord - 1) % 5 + 1 end as pos
    from unnest(v_ids) with ordinality u(id, ord)
  ) s
  join public.players p on p.id = s.id
  join public.teams t on t.draw_id = v_draw and t.team_number = s.team_no;

  insert into public.draw_unassigned (draw_id, player_id, full_name, "group")
  select v_draw, p.id, p.full_name, p."group" from public.players p where p.id = any (v_rest);

  return private.draw_json(v_draw);
end $$;

create function public.admin_get_draft() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select private.draw_json(id) from public.draws where status = 'draft');
end $$;

create function public.admin_cancel_draft(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.draws where id = p_id and status = 'draft';
  if not found then raise exception 'DRAFT_NOT_FOUND'; end if;
end $$;

create function public.admin_confirm_draw(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform pg_advisory_xact_lock(hashtext('sup_isi_draw'));
  lock table public.players in share mode;
  perform 1 from public.draws where id = p_id and status = 'draft' for update;
  if not found then raise exception 'DRAFT_NOT_FOUND'; end if;

  -- Someone registered or was deleted since the preview: draw again.
  if exists (
    (select id from public.players)
    except
    (select player_id from public.team_members where draw_id = p_id and player_id is not null
     union all
     select player_id from public.draw_unassigned where draw_id = p_id and player_id is not null)
  ) or exists (select 1 from public.team_members where draw_id = p_id and player_id is null)
    or exists (select 1 from public.draw_unassigned where draw_id = p_id and player_id is null)
  then raise exception 'DRAFT_OUTDATED'; end if;

  if exists (select 1 from public.teams t where t.draw_id = p_id
             and (select count(*) from public.team_members m where m.team_id = t.id) <> 5)
  then raise exception 'TEAM_INCOMPLETE'; end if;

  update public.draws set status = 'confirmed', confirmed_at = now(),
    number = (select coalesce(max(number), 0) + 1 from public.draws)
  where id = p_id;
  return private.draw_json(p_id);
end $$;

create function public.admin_set_published(p_id uuid, p_published boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform pg_advisory_xact_lock(hashtext('sup_isi_draw'));
  perform 1 from public.draws where id = p_id and status <> 'draft';
  if not found then raise exception 'DRAW_NOT_FOUND'; end if;
  if p_published then
    -- Only one public draw at a time; the previous one stays in the history.
    update public.draws set status = 'confirmed', published_at = null where status = 'published' and id <> p_id;
    update public.draws set status = 'published', published_at = now() where id = p_id and status = 'confirmed';
  else
    update public.draws set status = 'confirmed', published_at = null where id = p_id;
  end if;
end $$;

create function public.admin_list_draws() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id', d.id, 'number', d.number, 'mode', d.mode, 'status', d.status,
    'total_players', d.total_players, 'confirmed_at', d.confirmed_at, 'published_at', d.published_at,
    'team_count', (select count(*) from public.teams t where t.draw_id = d.id),
    'unassigned_count', (select count(*) from public.draw_unassigned u where u.draw_id = d.id)
  ) order by d.number desc), '[]'::jsonb) from public.draws d where d.status <> 'draft');
end $$;

create function public.admin_get_draw(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return private.draw_json(p_id);
end $$;

-- ---------------------------------------------------------------- RLS and privileges

alter table public.admins enable row level security;
alter table public.tournament_settings enable row level security;
alter table public.players enable row level security;
alter table public.draws enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.draw_unassigned enable row level security;
alter table private.registration_log enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- Direct table access is read-only and admin-only; writes go through functions.
grant select on public.admins, public.tournament_settings, public.players, public.draws,
  public.teams, public.team_members, public.draw_unassigned to authenticated;
create policy admin_read on public.admins for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.tournament_settings for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.players for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.draws for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.teams for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.team_members for select to authenticated using ((select public.is_admin()));
create policy admin_read on public.draw_unassigned for select to authenticated using ((select public.is_admin()));

grant execute on function
  public.get_tournament_info(), public.register_player(text, text), public.get_published_teams()
  to anon, authenticated;
grant execute on function
  public.is_admin(), public.admin_list_players(), public.admin_update_player(uuid, text, text),
  public.admin_delete_player(uuid), public.admin_set_registrations(boolean),
  public.admin_update_info(timestamptz, text, text), public.admin_get_stats(),
  public.admin_generate_draw(text), public.admin_get_draft(), public.admin_cancel_draft(uuid),
  public.admin_confirm_draw(uuid), public.admin_set_published(uuid, boolean),
  public.admin_list_draws(), public.admin_get_draw(uuid)
  to authenticated;
