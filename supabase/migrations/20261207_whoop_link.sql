-- r126 · Conexión con Whoop: tokens OAuth por usuario. Solo la función «whoop» (service role) la lee o escribe:
-- RLS activado y sin políticas = ningún cliente con la clave pública puede ver los tokens.
create table if not exists public.whoop_link (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state text unique,
  state_at timestamptz,
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  whoop_user_id bigint,
  connected_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.whoop_link enable row level security;
revoke all on public.whoop_link from anon, authenticated;
