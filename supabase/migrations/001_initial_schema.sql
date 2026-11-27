-- Luma AI Health Companion — Initial Supabase Schema & Row Level Security
-- Run this migration in the Supabase SQL Editor or via Supabase CLI.

create extension if not exists "pgcrypto";

-- 1. User Profiles & Preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  preferred_name text not null default '',
  email text not null default '',
  phone text not null default '',
  clinician_name text not null default '',
  clinician_specialty text not null default '',
  emergency_name text not null default '',
  emergency_relation text not null default '',
  emergency_phone text not null default '',
  age_range text not null default '',
  allergies text not null default '',
  medications text not null default '',
  conditions text not null default '',
  units text check (units in ('metric', 'imperial')),
  vocab text not null default 'standard' check (vocab in ('standard', 'clinical')),
  sensitivity text not null default 'detailed' check (sensitivity in ('detailed', 'concise', 'minimal')),
  high_contrast boolean not null default false,
  text_scale text not null default '100%' check (text_scale in ('100%', '110%', '125%')),
  reduced_motion boolean not null default true,
  retention text not null default 'indefinite' check (retention in ('indefinite', '12m', '90d')),
  notify_pre_visit boolean not null default false,
  notify_micro_check boolean not null default false,
  notify_weekly_digest boolean not null default false,
  has_completed_onboarding boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can delete their own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Automatically create a blank profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Quick Check-ins (Overview Dashboard & Patterns Over Time)
create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tags text[] not null default '{}',
  note text not null,
  intensity integer not null default 2 check (intensity between 1 and 5),
  sleep_hours text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists check_ins_user_created_idx
  on public.check_ins (user_id, created_at desc);

alter table public.check_ins enable row level security;

create policy "Users manage their own check-ins"
  on public.check_ins for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Conversations & Messages
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New Health Check-in',
  clinician_name text not null default '',
  indicators text[] not null default '{}',
  triggers_text text not null default '',
  onset_text text not null default '',
  urgent_flagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

alter table public.conversations enable row level security;

create policy "Users manage their own conversations"
  on public.conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sender text not null check (sender in ('user', 'assistant')),
  content text not null,
  secondary_prompt text,
  vitals_summary text,
  attached_note text,
  created_at timestamptz not null default now()
);

create index if not exists conversation_messages_conv_created_idx
  on public.conversation_messages (conversation_id, created_at asc);

alter table public.conversation_messages enable row level security;

create policy "Users manage their own conversation messages"
  on public.conversation_messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Health History Entries (includes auto-synced conversation summaries)
create table if not exists public.health_history_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  category text not null default 'symptom' check (category in ('symptom', 'brief', 'medication')),
  title text not null,
  tags text[] not null default '{}',
  severity text,
  summary text not null,
  duration text,
  triggers text,
  interventions text,
  clinician_question text,
  clinician_saved boolean not null default false,
  source_conversation_id uuid references public.conversations (id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists health_history_source_conv_uidx
  on public.health_history_entries (source_conversation_id);

create index if not exists health_history_user_created_idx
  on public.health_history_entries (user_id, created_at desc);

alter table public.health_history_entries enable row level security;

create policy "Users manage their own health history entries"
  on public.health_history_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Clinician Questions (shared across Overview, Conversation, and Health History)
create table if not exists public.clinician_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null,
  source text not null default 'Added manually',
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists clinician_questions_user_created_idx
  on public.clinician_questions (user_id, created_at asc);

alter table public.clinician_questions enable row level security;

create policy "Users manage their own clinician questions"
  on public.clinician_questions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Scheduled Micro-Checks
create table if not exists public.scheduled_micro_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  scheduled_label text not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.scheduled_micro_checks enable row level security;

create policy "Users manage their own scheduled micro-checks"
  on public.scheduled_micro_checks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
