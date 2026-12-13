-- 다산교회 재정관리 시스템 Supabase 스키마
-- Supabase Dashboard > SQL Editor 에서 실행하세요.

create table if not exists public.ledger_entries (
  id text primary key,
  date text not null,
  type text not null check (type in ('수입', '지출')),
  category text not null,
  person_or_vendor text not null default '무명',
  amount bigint not null check (amount >= 0),
  memo text not null default '',
  receipt_type text not null default '미첨부',
  approval_no text not null default '',
  receipt_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ledger_entries_date on public.ledger_entries (date desc);
