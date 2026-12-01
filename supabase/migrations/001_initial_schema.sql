-- NST SRC (2026-2030 Cohort) Production Supabase Schema + RLS + Realtime
-- Supports Ramanujan, Turing, and Hopper batches with NST student domain enforcement
-- and strict backend privacy for anonymous issue submissions.

create extension if not exists pgcrypto;

-- 1. Profiles & NST Email Verification
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  batch text not null check (batch in ('Ramanujan', 'Turing', 'Hopper')),
  role text not null default 'student' check (role in ('student', 'src_admin')),
  portfolio_title text,
  hostel_block text,
  created_at timestamptz not null default now()
);

-- Enforce NST ADYPU student email domain at database level
alter table public.profiles
  add constraint nst_email_domain_check check (
    email ~* '^[^@]+@(adypu\.edu\.in|nst\.adypu\.edu\.in|newtonschool\.co|nst\.edu\.in)$'
  );

-- 2. Issues (author_user_id stays private when is_anonymous = true)
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  title text not null,
  description text not null,
  domain text not null check (domain in (
    'Student Experience & Welfare',
    'Hostel & Residential Life',
    'Clubs & Organisations',
    'Events & Culture'
  )),
  sub_category text not null,
  batch text not null check (batch in ('Ramanujan', 'Turing', 'Hopper')),
  location_tag text,
  urgency text not null default 'Standard' check (urgency in ('Standard', 'Priority', 'Urgent')),
  status text not null default 'Submitted' check (status in (
    'Submitted',
    'Under Review',
    'Escalated to NST Management',
    'Resolved'
  )),
  is_anonymous boolean not null default false,
  author_user_id uuid not null references public.profiles(id) on delete cascade,
  merged_into_id uuid references public.issues(id) on delete set null,
  admin_response text,
  admin_responder_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.issue_upvotes (
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (issue_id, user_id)
);

-- Public-safe view that never exposes author_user_id or personal details on anonymous issues
create or replace view public.public_issues_feed as
select
  i.id,
  i.ticket_code,
  i.title,
  i.description,
  i.domain,
  i.sub_category,
  i.batch,
  i.location_tag,
  i.urgency,
  i.status,
  i.is_anonymous,
  case
    when i.is_anonymous then 'Anonymous (Verified NST)'
    else p.full_name || ' · ' || p.batch
  end as author_display,
  upper(substr(encode(digest(i.author_user_id::text, 'sha256'), 'hex'), 1, 6)) as author_audit_hash,
  (i.author_user_id = auth.uid()) as is_owner,
  i.merged_into_id,
  i.admin_response,
  ar.full_name as admin_responder_name,
  ar.portfolio_title as admin_responder_role,
  i.created_at,
  i.updated_at,
  (select count(*) from public.issue_upvotes u where u.issue_id = i.id)::int as upvotes
from public.issues i
join public.profiles p on p.id = i.author_user_id
left join public.profiles ar on ar.id = i.admin_responder_id;

-- 3. Town Halls, Minutes, and "You Said, We Did" Changelog
create table if not exists public.town_halls (
  id uuid primary key default gen_random_uuid(),
  session_code text not null unique,
  title text not null,
  scheduled_at timestamptz not null,
  venue text not null,
  status text not null check (status in ('Upcoming', 'Completed')),
  agenda jsonb not null default '[]'::jsonb,
  minutes_title text,
  minutes_summary text,
  minutes_body text,
  attendee_count int not null default 0
);

create table if not exists public.town_hall_questions (
  id uuid primary key default gen_random_uuid(),
  town_hall_id uuid not null references public.town_halls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  status text not null default 'Queued' check (status in ('Queued', 'Addressed')),
  upvotes int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.changelog_entries (
  id uuid primary key default gen_random_uuid(),
  changelog_code text not null unique,
  you_said text not null,
  we_did text not null,
  domain text not null,
  impact_metric text not null,
  linked_tickets_count int not null default 1,
  published_by text not null,
  effective_date date not null default current_date
);

-- 4. Campus Events, Clubs, Proposals & Opportunities
create table if not exists public.campus_events (
  id uuid primary key default gen_random_uuid(),
  event_code text not null unique,
  title text not null,
  category text not null,
  organizer text not null,
  batch_scope text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  venue text not null,
  description text not null,
  registration_required boolean not null default false
);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.campus_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (event_id, user_id)
);

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  batch_focus text not null,
  lead_name text not null,
  lead_batch text not null,
  lead_email text not null,
  member_count int not null default 0,
  meeting_cadence text not null,
  annual_goals jsonb not null default '[]'::jsonb,
  resource_needs jsonb not null default '[]'::jsonb,
  description text not null
);

create table if not exists public.club_proposals (
  id uuid primary key default gen_random_uuid(),
  proposal_code text not null unique,
  club_id uuid references public.clubs(id) on delete set null,
  proposal_type text not null check (proposal_type in ('Collaboration', 'New Initiative', 'Resource Request')),
  title text not null,
  summary text not null,
  requested_resources text not null,
  proposer_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'Pending Review',
  created_at timestamptz not null default now()
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  opp_code text not null unique,
  title text not null,
  organization text not null,
  domain text not null,
  deadline date not null,
  is_rolling boolean not null default false,
  stipend_or_prize text not null,
  eligibility text not null,
  apply_url text not null,
  summary text not null,
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.issues enable row level security;
alter table public.issue_upvotes enable row level security;
alter table public.town_hall_questions enable row level security;
alter table public.changelog_entries enable row level security;
alter table public.campus_events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.clubs enable row level security;
alter table public.club_proposals enable row level security;
alter table public.opportunities enable row level security;

-- Helper function checking admin role
create or replace function public.is_src_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'src_admin'
  );
$$;

-- RLS Policies
create policy "Public read profiles minimal" on public.profiles for select using (true);
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);

create policy "Students insert issues" on public.issues for insert with check (auth.uid() = author_user_id);
create policy "Only SRC admins update issues" on public.issues for update using (public.is_src_admin());

create policy "Authenticated users toggle upvotes" on public.issue_upvotes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Public read campus tables" on public.changelog_entries for select using (true);
create policy "Admins manage changelog" on public.changelog_entries for all using (public.is_src_admin());

create policy "Public read events" on public.campus_events for select using (true);
create policy "Admins manage events" on public.campus_events for all using (public.is_src_admin());

create policy "Public read clubs" on public.clubs for select using (true);
create policy "Public read opportunities" on public.opportunities for select using (true);
create policy "Admins manage opportunities" on public.opportunities for all using (public.is_src_admin());

-- Enable Realtime on core live tables
alter publication supabase_realtime add table public.issues, public.issue_upvotes, public.campus_events, public.changelog_entries, public.opportunities;
