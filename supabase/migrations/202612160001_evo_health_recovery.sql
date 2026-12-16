create table public.evo_health_recovery (
  account_id uuid not null references auth.users(id) on delete cascade,
  address_hash text not null check(length(address_hash)=64),
  factor text not null default encode(extensions.gen_random_bytes(32),'hex'),
  primary key(account_id,address_hash)
);
alter table public.evo_health_recovery enable row level security;
revoke all privileges on public.evo_health_recovery from public,anon,authenticated,service_role;
grant select,insert(account_id,address_hash) on public.evo_health_recovery to service_role;
create policy only_recovery_service on public.evo_health_recovery for select to service_role using(true);
