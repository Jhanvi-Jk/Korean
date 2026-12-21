create table if not exists progress (
  owner text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);
