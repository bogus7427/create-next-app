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

-- 교인(기부자) 기본정보 테이블
create table if not exists public.donor_profiles (
  name text primary key,
  resident_no text not null default '',
  address text not null default '',
  aliases text not null default '', -- 공동명의 별칭 (쉼표 구분)
  updated_at timestamptz not null default now()
);

-- 기부금 영수증 발급대장 (5년 보관용)
create table if not exists public.donation_receipts (
  id text primary key,
  serial_no text not null,
  fiscal_year integer not null,
  issued_date text not null,
  donor_name text not null,
  resident_no text not null default '',
  address text not null default '',
  donation_type text not null default '종교단체기부금',
  donation_code text not null default '41',
  amount bigint not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_donation_receipts_year on public.donation_receipts (fiscal_year desc, serial_no desc);

-- 교회 법정 기재 정보 및 직인 이미지
create table if not exists public.church_legal_info (
  id text primary key default 'default',
  church_name text not null default '다산교회',
  church_reg_no text not null default '000-82-00000',
  church_address text not null default '경기도 남양주시 다산동',
  pastor_name text not null default '담임목사',
  seal_image_data_url text not null default '',
  updated_at timestamptz not null default now()
);

-- 주민등록번호 등 개인정보 보호: 정책 없이 RLS를 켜서 공개(anon) 키 접근을 모두 차단합니다.
-- 앱 서버는 service_role 키를 사용하므로 영향이 없습니다.
alter table public.ledger_entries enable row level security;
alter table public.donor_profiles enable row level security;
alter table public.donation_receipts enable row level security;
alter table public.church_legal_info enable row level security;
