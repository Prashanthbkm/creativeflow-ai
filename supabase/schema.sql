-- Apply once in the Supabase SQL editor (fresh dedicated project).
-- All data access is through verified server routes. No anon/authenticated
-- policies are granted; the service role is never sent to the browser.
create table if not exists public.cf_wallets(
  user_id uuid primary key, balance integer not null default 5 check(balance>=0),
  created_at timestamptz not null default now()
);
create table if not exists public.cf_budget(
  id integer primary key check(id=1), attempts integer not null default 0 check(attempts>=0)
);
insert into public.cf_budget(id) values(1) on conflict do nothing;
create table if not exists public.cf_ledger(
  id bigint generated always as identity primary key, user_id uuid not null references public.cf_wallets(user_id),
  delta integer not null, reason text not null, event_key text unique, created_at timestamptz default now()
);
create table if not exists public.cf_projects(
  user_id uuid not null, id uuid not null, payload jsonb not null, updated_at timestamptz default now(),
  primary key(user_id,id), check(jsonb_typeof(payload)='object')
);
create table if not exists public.cf_skills(
  user_id uuid primary key, payload jsonb not null default '[]'::jsonb
);
create table if not exists public.cf_provider_ids(
  kind text not null check(kind in ('response','conversation')), provider_id text not null,
  user_id uuid not null, primary key(kind,provider_id)
);
create table if not exists public.cf_media(
  id uuid primary key default gen_random_uuid(), user_id uuid not null, source_url text not null,
  object_path text not null unique, mime_type text not null, created_at timestamptz default now(),
  unique(user_id,source_url)
);
create table if not exists public.cf_payments(
  session_id text primary key, user_id uuid not null references public.cf_wallets(user_id),
  pack text not null, amount integer not null, credits integer not null, created_at timestamptz default now()
);
-- Permission boundary: even authenticated Google accounts cannot write wallet,
-- ownership, media metadata, or payment records directly.
do $$ declare t text; begin
  foreach t in array array['cf_wallets','cf_budget','cf_ledger','cf_projects','cf_skills','cf_provider_ids','cf_media','cf_payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
create or replace function public.cf_init_wallet(p_user uuid) returns integer
language plpgsql security invoker set search_path=public as $$
declare b integer;
begin
  insert into cf_wallets(user_id) values(p_user) on conflict do nothing;
  insert into cf_ledger(user_id,delta,reason,event_key) values(p_user,5,'welcome','welcome:'||p_user) on conflict(event_key) do nothing;
  select balance into b from cf_wallets where user_id=p_user;
  return b;
end $$;
-- Atomic budget + wallet accounting. Global row lock serializes all costly attempts.
-- Attempts are intentionally not refunded on ambiguous provider failure.
create or replace function public.cf_reserve(p_user uuid,p_cap integer,p_cost integer,p_reason text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare used integer; b integer;
begin
  if p_cap is null or p_cap<1 or p_cost is null or p_cost<1 or p_cost>10 then
    return jsonb_build_object('allowed',false,'error','Workspace limit not configured.');
  end if;
  select attempts into used from cf_budget where id=1 for update;
  if used>=p_cap then return jsonb_build_object('allowed',false,'error','Shared evaluator budget exhausted. Contact the owner.'); end if;
  perform cf_init_wallet(p_user);
  select balance into b from cf_wallets where user_id=p_user for update;
  if b<p_cost then return jsonb_build_object('allowed',false,'error','Not enough credits. Choose a test credit pack.'); end if;
  update cf_wallets set balance=balance-p_cost where user_id=p_user;
  update cf_budget set attempts=attempts+1 where id=1;
  insert into cf_ledger(user_id,delta,reason) values(p_user,-p_cost,p_reason);
  return jsonb_build_object('allowed',true,'remaining',b-p_cost);
end $$;
-- Checkout session ID is the idempotency key, even across distinct webhook events.
create or replace function public.cf_credit_payment(p_user uuid,p_session text,p_pack text,p_amount integer,p_credits integer)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
  if not ((p_pack='starter' and p_amount=19900 and p_credits=100) or (p_pack='pro' and p_amount=49900 and p_credits=300)) then
    raise exception 'Invalid credit pack';
  end if;
  perform cf_init_wallet(p_user);
  insert into cf_payments(session_id,user_id,pack,amount,credits) values(p_session,p_user,p_pack,p_amount,p_credits) on conflict do nothing;
  if not found then return false; end if;
  update cf_wallets set balance=balance+p_credits where user_id=p_user;
  insert into cf_ledger(user_id,delta,reason,event_key) values(p_user,p_credits,'stripe_test','stripe:'||p_session);
  return true;
end $$;
revoke execute on function public.cf_init_wallet(uuid),public.cf_reserve(uuid,integer,integer,text),public.cf_credit_payment(uuid,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.cf_init_wallet(uuid),public.cf_reserve(uuid,integer,integer,text),public.cf_credit_payment(uuid,text,text,integer,integer) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('creativeflow-private','creativeflow-private',false,20971520,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
-- DELETE all archived images/account records through the Supabase dashboard if
-- required; deleting a project in V1 removes its history, not its archived objects.
grant usage, select on sequence public.cf_ledger_id_seq to service_role;
create table if not exists public.cf_brand(user_id uuid primary key,payload jsonb not null);
alter table public.cf_brand enable row level security;
revoke all on public.cf_brand from anon, authenticated;
grant all on public.cf_brand to service_role;
