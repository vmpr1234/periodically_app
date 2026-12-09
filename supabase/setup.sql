-- setup.sql: run this once in Supabase (SQL Editor > New query > paste > Run).
--
-- It makes ONE table that holds each account's scrambled (encrypted) data, and three small functions
-- the app calls. The table itself is locked: the app can't read or list it directly, it can only call
-- these functions, and each function needs the account's unguessable id (and a write key to save or delete).
-- The server never sees your key or your readable data.

create table if not exists public.sync_blobs (
  id          text primary key check (id ~ '^[0-9a-f]{64}$'),   -- derived from the account key (a SHA-256 hash)
  write_hash  text not null,                                      -- hash of the write key, to prove ownership
  data        text not null check (length(data) <= 4000000),      -- the scrambled data (max about 4 MB)
  updated_at  timestamptz not null default now()
);

-- Lock the table: no direct access for the app at all.
alter table public.sync_blobs enable row level security;
revoke all on public.sync_blobs from anon, authenticated;

-- Download the saved copy for an id (or nothing).
create or replace function public.sync_get(p_id text)
returns table (data text, updated_at timestamptz)
language sql security definer set search_path = public as $$
  select b.data, b.updated_at from sync_blobs b where b.id = p_id;
$$;

-- Save a copy. p_expected is the version the app last saw (null for a first save).
-- Returns the new version, or null if someone else saved in the meantime (the app then merges and retries).
create or replace function public.sync_put(p_id text, p_write text, p_data text, p_expected text)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  h text := encode(sha256(convert_to(p_write, 'utf8')), 'hex');
  now_ts timestamptz := clock_timestamp();
  affected int;
begin
  if p_id !~ '^[0-9a-f]{64}$' or length(p_data) > 4000000 then
    raise exception 'bad request';
  end if;

  if p_expected is null then
    -- first save: only works if nothing exists for this id yet
    insert into sync_blobs (id, write_hash, data, updated_at) values (p_id, h, p_data, now_ts)
      on conflict (id) do nothing;
    get diagnostics affected = row_count;
    if affected = 0 then return null; end if;
    return now_ts;
  end if;

  -- later saves: must know the write key and the version we last saw
  update sync_blobs set data = p_data, updated_at = now_ts
    where id = p_id and write_hash = h and updated_at = p_expected::timestamptz;
  get diagnostics affected = row_count;
  if affected = 0 then return null; end if;
  return now_ts;
end;
$$;

-- Delete a copy (needs the write key).
create or replace function public.sync_delete(p_id text, p_write text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  affected int;
begin
  delete from sync_blobs
    where id = p_id and write_hash = encode(sha256(convert_to(p_write, 'utf8')), 'hex');
  get diagnostics affected = row_count;
  return affected > 0;
end;
$$;

-- The app (the "anon" role) may call the three functions and nothing else.
revoke all on function public.sync_get(text) from public;
revoke all on function public.sync_put(text, text, text, text) from public;
revoke all on function public.sync_delete(text, text) from public;
grant execute on function public.sync_get(text) to anon, authenticated;
grant execute on function public.sync_put(text, text, text, text) to anon, authenticated;
grant execute on function public.sync_delete(text, text) to anon, authenticated;
