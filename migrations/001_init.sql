create table if not exists rate_events (
  id bigserial primary key,
  session_id text not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_events_session_kind_created
  on rate_events (session_id, kind, created_at);

create index if not exists rate_events_kind_created
  on rate_events (kind, created_at);

create table if not exists community_shares (
  id text primary key,
  delete_token_hash text not null,
  municipality text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists community_shares_created
  on community_shares (created_at desc);
